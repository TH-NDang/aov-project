import { useCallback, useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTypedGuard } from "@/hooks/use-typed-guard"
import { errorMessage } from "@/lib/api/errors"
import { formatNumber } from "@/lib/text"
import {
  rankingApi,
  rankingKeys,
  type RankingDetail,
  type RankingHero,
  type RankingMetric,
  type RankingSummary,
} from "./ranking-api"
import { readyValues, withText, type TypedValues, type ValueEdit } from "./typed-values"
import { patchSummary, patchValue } from "./use-ranking"

/** What is typed over the numbers of a snapshot. It stays here until it is saved together. */
export function useTypedValues(snapshot: RankingDetail) {
  const client = useQueryClient()
  const [typed, setTyped] = useState<TypedValues>(() => new Map())
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const { ready, count, waiting } = useMemo(() => readyValues(snapshot.heroes, typed), [snapshot.heroes, typed])

  const type = useCallback(
    (hero: RankingHero, metric: RankingMetric, text: string) => setTyped((now) => withText(now, hero, metric, text)),
    [],
  )

  const save = useMutation({
    mutationFn: async (edits: readonly ValueEdit[]) => {
      const live = !!snapshot.confirmedAt
      const errors: unknown[] = []
      let latest: RankingSummary | null = null
      setProgress({ done: 0, total: edits.length })
      // One after another: every number carries a version of its own, and what fails leaves the rest saved.
      for (const [index, { heroId, value, number }] of edits.entries()) {
        try {
          const saved = await rankingApi.review(snapshot.id, heroId, value.metric, {
            expectedVersion: value.version,
            number,
            needsReview: number == null,
            note: value.note,
          })
          latest = saved.snapshot
          patchValue(client, heroId, saved)
          setTyped((now) => {
            const { [value.metric]: _written, ...left } = now.get(heroId) ?? {}
            const next = new Map(now)
            if (Object.keys(left).length) next.set(heroId, left)
            else next.delete(heroId)
            return next
          })
        } catch (error) {
          errors.push(error)
        }
        setProgress({ done: index + 1, total: edits.length })
      }
      // Emptying a number takes the whole snapshot off the Wiki; one that was there goes back with the number left out.
      if (live && latest && !latest.confirmedAt) patchSummary(client, await rankingApi.confirm(latest))
      return { saved: edits.length - errors.length, errors }
    },
    onSuccess: ({ saved, errors }) => {
      if (saved) toast.success(`Đã lưu ${formatNumber(saved)} số.`)
      if (errors.length) {
        toast.error(`${formatNumber(errors.length)} số chưa lưu được: ${errorMessage(errors[0])}`)
        // Most likely someone else saved the same number, so the next try starts from theirs.
        return client.invalidateQueries({ queryKey: rankingKeys.detail(snapshot.id) })
      }
    },
    onSettled: () => setProgress(null),
  })

  const drop = () => setTyped(new Map())
  useTypedGuard({ count, unit: "số", saving: save.isPending, drop })

  return {
    typed,
    count,
    waiting,
    progress,
    type,
    drop,
    ready: ready.length > 0,
    save: () => ready.length > 0 && !save.isPending && save.mutate(ready),
    saving: save.isPending,
  }
}
