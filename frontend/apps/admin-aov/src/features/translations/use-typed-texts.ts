import { useCallback, useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { backendRequest } from "@/app/auth/session"
import { useTypedGuard } from "@/hooks/use-typed-guard"
import { errorMessage } from "@/lib/api/errors"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { formatNumber } from "@/lib/text"
import { gameModeApi, gameModeKeys } from "@/features/game-modes/game-mode-api"
import { readPublicationOverview } from "@/features/publishing/api/publication-overview"
import { invalidateHeroCatalogs } from "@/features/publishing/api/publishing-cache"
import { createReferenceSettingsApi, referenceSettingsKeys } from "@/features/terminology/settings-api"
import { createWarehouseApi, invalidateWarehouseCatalogs } from "@/features/warehouse/api/warehouse-api"
import { saveTexts, type TextStores } from "./save-texts"
import { translationKeys } from "./translation-api"
import type { CoverageEntry, TranslationCoverage } from "./translation-model"
import {
  byOwner,
  isHeroArea,
  readyTexts,
  skillsByHero,
  textKey,
  withWritten,
  type TypedText,
  type TypedTexts,
} from "./typed-texts"

const stores: TextStores = {
  heroes: createPublishingApi(backendRequest),
  armory: createWarehouseApi(),
  terms: createReferenceSettingsApi(),
  modes: gameModeApi,
}
const NO_ENTRIES: CoverageEntry[] = []

/**
 * The translations typed on this page. They stay here until they are saved together, so a hero with ten new names gets
 * one version and not ten.
 */
export function useTypedTexts(coverage: TranslationCoverage | undefined) {
  const client = useQueryClient()
  const [typed, setTyped] = useState<TypedTexts>(() => new Map())
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const entries = coverage?.entries ?? NO_ENTRIES
  const skills = useMemo(() => skillsByHero(entries), [entries])
  const { ready, waiting } = useMemo(() => readyTexts(typed, skills), [typed, skills])

  const type = useCallback(
    (entry: CoverageEntry, locale: string, field: string, text: string) =>
      setTyped((now) => {
        const next = new Map(now)
        const key = textKey(entry, locale, field)
        if (text.trim()) next.set(key, { entry, locale, field, text })
        else next.delete(key)
        return next
      }),
    [],
  )
  const fill = (texts: readonly TypedText[]) =>
    setTyped(
      (now) => new Map([...now, ...texts.map((text) => [textKey(text.entry, text.locale, text.field), text] as const)]),
    )
  const take = (texts: readonly TypedText[]) =>
    setTyped((now) => {
      const next = new Map(now)
      for (const { entry, locale, field, text } of texts) {
        const key = textKey(entry, locale, field)
        // Words typed again while they were being saved stay to be saved next.
        if (next.get(key)?.text === text) next.delete(key)
      }
      return next
    })

  const save = useMutation({
    mutationFn: async (texts: readonly TypedText[]) => {
      const owners = byOwner(texts)
      const result = { published: 0, drafts: 0, errors: [] as unknown[] }
      setProgress({ done: 0, total: owners.length })
      // One owner after another: each is a version of its own, and one that fails leaves the others saved.
      for (const [index, owner] of owners.entries()) {
        try {
          const where = await saveTexts(stores, owner, await readPublicationOverview(client))
          result[where === "draft" ? "drafts" : "published"] += owner.texts.length
          take(owner.texts)
          client.setQueryData<TranslationCoverage>(
            translationKeys.coverage,
            (now) => now && withWritten(now, owner.texts),
          )
        } catch (error) {
          result.errors.push(error)
        }
        setProgress({ done: index + 1, total: owners.length })
      }
      return result
    },
    onSuccess: ({ published, drafts, errors }) => {
      if (published) toast.success(`Đã đăng ${formatNumber(published)} bản dịch.`)
      if (drafts) toast.info(`${formatNumber(drafts)} bản dịch nằm trong bản nháp đang mở, đăng cùng bản nháp đó.`)
      if (errors.length) toast.error(`${formatNumber(errors.length)} mục chưa lưu được: ${errorMessage(errors[0])}`)
    },
    onSettled: async (_result, _error, texts) => {
      setProgress(null)
      const areas = texts.map(({ entry }) => entry.area)
      await Promise.all([
        areas.some(isHeroArea) && invalidateHeroCatalogs(client),
        areas.some(isHeroArea) && client.invalidateQueries({ queryKey: publishingKeys.allRevisions }),
        areas.some((area) => !isHeroArea(area) && area !== "TERM" && area !== "GAME_MODE") &&
          invalidateWarehouseCatalogs(client),
        areas.includes("TERM") && client.invalidateQueries({ queryKey: referenceSettingsKeys.all }),
        areas.includes("GAME_MODE") && client.invalidateQueries({ queryKey: gameModeKeys.all }),
      ])
    },
  })

  const drop = () => setTyped(new Map())
  useTypedGuard({ count: typed.size, unit: "bản dịch", saving: save.isPending, drop })

  return {
    typed,
    skills,
    ready,
    waiting,
    progress,
    type,
    fill,
    drop,
    save: () => ready.length && !save.isPending && save.mutate(ready),
    saving: save.isPending,
  }
}
export type TypedTextEdits = ReturnType<typeof useTypedTexts>
