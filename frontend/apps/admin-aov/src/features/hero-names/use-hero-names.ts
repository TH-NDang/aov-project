import { useCallback, useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import { useTypedGuard } from "@/hooks/use-typed-guard"
import { formatNumber } from "@/lib/text"
import { useReferenceCatalog } from "@/features/terminology/catalog"
import { invalidateReferenceCatalog } from "@/features/terminology/reference-api"
import { createReferenceSettingsApi, referenceSettingsKeys } from "@/features/terminology/settings-api"
import {
  editCount,
  heroNameRows,
  withEdit,
  withHeroNames,
  type HeroNameEdits,
  type HeroNameRow,
  type NameColumnKey,
} from "./hero-names-model"

const NO_EDITS: HeroNameEdits = new Map()
const NO_HEROES: EntityReference[] = []
const settingsApi = createReferenceSettingsApi()

/** What each hero is called in every market, with what is typed on this page and not saved yet. */
export function useHeroNames() {
  const client = useQueryClient()
  const { catalog, settings, config, canEdit, resolveIcon } = useReferenceCatalog()
  const heroes = catalog.data ?? NO_HEROES
  const rows = useMemo(() => heroNameRows(heroes, config), [heroes, config])
  const [edits, setEdits] = useState(NO_EDITS)
  const count = editCount(edits)

  const type = useCallback(
    (row: HeroNameRow, column: NameColumnKey, text: string) => setEdits((now) => withEdit(now, row, column, text)),
    [],
  )
  const save = useMutation({
    mutationFn: async (typed: HeroNameEdits) => {
      // The names share one document with the glossary, so they go into it as the server has it now.
      const { settings: current, version } = await settingsApi.load()
      return settingsApi.save(withHeroNames(current, heroes, typed), version)
    },
    onSuccess: async (saved, typed) => {
      client.setQueryData(referenceSettingsKeys.all, saved)
      setEdits(NO_EDITS)
      toast.success(`Đã lưu ${formatNumber(editCount(typed))} tên.`)
      await invalidateReferenceCatalog(client)
    },
  })
  const drop = () => setEdits(NO_EDITS)
  useTypedGuard({ count, unit: "tên", saving: save.isPending, drop })

  return {
    rows,
    edits,
    count,
    pending: catalog.isPending || settings.isPending,
    error: catalog.error ?? settings.error,
    mayEdit: canEdit && settings.isSuccess && catalog.isSuccess,
    resolveIcon,
    type,
    drop,
    saving: save.isPending,
    save: () => count > 0 && !save.isPending && save.mutate(edits),
  }
}
export type HeroNames = ReturnType<typeof useHeroNames>
