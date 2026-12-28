import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import type { CircuitMarkId } from "@aov/ui/lib/circuit-marks"
import { competitionApi, competitionKeys } from "@/features/competition/competition-api"
import { tournamentMark, useCircuitMarks, useCircuitPages } from "@/features/competition/use-circuit-marks"
import { useTournamentRecording, useTournamentStats } from "@/features/esports/data/use-esports-data"
import { tournamentApi, tournamentKeys } from "../api/tournament-api"
import { coverageOf, type Coverage } from "../model/recording-coverage"
import type { CircuitRef } from "../model/season-matrix"
import { partsByMainEvent } from "../model/tournament-parts"

type Entry = DocumentView<TournamentContent>

/** What the hub tells of one tournament. What is still being counted, or could not be, is undefined. */
export type HubEvent = {
  entry: Entry
  coverage?: Coverage
  /** Readers see it on Stream. */
  published?: boolean
  /** How many of its parts the owner checked by hand. */
  checked?: number
  /** Matches with a score, of all its matches. */
  played: number
  matches: number
  /** The tournaments that are parts of it, each recorded and measured on its own. */
  parts: readonly HubEvent[]
  /** The mark of its circuit, which stands where its logo would. */
  mark?: CircuitMarkId
}

/**
 * Every main event and its parts with their counts, read once: the registry holds a few hundred, and the hub shows them
 * together.
 */
export function useTournamentHub(actorKey: string) {
  const events = useQuery({
    queryKey: tournamentKeys.hub(actorKey),
    queryFn: ({ signal }) => tournamentApi.list("tournaments", signal, { sort: "RECENT" }),
    staleTime: 30_000,
  })
  const plans = useQuery({ queryKey: competitionKeys.summaries(actorKey), queryFn: competitionApi.summaries })
  const checks = useQuery({
    queryKey: competitionKeys.verificationSummaries(actorKey),
    queryFn: competitionApi.verificationSummaries,
    staleTime: 30_000,
  })
  const counters = useTournamentStats()
  const recording = useTournamentRecording()
  const circuitPages = useCircuitPages()
  const marks = useCircuitMarks()

  const entries = useMemo(() => (events.data ?? []).filter((entry) => !entry.content.parentTournamentId), [events.data])
  const partsOf = useMemo(() => partsByMainEvent(events.data ?? []), [events.data])
  const published = useMemo(
    () => plans.data && new Set(plans.data.filter((plan) => plan.publishedAt).map((plan) => plan.id)),
    [plans.data],
  )
  const coverage = useMemo(() => {
    if (!recording.data) return undefined
    const counts = new Map(recording.data.map((row) => [row.tournamentId, row]))
    return new Map((events.data ?? []).map((entry) => [entry.id, coverageOf(entry.content, counts.get(entry.id))]))
  }, [recording.data, events.data])
  const circuits = useMemo(() => {
    const pages = new Map((circuitPages.data?.items ?? []).map((page) => [page.id, page]))
    const result = new Map<string, CircuitRef>()
    for (const { id, circuit, circuitPageId } of plans.data ?? [])
      if (circuit) {
        const page = circuitPageId ? pages.get(circuitPageId) : undefined
        result.set(id, {
          id: circuitPageId || circuit,
          name: circuit,
          shortName: page?.content?.shortName ?? undefined,
          code: page?.code,
        })
      }
    return result
  }, [plans.data, circuitPages.data])
  const about = useMemo(() => {
    const played = new Map((counters.data ?? []).map((row) => [row.tournamentId, row]))
    const planned = new Map((plans.data ?? []).map((plan) => [plan.id, plan]))
    const checked = new Map((checks.data ?? []).map((row) => [row.tournamentId, row.parts]))
    const about = (entry: Entry): HubEvent => ({
      entry,
      coverage: coverage?.get(entry.id),
      published: published?.has(entry.id),
      checked: checked.get(entry.id),
      played: played.get(entry.id)?.played ?? 0,
      // The plan also has the matches nobody made a record for yet.
      matches: planned.get(entry.id)?.matches ?? played.get(entry.id)?.matches ?? 0,
      parts: (partsOf.get(entry.id) ?? []).map(about),
      mark: tournamentMark(marks, entry.id, entry.content.code),
    })
    return about
  }, [counters.data, plans.data, checks.data, coverage, published, partsOf, marks])

  return {
    entries,
    about,
    circuits,
    coverage,
    published,
    partsOf,
    isPending: events.isPending || plans.isPending,
    error: events.isLoadingError ? events.error : null,
    retry: () => void events.refetch(),
    /** The shares could not be read; the tournaments themselves could. */
    countsFailed: recording.isError || counters.isError,
    retryCounts: () => void Promise.all([recording.refetch(), counters.refetch()]),
  }
}
