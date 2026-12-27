import { useEffect, useRef, useState, type RefObject } from "react"
import type { FeedVideo } from "@aov/community-contracts"
import { openYouTube, type YouTubeFailure, type YouTubePlayer, type YouTubeState } from "@aov/ui/lib/youtube-player"
import { useStreamLocale } from "../../../components/stream-locale"
import { noteWatched } from "../../../lib/watched-account"
import { progressOf, watchedVideos } from "../../../lib/watched-videos"

type Framed = Pick<FeedVideo, "id" | "title" | "broadcast" | "durationSeconds" | "publishedAt">

/** Seconds of play between two notes of how far the video has come. */
const NOTE = 5

const goesOnFrom = (video: Framed) => progressOf(watchedVideos.all(), video)?.second ?? 0

/**
 * YouTube's player inside `host`, one frame for as long as the caller stands: another video loads into the same frame,
 * so it plays on by itself where a browser would refuse a new one. A video goes on from where the reader left it.
 * `player` is handed the way to steer it.
 */
export function useVideoFrame(
  host: RefObject<HTMLElement | null>,
  { id, title, broadcast, durationSeconds, publishedAt }: Framed,
  player: RefObject<YouTubePlayer | null>,
  onEnded: () => void,
) {
  const { languageTag } = useStreamLocale()
  const shown = useRef<Framed>({ id, title, broadcast, durationSeconds, publishedAt })
  const played = useRef(0)
  const ended = useRef(onEnded)
  const [state, setState] = useState<YouTubeState>("OPENING")
  const [failure, setFailure] = useState<YouTubeFailure | null>(null)
  useEffect(() => {
    ended.current = onEnded
  })
  useEffect(() => {
    if (!host.current) return
    const opened = openYouTube(host.current, {
      videoId: shown.current.id,
      second: goesOnFrom(shown.current),
      title: shown.current.title,
      language: languageTag,
      onState: (next) => {
        setState(next)
        if (next === "PAUSED" || next === "ENDED")
          note(opened, shown.current, played.current, { left: true, ended: next === "ENDED" })
        if (next === "ENDED") ended.current()
      },
      onFailure: setFailure,
      onAutoplayBlocked: () => setState("PAUSED"),
    })
    player.current = opened
    // A page that is closed is hidden first, and nothing else tells of it.
    const hidden = () => {
      if (document.visibilityState === "hidden") note(opened, shown.current, played.current, { left: true })
    }
    document.addEventListener("visibilitychange", hidden)
    return () => {
      document.removeEventListener("visibilitychange", hidden)
      note(opened, shown.current, played.current, { left: true })
      opened.destroy()
      player.current = null
    }
  }, [host, languageTag, player])
  useEffect(() => {
    const before = shown.current
    shown.current = { id, title, broadcast, durationSeconds, publishedAt }
    if (before.id === id) return
    if (player.current) note(player.current, before, played.current, { left: true })
    played.current = 0
    setFailure(null)
    player.current?.load(id, goesOnFrom(shown.current))
    host.current?.querySelector("iframe")?.setAttribute("aria-label", title)
  }, [host, id, title, broadcast, durationSeconds, publishedAt, player])
  useEffect(() => {
    if (state !== "PLAYING") return
    const timer = window.setInterval(() => {
      played.current += NOTE
      if (player.current) note(player.current, shown.current, played.current)
    }, NOTE * 1000)
    return () => window.clearInterval(timer)
  }, [id, player, state])
  return { state, failure }
}

function note(player: YouTubePlayer, video: Framed, played: number, how: { left?: boolean; ended?: boolean } = {}) {
  noteWatched(video, { second: player.time(), played, now: Date.now(), ...how })
}
