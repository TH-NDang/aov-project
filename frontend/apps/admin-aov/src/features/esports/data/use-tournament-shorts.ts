import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile, YouTubeChannel, YouTubeVideo, YouTubeVideoPage } from "@aov/community-contracts"
import { communityRequest } from "@/app/auth/session"
import { competitionApi, competitionKeys } from "@/features/competition/competition-api"
import { tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { readFarEnough } from "../model/channel-shorts"
import { youtubeVideoId } from "../model/vod"
import { useActorKey } from "./use-esports-data"

/** Pages of older uploads read at most, 24 each: a busy channel posts a few hundred a month. */
const MAX_PAGES = 40

export type TournamentChannel = { pageId: string; name: string; url: string; videos: YouTubeVideo[] }

const isChannelLink = (url: string) => /^https:\/\/(www\.|m\.)?youtube\.com\//i.test(url) && !youtubeVideoId(url)

/**
 * The YouTube channel of the tournament's organizer, read back from its newest upload past the day of the match, for the
 * Shorts of its fights. Null when the tournament names no organizer page or that page links no channel.
 */
async function readChannel(pageId: string, day: number | null): Promise<TournamentChannel | null> {
  const page = await communityRequest<CommunityProfile>(`/pages/${encodeURIComponent(pageId)}`)
  const url = page.content?.links.find((link) => isChannelLink(link.url))?.url
  if (!url) return null
  const base = `/pages/${encodeURIComponent(pageId)}/youtube-channel`
  const channel = await communityRequest<YouTubeChannel>(`${base}?${new URLSearchParams({ url })}`)
  const videos = [...channel.videos]
  if (channel.more && !readFarEnough(videos, day)) {
    let token: string | null = null
    for (let round = 0; round < MAX_PAGES; round++) {
      const query = new URLSearchParams(token ? { url, pageToken: token } : { url })
      const older: YouTubeVideoPage = await communityRequest<YouTubeVideoPage>(`${base}/videos?${query}`)
      videos.push(...older.videos)
      token = older.nextPageToken
      if (!token || readFarEnough(older.videos, day)) break
    }
  }
  return { pageId, name: page.content?.name ?? channel.title, url: channel.url, videos }
}

/** The organizer's channel of a tournament with its uploads around the match day; read only once it is asked for. */
export function useTournamentChannel(tournamentId: string, day: number | null, enabled: boolean) {
  const actorKey = useActorKey()
  const plan = useQuery({
    queryKey: competitionKeys.plan(actorKey, tournamentId),
    queryFn: () => competitionApi.read(tournamentId),
    enabled,
  })
  const pageId = plan.data?.content.plan.organizerPageId ?? null
  const channel = useQuery({
    queryKey: tournamentKeys.organizerChannel(pageId ?? "", day),
    queryFn: () => readChannel(pageId!, day),
    enabled: enabled && !!pageId,
    staleTime: 30 * 60_000,
  })
  return {
    pending: enabled && (plan.isPending || (!!pageId && channel.isPending)),
    /** The tournament names no organizer page. */
    noOrganizer: plan.isSuccess && !pageId,
    channel: channel.data ?? null,
    error: plan.error ?? channel.error,
    retry: () => void (plan.error ? plan.refetch() : channel.refetch()),
  }
}
