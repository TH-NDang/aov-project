import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { DocumentView, TournamentContent, TournamentPart } from "@aov/community-contracts"
import type { CircuitMarkId } from "@aov/ui/lib/circuit-marks"
import { competitionApi, competitionKeys } from "@/features/competition/competition-api"
import { useCircuitMarks, useCircuitPages } from "@/features/competition/use-circuit-marks"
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
  parts: readonly TournamentPart[]
  /** The mark of its circuit, which stands where its logo would. */
  mark?: CircuitMarkId
}

const NONE: readonly TournamentPart[] = []

/** Every main event with its counts, read once: the registry holds a few hundred, and the hub shows them together. */
export function useTournamentHub(actorKey: string) {
  const events = useQuery({
    queryKey: tournamentKeys.mainEvents(actorKey),
    queryFn: ({ signal }) => tournamentApi.list("tournaments", signal, { level: "MAIN", sort: "RECENT" }),
    staleTime: 30_000,
  })
  const parts = useQuery({
    queryKey: tournamentKeys.parts(actorKey, "every"),
    queryFn: ({ signal }) => tournamentApi.tournamentParts(undefined, signal),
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

  const entries = useMemo(() => events.data ?? [], [events.data])
  const partsOf = useMemo(() => partsByMainEvent(parts.data ?? []), [parts.data])
  const published = useMemo(
    () => plans.data && new Set(plans.data.filter((plan) => plan.publishedAt).map((plan) => plan.id)),
    [plans.data],
  )
  const coverage = useMemo(() => {
    if (!recording.data) return undefined
    const counts = new Map(recording.data.map((row) => [row.tournamentId, row]))
    return new Map(entries.map((entry) => [entry.id, coverageOf(entry.content, counts.get(entry.id))]))
  }, [recording.data, entries])
  const circuits = useMemo(() => {
    const codes = new Map((circuitPages.data?.items ?? []).map((page) => [page.id, page.code]))
    const result = new Map<string, CircuitRef>()
    for (const { id, circuit, circuitPageId } of plans.data ?? [])
      if (circuit)
        result.set(id, {
          id: circuitPageId || circuit,
          name: circuit,
          code: circuitPageId ? codes.get(circuitPageId) : undefined,
        })
    return result
  }, [plans.data, circuitPages.data])
  const about = useMemo(() => {
    const played = new Map((counters.data ?? []).map((row) => [row.tournamentId, row]))
    const planned = new Map((plans.data ?? []).map((plan) => [plan.id, plan]))
    const checked = new Map((checks.data ?? []).map((row) => [row.tournamentId, row.parts]))
    return (entry: Entry): HubEvent => ({
      entry,
      coverage: coverage?.get(entry.id),
      published: published?.has(entry.id),
      checked: checked.get(entry.id),
      played: played.get(entry.id)?.played ?? 0,
      // The plan also has the matches nobody made a record for yet.
      matches: planned.get(entry.id)?.matches ?? played.get(entry.id)?.matches ?? 0,
      parts: partsOf.get(entry.id) ?? NONE,
      mark: marks.get(entry.id),
    })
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
