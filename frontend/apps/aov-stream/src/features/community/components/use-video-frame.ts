import { useEffect, useRef, useState, type RefObject } from "react"
import { openYouTube, type YouTubeFailure, type YouTubePlayer, type YouTubeState } from "@aov/ui/lib/youtube-player"
import { useStreamLocale } from "../../../components/stream-locale"

/**
 * YouTube's player inside `host`, one frame for as long as the caller stands: another video loads into the same frame,
 * so it plays on by itself where a browser would refuse a new one. `player` is handed the way to steer it.
 */
export function useVideoFrame(
  host: RefObject<HTMLElement | null>,
  video: { id: string; title: string },
  player: RefObject<YouTubePlayer | null>,
  onEnded: () => void,
) {
  const { languageTag } = useStreamLocale()
  const shown = useRef({ id: video.id, title: video.title })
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
      second: 0,
      title: shown.current.title,
      language: languageTag,
      onState: (next) => {
        setState(next)
        if (next === "ENDED") ended.current()
      },
      onFailure: setFailure,
      onAutoplayBlocked: () => setState("PAUSED"),
    })
    player.current = opened
    return () => {
      opened.destroy()
      player.current = null
    }
  }, [host, languageTag, player])
  useEffect(() => {
    if (shown.current.id === video.id) return
    shown.current = { id: video.id, title: video.title }
    setFailure(null)
    player.current?.load(video.id, 0)
    host.current?.querySelector("iframe")?.setAttribute("aria-label", video.title)
  }, [host, video.id, video.title, player])
  return { state, failure }
}
