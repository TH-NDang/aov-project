import { useEffect, useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { errorMessage, isApiError } from "@/lib/api/errors"
import { heroChangesOptions, refreshHeroChanges, saveHeroChange } from "@/features/publishing/api/hero-changes-api"
import type { RecordedChangeSet } from "@/features/publishing/components/patch-changes/patch-change-lines"
import {
  changedParts,
  hasChanges,
  isBlankDraft,
  type HeroDraft,
} from "@/features/publishing/model/patch-changes/hero-draft"

export interface HeroDraftEntry {
  draft: HeroDraft
  /** Holds something the server does not. */
  dirty: boolean
  saving: boolean
  /** Why the last save did not go through. */
  error?: string
}

interface SaveRequest {
  variantId: string
  locale: string
  heroId: string
  name: string
  draft: HeroDraft
}

const keyOf = (variantId: string, locale: string, heroId: string) => [variantId, locale, heroId].join(":")
/** One message at a time: saving hero after hero must not pile them up. */
const TOAST = "patch-hero-saved"

/**
 * What is being written about the heroes of a patch. Drafts live with the page, so moving between heroes, tabs and
 * patches keeps them. A save runs behind the editor, one after another, and its draft goes once the list holds it; a
 * save that failed leaves the draft where it was, with the reason.
 */
export function useHeroDrafts(variantId: string, locale: string) {
  const client = useQueryClient()
  const [entries, setEntries] = useState<Readonly<Record<string, HeroDraftEntry>>>({})
  const put = (key: string, change: (entry?: HeroDraftEntry) => HeroDraftEntry | undefined) =>
    setEntries((current) => {
      const { [key]: entry, ...rest } = current
      const next = change(entry)
      return next ? { ...rest, [key]: next } : rest
    })
  const patch = (request: SaveRequest, part: Partial<HeroDraftEntry>) =>
    put(keyOf(request.variantId, request.locale, request.heroId), (entry) => entry && { ...entry, ...part })

  const { mutate } = useMutation({
    scope: { id: "patch-heroes" },
    mutationFn: async (request: SaveRequest) => {
      // Read when the save runs: the one before it may have changed the list.
      const rows = client.getQueryData(heroChangesOptions(request.variantId, request.locale).queryKey)
      const change = rows?.find((row) => row.heroId === request.heroId)
      await saveHeroChange({ ...request, change }, request.draft)
    },
    onSuccess: async (_, request) => {
      await refreshHeroChanges(client, request.heroId)
      toast.success(`Đã lưu ${request.name}`, { id: TOAST })
      // Edits made while it was being saved stay.
      put(keyOf(request.variantId, request.locale, request.heroId), (entry) =>
        entry && entry.draft !== request.draft ? { ...entry, saving: false } : undefined,
      )
    },
    onError: async (failure, request) => {
      const error = isApiError(failure, "HERO_PATCH_CHANGE_CONFLICT")
        ? "Vừa có người sửa tướng này. Lưu lại để ghi đè."
        : errorMessage(failure)
      patch(request, { saving: false, dirty: true, error })
      toast.error(`Chưa lưu được ${request.name}. ${error}`)
      // A save that stopped half way has written its first part, and a conflict means the list is out of date.
      await refreshHeroChanges(client, request.heroId)
    },
    meta: { silent: true },
  })

  const mine = useMemo(() => {
    const prefix = keyOf(variantId, locale, "")
    return new Map(
      Object.entries(entries)
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, entry]) => [key.slice(prefix.length), entry]),
    )
  }, [entries, variantId, locale])

  const unsaved = Object.values(entries).some((entry) => entry.dirty)
  // Closing the tab also cuts off a save on its way; another page of the app does not.
  const busy = unsaved || Object.values(entries).some((entry) => entry.saving)
  useEffect(() => {
    if (!busy) return
    const hold = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", hold)
    return () => window.removeEventListener("beforeunload", hold)
  }, [busy])

  return {
    /** The drafts of the patch on screen, by hero. */
    drafts: mine,
    /** Something anywhere on the page would be lost by leaving it. */
    unsaved,
    edit: (heroId: string, change: RecordedChangeSet | undefined, draft: HeroDraft) =>
      put(keyOf(variantId, locale, heroId), (entry) => ({
        draft,
        dirty: change ? hasChanges(changedParts(change, draft, locale)) : !isBlankDraft(draft),
        saving: entry?.saving ?? false,
        error: entry?.error,
      })),
    drop: (heroId: string) => put(keyOf(variantId, locale, heroId), () => undefined),
    save: (heroId: string, name: string, draft: HeroDraft) => {
      const request = { variantId, locale, heroId, name, draft }
      patch(request, { saving: true, dirty: false, error: undefined })
      mutate(request)
    },
  }
}

export type HeroDrafts = ReturnType<typeof useHeroDrafts>
