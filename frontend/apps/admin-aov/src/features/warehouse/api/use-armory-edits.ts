import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { WarehouseContents, WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { confirmDiscard } from "@/components/confirm-dialog"
import { leavingPage, useLeaveGuard } from "@/hooks/use-leave-guard"
import { useUnloadWarning } from "@/hooks/use-unload-warning"
import { publishingKeys } from "@/lib/api/publishing-api"
import type { ArmoryEntry } from "../model/armory-list"
import { armoryMissing, missingBlocker } from "../model/armory-check"
import { invalidateWarehouseCatalogs, storeWarehouseEntry, warehouseApi } from "./warehouse-api"

/** An entry changed here: the version the change was made on, and what it should become. */
export interface ArmoryEdit<K extends WarehouseKind = WarehouseKind> {
  entry: ArmoryEntry<K>
  content: WarehouseContents[K]
  /** The patch a first draft records its data at; every other version keeps the one it has. */
  patchId: string | null
}

/** Why a published entry is being changed, which its new version says for good. */
export interface ArmoryReason {
  cause: "CONTENT_CORRECTION" | "GAME_PATCH" | "TRANSLATION_UPDATE"
  patchVariantId: string | null
}

type Edits<K extends WarehouseKind> = ReadonlyMap<string, ArmoryEdit<K>>

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const patchOf = (entry: ArmoryEntry) => entry.revision.effectiveFromPatchVariantId
/**
 * The entries of one catalog changed on this page. Nothing reaches the server until it is sent, and a published entry
 * gets its draft only then, so looking around and trying things out leaves no drafts behind.
 */
export function useArmoryEdits<K extends WarehouseKind>(kind: K) {
  const client = useQueryClient()
  const [edits, setEdits] = useState<Edits<K>>(() => new Map())
  // Moves made on the shop board, newest last, each with how its item stood before.
  const [steps, setSteps] = useState<{ id: string; before?: ArmoryEdit<K> }[]>([])

  const put = (id: string, edit?: ArmoryEdit<K>) =>
    setEdits((now) => {
      const next = new Map(now)
      if (edit && !(same(edit.content, edit.entry.content) && edit.patchId === patchOf(edit.entry))) next.set(id, edit)
      else next.delete(id)
      return next
    })

  const send = useMutation({
    mutationFn: async ({
      ids,
      reason,
      publish,
    }: {
      ids: readonly string[]
      reason: ArmoryReason
      publish?: boolean
    }) => {
      const sent: ArmoryEntry<K>[] = []
      const saved: string[] = []
      try {
        for (const id of ids) {
          const edit = edits.get(id)
          if (!edit) continue
          let { entry } = edit
          if (entry.revision.state !== "DRAFT") {
            entry = await warehouseApi.fork(kind, entry, reason.cause, reason.patchVariantId ?? undefined)
            // From here on the edit belongs to the draft, so sending again after a failure carries on with it.
            put(id, { ...edit, entry, patchId: patchOf(entry) })
          }
          const patchId = edit.entry.revision.state === "DRAFT" ? edit.patchId : patchOf(entry)
          entry = await warehouseApi.save(kind, entry, edit.content, patchId)
          saved.push(id)
          storeWarehouseEntry(client, kind, entry)
          if (publish) {
            const missing = armoryMissing(kind, entry).map((field) => missingBlocker(field).message)
            if (missing.length) throw new Error(`Đã lưu nháp, chưa xuất bản được. ${missing.join(" ")}`)
            entry = await warehouseApi.publish(kind, entry)
            storeWarehouseEntry(client, kind, entry)
          }
          sent.push(entry)
        }
      } finally {
        await refresh()
        // Only once the catalogs hold what was saved, so the page never falls back to the old version.
        for (const id of saved) put(id)
      }
      return sent
    },
    meta: { silent: true },
    onSuccess: () => setSteps([]),
  })
  const publishDraft = useMutation({
    mutationFn: (draft: ArmoryEntry<K>) => warehouseApi.publish(kind, draft).finally(refresh),
    meta: { silent: true },
  })
  const discardDraft = useMutation({
    mutationFn: (draft: ArmoryEntry<K>) => warehouseApi.discard(kind, draft).finally(refresh),
    onSuccess: (_, draft) => put(draft.id),
  })
  function refresh() {
    return Promise.all([
      invalidateWarehouseCatalogs(client),
      client.invalidateQueries({ queryKey: publishingKeys.overview }),
    ])
  }

  const busy = send.isPending || publishDraft.isPending || discardDraft.isPending
  const leaving = async () => {
    const leave = await confirmDiscard({
      title: `Còn ${edits.size} mục chưa lưu`,
      description: "Lưu nháp trước khi rời trang, hoặc bỏ phần đang sửa.",
      confirmLabel: "Bỏ và rời trang",
    })
    if (leave) {
      setEdits(new Map())
      setSteps([])
    }
    return leave
  }
  useLeaveGuard(leavingPage(edits.size > 0 || busy), leaving)
  useUnloadWarning(edits.size > 0 || busy)

  return {
    edits,
    busy,
    send,
    publishDraft,
    discardDraft,
    refresh,
    change(entry: ArmoryEntry<K>, patch: { content?: WarehouseContents[K]; patchId?: string | null }) {
      const now = edits.get(entry.id) ?? { entry, content: entry.content, patchId: patchOf(entry) }
      setSteps((all) => all.filter((step) => step.id !== entry.id))
      put(entry.id, { ...now, ...patch })
    },
    /** A move on the board, which can be taken back on its own. */
    step(entry: ArmoryEntry<K>, content: WarehouseContents[K]) {
      const before = edits.get(entry.id)
      setSteps((all) => [...all.slice(-19), { id: entry.id, before }])
      put(entry.id, { entry: before?.entry ?? entry, patchId: before?.patchId ?? patchOf(entry), content })
    },
    undo: steps.length
      ? () => {
          const last = steps.at(-1)!
          setSteps((all) => all.slice(0, -1))
          put(last.id, last.before)
        }
      : undefined,
    drop(id: string) {
      setSteps((all) => all.filter((step) => step.id !== id))
      put(id)
    },
    dropAll() {
      setSteps([])
      setEdits(new Map())
    },
  }
}
export type ArmoryEdits<K extends WarehouseKind = WarehouseKind> = ReturnType<typeof useArmoryEdits<K>>
