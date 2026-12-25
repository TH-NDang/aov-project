import { useCallback, useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { backendRequest } from "@/app/auth/session"
import { useTypedGuard } from "@/hooks/use-typed-guard"
import { errorMessage } from "@/lib/api/errors"
import { createPublishingApi, publishingKeys, type MarketReleases } from "@/lib/api/publishing-api"
import { formatNumber } from "@/lib/text"
import { readPublicationOverview } from "@/features/publishing/api/publication-overview"
import { invalidateHeroCatalogs } from "@/features/publishing/api/publishing-cache"
import { RELEASE_REGION } from "@/features/publishing/model/release-dates"
import { translationKeys } from "@/features/translations/translation-api"
import { saveDate, saveSkins, sheetWithEdits, withRelease } from "./save-cells"
import { skinKeys } from "./skins-api"
import type { SheetRow, SkinSheet } from "./skins-model"
import { readyCells, withCells, type ReadyCells, type TypedCells, type TypedRows } from "./typed-cells"

const api = createPublishingApi(backendRequest)

/**
 * What is typed into the sheet. It stays here until it is saved together, so a hero with ten new names gets one
 * version and not ten.
 */
export function useTypedCells() {
  const client = useQueryClient()
  const [typed, setTyped] = useState<TypedRows>(() => new Map())
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const { ready, count, waiting } = useMemo(() => readyCells(typed), [typed])

  const type = useCallback(
    (row: SheetRow, change: TypedCells) =>
      setTyped((now) => {
        const next = new Map(now)
        const cells = withCells({ row, cells: now.get(row.key)?.cells ?? {} }, change)
        if (cells) next.set(row.key, { row, cells })
        else next.delete(row.key)
        return next
      }),
    [],
  )
  /** Lets go of saved cells; one typed again while it was being saved stays to be saved next. */
  const take = (key: string, saved: TypedCells) =>
    setTyped((now) => {
      const entry = now.get(key)
      if (!entry) return now
      const left = Object.entries(entry.cells).filter(([cell, value]) => {
        const written = saved[cell as keyof TypedCells]
        return typeof value === "string" ? value.trim() !== (written as string | undefined)?.trim() : value !== written
      })
      const next = new Map(now)
      if (left.length) next.set(key, { ...entry, cells: Object.fromEntries(left) })
      else next.delete(key)
      return next
    })

  const save = useMutation({
    mutationFn: async ({ dates, heroes }: ReadyCells) => {
      const total = dates.length + heroes.length
      const result = { saved: 0, drafts: 0, errors: [] as unknown[] }
      let done = 0
      setProgress({ done, total })
      // One after another: a hero is a version of its own, and what fails leaves the rest saved.
      const step = async (write: () => Promise<void>) => {
        try {
          await write()
        } catch (error) {
          result.errors.push(error)
        }
        setProgress({ done: ++done, total })
      }
      for (const entry of dates)
        await step(async () => {
          const release = await saveDate(api, entry)
          result.saved++
          client.setQueryData<MarketReleases>(
            publishingKeys.marketReleases(RELEASE_REGION),
            (now) => now && withRelease(now, release),
          )
          take(entry.row.key, { date: entry.cells.date, source: entry.cells.source })
        })
      for (const { heroId, skins } of heroes)
        await step(async () => {
          const where = await saveSkins(api, heroId, skins, await readPublicationOverview(client))
          result[where === "draft" ? "drafts" : "saved"] += skins.flatMap(({ cells }) => Object.keys(cells)).length
          client.setQueryData<SkinSheet>(skinKeys.sheet, (now) => now && sheetWithEdits(now, skins))
          for (const { row, cells } of skins) take(row.key, cells)
        })
      return result
    },
    onSuccess: ({ saved, drafts, errors }) => {
      if (saved) toast.success(`Đã lưu ${formatNumber(saved)} ô.`)
      if (drafts) toast.info(`${formatNumber(drafts)} ô nằm trong bản nháp đang mở, đăng cùng bản nháp đó.`)
      if (errors.length) toast.error(`${formatNumber(errors.length)} mục chưa lưu được: ${errorMessage(errors[0])}`)
    },
    onSettled: async (_result, _error, { dates, heroes }) => {
      setProgress(null)
      await Promise.all([
        dates.length && client.invalidateQueries({ queryKey: publishingKeys.allReleases }),
        heroes.length && invalidateHeroCatalogs(client),
        heroes.length && client.invalidateQueries({ queryKey: publishingKeys.allRevisions }),
        heroes.length && client.invalidateQueries({ queryKey: translationKeys.all }),
      ])
    },
  })

  const drop = () => setTyped(new Map())
  useTypedGuard({ count, unit: "ô", saving: save.isPending, drop })

  return {
    typed,
    count,
    waiting,
    progress,
    type,
    drop,
    ready: count > waiting,
    save: () => count > waiting && !save.isPending && save.mutate(ready),
    saving: save.isPending,
  }
}
