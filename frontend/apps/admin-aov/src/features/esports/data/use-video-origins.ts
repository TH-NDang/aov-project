import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile, YouTubeOrigins } from "@aov/community-contracts"
import { communityRequest } from "@/app/auth/session"
import { competitionApi, competitionKeys } from "@/features/competition/competition-api"
import { tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { officialChannelLinks, videoOrigin } from "../model/video-links"
import { youtubeVideoId } from "../model/vod"
import { useActorKey, useRecords } from "./use-esports-data"

const KEPT = 60 * 60_000

/**
 * Who published the videos of a match, and which of them come from the tournament's own channels: the channel links of
 * the tournament, of its main event and of its organizer's page. Nothing is read until the links are known; YouTube
 * answers through the service, which keeps each answer a day.
 */
export function useVideoOrigins(tournamentId: string | null | undefined, urls: (string | null | undefined)[]) {
  const actorKey = useActorKey()
  const enabled = !!tournamentId
  const tournaments = useRecords("tournaments", enabled)
  const tournament = tournaments.data?.find((entry) => entry.id === tournamentId)
  const parentId = tournament?.content.parentTournamentId
  const parent = parentId ? tournaments.data?.find((entry) => entry.id === parentId) : undefined
  const plan = useQuery({
    queryKey: competitionKeys.plan(actorKey, tournamentId ?? ""),
    queryFn: () => competitionApi.read(tournamentId!),
    enabled,
    retry: false,
  })
  const organizerId = plan.data?.content.plan.organizerPageId ?? null
  const organizer = useQuery({
    queryKey: tournamentKeys.organizerPage(organizerId),
    queryFn: () => communityRequest<CommunityProfile>(`/pages/${encodeURIComponent(organizerId!)}`),
    enabled: !!organizerId,
    staleTime: KEPT,
    retry: false,
  })
  const channels = useMemo(
    () => officialChannelLinks(tournament?.content.links, parent?.content.links, organizer.data?.content?.links),
    [tournament, parent, organizer.data],
  )
  // The links themselves, not the array they came in, say when to ask again.
  const key = urls.join("\n")
  const ids = useMemo(
    () =>
      [
        ...new Set(
          key
            .split("\n")
            .map(youtubeVideoId)
            .filter((id) => id !== null),
        ),
      ].sort(),
    [key],
  )
  const settled = tournaments.isSuccess && !plan.isPending && (!organizerId || !organizer.isPending)
  const origins = useQuery({
    queryKey: tournamentKeys.videoOrigins(ids, channels),
    queryFn: ({ signal }) => {
      const query = new URLSearchParams([...ids.map((id) => ["ids", id]), ...channels.map((url) => ["channels", url])])
      return communityRequest<YouTubeOrigins>(`/admin/youtube/origins?${query}`, { signal })
    },
    enabled: enabled && settled && ids.length > 0,
    staleTime: KEPT,
    retry: false,
  })
  const data = origins.data ?? null
  return {
    /** The origin of the video of a link; null while unknown. */
    of: (url?: string | null) => videoOrigin(data, url),
    /** The tournament links no channel of its own, so no video can be told apart as official. */
    noChannel: settled && channels.length === 0,
  }
}
