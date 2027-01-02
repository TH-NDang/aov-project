import { useMemo } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useSession } from "@/app/auth/auth-gate"
import { useTournamentAccess } from "@/features/esports/data/use-esports-data"
import { feedbackApi, feedbackKeys } from "../api/feedback-api"
import { pageApi, pageKeys } from "../api/page-api"
import { inboxEntries } from "./inbox-model"

/** The most one read brings; what waits beyond it comes up as the ones before it are answered. */
const READ = 100
const STALE = 30_000

/**
 * Everything somebody waits to hear back about: requests for a page, suggested channels and reports from the community service, feedback
 * from the Wiki service. Each is read only by those who may answer it.
 */
export function useInbox() {
  const client = useQueryClient()
  const { actorKey, canPublish, me } = useTournamentAccess()
  const mayAnswerWiki = !!useSession().actor?.capabilities.includes("media:write")
  const people = { enabled: canPublish, staleTime: STALE }
  const claims = useQuery({ queryKey: pageKeys.claims(actorKey), queryFn: () => pageApi.claims(READ), ...people })
  const reports = useQuery({ queryKey: pageKeys.reports(actorKey), queryFn: () => pageApi.reports(READ), ...people })
  const channels = useQuery({
    queryKey: pageKeys.channelSuggestions(actorKey),
    queryFn: () => pageApi.channelSuggestions(READ),
    ...people,
  })
  const feedback = useQuery({
    queryKey: feedbackKeys.open,
    queryFn: () => feedbackApi.open(READ),
    enabled: mayAnswerWiki,
    staleTime: STALE,
  })
  const reads = [canPublish && claims, canPublish && channels, canPublish && reports, mayAnswerWiki && feedback].filter(
    (read) => !!read,
  )
  const entries = useMemo(
    () =>
      inboxEntries(
        claims.data?.items ?? [],
        channels.data?.items ?? [],
        reports.data?.items ?? [],
        feedback.data?.items ?? [],
      ),
    [claims.data, channels.data, reports.data, feedback.data],
  )
  const unread = [claims.data, channels.data, reports.data, feedback.data].reduce(
    (sum, slice) => sum + (slice ? slice.totalElements - slice.items.length : 0),
    0,
  )
  const failed = reads.filter((read) => read.isLoadingError)
  return {
    entries,
    /** How many wait in all; undefined until every list is read. */
    total: reads.length && reads.every((read) => read.data) ? entries.length + unread : undefined,
    mayAnswer: reads.length > 0,
    isPending: me.isPending || reads.some((read) => read.isPending),
    isError: me.isError || failed.length > 0,
    error: me.error ?? failed[0]?.error,
    refetch: () => Promise.all([...(me.isError ? [me] : []), ...failed].map((read) => read.refetch())),
    refresh: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: pageKeys.all }),
        client.invalidateQueries({ queryKey: feedbackKeys.all }),
      ]),
  }
}

export type Inbox = ReturnType<typeof useInbox>
