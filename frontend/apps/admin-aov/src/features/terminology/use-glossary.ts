import { useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import type { EntityReference, RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import { confirmDiscard } from "@/components/confirm-dialog"
import { leavingPage, useLeaveGuard } from "@/hooks/use-leave-guard"
import { useUnloadWarning } from "@/hooks/use-unload-warning"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { translationKeys } from "@/features/translations/translation-api"
import { useReferenceCatalog } from "./catalog"
import { entryKey, isTerm, withEdits, type GlossaryEdits } from "./glossary-model"
import { mergeReferenceCatalog } from "./hero-aliases"
import { invalidateReferenceCatalog } from "./reference-api"
import { referenceSettingsKeys, saveSettings } from "./settings-api"

const NONE: GlossaryEdits = new Map()

/**
 * The terms and the other names of heroes and items, with what was changed on this page. All of them live in one
 * document: an entry saved alone is written into that document as the server has it now.
 */
export function useGlossary() {
  const client = useQueryClient()
  const { catalog, settings: document, config, entities: known, canEdit, resolveIcon } = useReferenceCatalog()
  const [edits, setEdits] = useState(NONE)
  const settings = useMemo(() => withEdits(config, edits), [config, edits])
  const entities = useMemo(() => {
    const originals = known.filter((entity) => !isTerm(entity))
    const canonical = new Map(catalog.data?.map((entity) => [entryKey(entity), entity]))
    return mergeReferenceCatalog(
      originals.map((entity) => canonical.get(entryKey(entity)) ?? entity),
      settings.entities,
      true,
    )
  }, [known, catalog.data, settings.entities])
  const own = useMemo(() => new Map(settings.entities.map((entity) => [entryKey(entity), entity])), [settings.entities])

  const saved = useMemo(() => new Map(config.entities.map((entity) => [entryKey(entity), entity])), [config.entities])

  const drop = (key: string) =>
    setEdits((now) => {
      const next = new Map(now)
      next.delete(key)
      return next
    })

  /** Keeps a change; one that puts everything back as it was saved is no change. */
  const put = (key: string, entity: EntityReference | null) =>
    JSON.stringify(entity) === JSON.stringify(saved.get(key) ?? null)
      ? drop(key)
      : setEdits((now) => new Map(now).set(key, entity))

  const save = useMutation({
    mutationFn: async (change: (settings: RichTextSettings) => RichTextSettings) => {
      if (!document.data) throw new Error("Chưa tải được thuật ngữ.")
      return saveSettings(change(document.data.settings), document.data.version)
    },
    // The page says what went wrong.
    meta: { silent: true },
    onSuccess: async (saved) => {
      client.setQueryData(referenceSettingsKeys.all, saved)
      await Promise.all([
        invalidateReferenceCatalog(client),
        client.invalidateQueries({ queryKey: translationKeys.all }),
      ])
    },
    onError: async (error) => {
      if (!(error instanceof ApiError) || error.status !== 409) return void toast.error(errorMessage(error))
      // What was typed stays, on top of what the other person saved.
      await document.refetch()
      toast.error("Thuật ngữ vừa được sửa ở nơi khác. Đã tải bản mới, xem lại rồi đăng.")
    },
  })
  const busy = save.isPending

  /** Saves one entry alone; null takes its own settings away. */
  const saveEntry = (key: string, entity: EntityReference | null, done: () => void) =>
    save.mutate((now) => withEdits(now, new Map([[key, entity]])), {
      onSuccess: () => {
        drop(key)
        done()
      },
    })

  const leaving = async () => {
    const leave = await confirmDiscard({
      title: "Rời trang thuật ngữ?",
      description: "Thay đổi chưa lưu sẽ bị bỏ.",
      confirmLabel: "Bỏ và rời trang",
    })
    if (leave) setEdits(NONE)
    return leave
  }
  useLeaveGuard(leavingPage(edits.size > 0 || busy), leaving)
  useUnloadWarning(edits.size > 0 || busy)

  return {
    settings,
    entities,
    own,
    /** What the server has, without the edits. */
    saved,
    edits,
    /** The entries as their own pages have them, before anything set here. */
    originals: catalog.data,
    pending: document.isPending,
    error: document.error,
    retry: () => void document.refetch(),
    /** The heroes and items did not load, so only the terms are listed. */
    partial: catalog.isError,
    mayEdit: canEdit && !!document.data,
    busy,
    resolveIcon,
    put,
    drop,
    saveEntry,
    /** Saves what holds for every entry, such as the language used where a translation is missing. */
    saveRules: (rules: Partial<Pick<RichTextSettings, "autoRecognize" | "fallbackLocale">>, done: () => void) =>
      save.mutate((now) => ({ ...now, ...rules }), {
        onSuccess: () => {
          toast.success("Đã đăng.")
          done()
        },
      }),
  }
}
export type Glossary = ReturnType<typeof useGlossary>
