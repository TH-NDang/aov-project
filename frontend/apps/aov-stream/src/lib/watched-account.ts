import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import type { FeedVideo } from "@aov/community-contracts"
import { communityApi } from "./community-api"
import { communityKeys } from "./community-keys"
import { seenPages } from "./seen-pages"
import { useCommunitySession } from "./stream-auth"
import { watchedVideos } from "./watched-videos"

/** Milliseconds between two notes of one video to the service while it plays on. */
const TELL = 30_000

const told = new Map<string, number>()
let signedIn = false

/**
 * Notes how far a video was watched, and tells the service for a reader with an account: at once when it starts to
 * count and when it is stopped, ended or `left`, else twice a minute. A note that does not arrive is not sent again;
 * the browser has it, and the next one carries more.
 */
export function noteWatched(
  video: Pick<FeedVideo, "id" | "broadcast">,
  at: { second: number | null; played: number; now: number; ended?: boolean; left?: boolean },
) {
  const watched = watchedVideos.keep(video, at)
  if (!watched || !signedIn) return
  if (!at.ended && !at.left && at.now - (told.get(video.id) ?? 0) < TELL) return
  told.set(video.id, at.now)
  communityApi
    .keepWatched(video.id, { second: watched.second, live: watched.leftAt !== undefined, done: !!watched.done })
    .catch(() => {})
}

/** Keeps the watched videos and the pages seen those of whoever reads: once for the whole app. */
export function useWatchedAccount() {
  const { status, revision } = useCommunitySession()
  const places = useQuery({
    queryKey: communityKeys.watchedPlaces(revision),
    queryFn: communityApi.watchedPlaces,
    enabled: status === "authenticated",
    staleTime: 5 * 60_000,
  }).data
  useEffect(() => {
    if (status === "loading") return
    signedIn = status === "authenticated"
    // The pages an account looked at leave the browser with it too.
    if (watchedVideos.turnTo(signedIn ? "account" : "guest")) seenPages.forget()
    told.clear()
  }, [status, revision])
  useEffect(() => {
    if (places) watchedVideos.take(places.items)
  }, [places])
}
