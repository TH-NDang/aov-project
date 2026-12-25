import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type {
  CommunityProfile,
  DocumentView,
  PlayerContent,
  ProfileContent,
  TeamContent,
} from "@aov/community-contracts"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { pageApi, pageError, pageKeys } from "../api/page-api"
import {
  editedDocuments,
  openedProfile,
  type ProfileEdit,
  type ProfileRecord,
  type RecordFields,
} from "../model/profile-draft-model"

export type OpenedProfile = { page: CommunityProfile; record?: DocumentView<ProfileRecord> }

const NOTHING: ProfileEdit = { page: {}, record: {} }

/** What went wrong, in the words of the service that refused it. */
const saying = async <T>(work: Promise<T>, words: (error: unknown) => string) => {
  try {
    return await work
  } catch (error) {
    throw new Error(words(error), { cause: error })
  }
}

/** What is changed on a profile and not saved yet, and the save that writes it to its page and its record. */
export function useProfileDraft({ page, record }: OpenedProfile) {
  const client = useQueryClient()
  const [edit, setEdit] = useState(NOTHING)
  const stored = page.content!
  const content: ProfileContent = { ...openedProfile(stored, record?.content), ...edit.page }
  const fields = record && ({ ...record.content, ...edit.record } as RecordFields)
  const touched = Object.keys(edit.page).length > 0 || Object.keys(edit.record).length > 0
  const next = touched ? editedDocuments(stored, record?.content, edit) : { content: null, record: null }
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: tournamentKeys.all }),
      client.invalidateQueries({ queryKey: pageKeys.all }),
    ])

  const save = useMutation({
    meta: { silent: true },
    mutationFn: async ({ publish }: { publish: boolean }) => {
      if (next.record && record) await saying<unknown>(saveRecord(page.kind, record, next.record), tournamentError)
      const conflict =
        page.kind === "TEAM" && content.organizationId
          ? "Hồ sơ vừa thay đổi, hoặc tổ chức chủ quản chưa được xuất bản. Tải lại hoặc xuất bản tổ chức trước."
          : undefined
      const words = (error: unknown) => pageError(error, conflict)
      const saved = next.content ? await saying(pageApi.save(page, next.content), words) : page
      if (publish) await saying(pageApi.publish(saved, true), words)
    },
    // The first of two writes may have gone through, so the page reads both again even after a failure.
    onSettled: refresh,
    onSuccess: () => setEdit(NOTHING),
  })
  const withdraw = useMutation({
    meta: { silent: true },
    mutationFn: () => saying(pageApi.publish(page, false), pageError),
    onSuccess: refresh,
  })
  const remove = useMutation({
    meta: { silent: true },
    mutationFn: () =>
      saying(pageApi.remove(page), (error) =>
        pageError(
          error,
          "Không xóa được: hồ sơ vừa thay đổi, đã từng xuất bản, hoặc đang có người đại diện, hoạt động cộng đồng, đội tuyển hay giải đấu dùng đến.",
        ),
      ),
    onSuccess: refresh,
  })
  return {
    content,
    fields,
    set: (patch: Partial<ProfileContent>) => setEdit((now) => ({ ...now, page: { ...now.page, ...patch } })),
    setFields: (patch: RecordFields) => setEdit((now) => ({ ...now, record: { ...now.record, ...patch } })),
    drop: () => {
      save.reset()
      setEdit(NOTHING)
    },
    /** Something differs from the server. */
    dirty: !!next.content || !!next.record,
    /** Of that, something readers would see on the page. */
    pageDirty: !!next.content,
    busy: save.isPending || withdraw.isPending || remove.isPending,
    save,
    withdraw,
    remove,
  }
}
export type ProfileDraft = ReturnType<typeof useProfileDraft>

const saveRecord = (kind: CommunityProfile["kind"], record: DocumentView<ProfileRecord>, content: ProfileRecord) =>
  kind === "TEAM"
    ? tournamentApi.save("teams", record as DocumentView<TeamContent>, content as TeamContent)
    : tournamentApi.save("players", record as DocumentView<PlayerContent>, content as PlayerContent)
