import type { QueryClient } from "@tanstack/react-query"
import type { LinkMentionKind } from "@aov/community-contracts"
import { competitionKeys } from "@/features/competition/competition-api"
import { tournamentKeys, type RecordKind } from "./tournament-api"

/** The records whose text holds each kind of name, which a link changes. */
const RECORDS: Record<LinkMentionKind, RecordKind> = {
  GAME_MVP: "games",
  SERIES_MVP: "series",
  SERIES_BROADCAST: "series",
  AWARD_PLAYER: "tournaments",
  AWARD_TEAM: "tournaments",
}

/** Reads again what a link of these kinds shows in: the names left, their counts and the records themselves. */
export const refreshLinkReview = (client: QueryClient, actorKey: string, kinds: readonly LinkMentionKind[]) =>
  Promise.all([
    ...kinds.flatMap((kind) => [
      client.invalidateQueries({ queryKey: tournamentKeys.linkReview(actorKey, kind) }),
      client.invalidateQueries({ queryKey: tournamentKeys.kind(RECORDS[kind]) }),
    ]),
    client.invalidateQueries({ queryKey: tournamentKeys.linkReviewFacets(actorKey) }),
    client.invalidateQueries({ queryKey: competitionKeys.all }),
  ])
