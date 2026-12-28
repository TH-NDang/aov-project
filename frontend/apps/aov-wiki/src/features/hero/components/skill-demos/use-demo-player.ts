import { useCallback, useEffect, useRef, useState, type RefObject } from "react"
import { caseAt, neighbourCase, placeInFilm, type DemoChapter } from "../../model/skill-demo"

export interface DemoPlayer {
  chapter: number
  /** Seconds into the clip, in steps of a tenth; the bar itself moves by `--demo-now` on the frame. */
  time: number
  shown: number
  /** Nothing is downloaded before the reader first presses play. */
  started: boolean
  playing: boolean
  slow: boolean
  loop: boolean
  muted: boolean
  setVideo: (id: string, video: HTMLVideoElement | null) => void
  onEnded: (id: string) => void
  onPlaying: (id: string, playing: boolean) => void
  toggle: () => void
  go: (chapter: number, time: number, play?: boolean) => void
  seekFilm: (seconds: number) => void
  step: (step: 1 | -1) => void
  toggleSlow: () => void
  toggleLoop: () => void
  toggleMuted: () => void
}

/**
 * Plays the clips of a kit as one film. Each clip keeps its own video element and only the one being watched runs, so
 * the next can load ahead and take over without a gap.
 */
export function useDemoPlayer(chapters: readonly DemoChapter[], frame: RefObject<HTMLElement | null>): DemoPlayer {
  const videos = useRef(new Map<string, HTMLVideoElement>())
  const [place, setPlace] = useState({ chapter: 0, time: 0 })
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [slow, setSlow] = useState(false)
  const [loop, setLoop] = useState(false)
  const [muted, setMuted] = useState(true)
  // Where the reader asked to go. The clip may not be on the page yet, so an effect carries it out after the render.
  const [order, setOrder] = useState<{ chapter: number; time: number; play: boolean } | null>(null)
  const at = Math.min(place.chapter, chapters.length - 1)
  const current = chapters[at]

  const drawBar = useCallback(
    (chapter: DemoChapter, time: number) =>
      frame.current?.style.setProperty("--demo-now", (chapter.start + time).toFixed(3)),
    [frame],
  )

  const go = useCallback(
    (chapter: number, time: number, play = true) => {
      const target = chapters[chapter]
      if (!target) return
      setPlace({ chapter, time })
      drawBar(target, time)
      if (play) setStarted(true)
      setOrder({ chapter, time, play })
    },
    [chapters, drawBar],
  )

  useEffect(() => {
    if (!order) return
    const target = chapters[order.chapter]
    const video = target && videos.current.get(target.key)
    for (const other of videos.current.values()) if (other !== video) other.pause()
    if (!video) return
    video.currentTime = order.time
    // A browser may refuse to start a clip; the play button then stays, and pressing it is allowed.
    if (order.play) video.play().catch(() => setPlaying(false))
  }, [chapters, order])

  useEffect(() => {
    const video = current && videos.current.get(current.key)
    if (video) video.playbackRate = slow ? 0.5 : 1
  }, [current, slow, order])

  useEffect(() => {
    const video = current && videos.current.get(current.key)
    if (!playing || !video) return
    let request = 0
    const looped = loop ? current.cases[caseAt(current, video.currentTime)] : undefined
    const tick = () => {
      if (looped && video.currentTime >= looped.until - 0.02) video.currentTime = looped.at
      const time = video.currentTime
      drawBar(current, time)
      const tenth = Math.floor(time * 10 + 0.01) / 10
      setPlace((before) => (before.time === tenth ? before : { ...before, time: tenth }))
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [current, playing, loop, order, drawBar])

  const shown = current ? caseAt(current, place.time) : 0
  return {
    chapter: at,
    time: place.time,
    shown,
    started,
    playing,
    slow,
    loop,
    muted,
    setVideo: useCallback((id, video) => {
      if (video) videos.current.set(id, video)
      else videos.current.delete(id)
    }, []),
    onEnded: (id) => {
      if (id !== current?.key) return
      if (loop) go(at, current.cases.at(-1)?.at ?? 0)
      else if (at + 1 < chapters.length) go(at + 1, 0)
      else {
        // Back to the still of the first ability, as before the first press.
        go(0, 0, false)
        setStarted(false)
      }
    },
    onPlaying: (id, now) => {
      if (id === current?.key) setPlaying(now)
    },
    toggle: () => {
      const video = current && videos.current.get(current.key)
      if (video && playing) video.pause()
      else go(at, video ? video.currentTime : place.time)
    },
    go,
    seekFilm: (seconds) => {
      const to = placeInFilm(chapters, seconds)
      go(to.chapter, to.time, playing || !started)
    },
    step: (step) => {
      const to = neighbourCase(chapters, at, shown, step)
      if (to) go(to.chapter, to.time)
    },
    toggleSlow: () => setSlow(!slow),
    toggleLoop: () => setLoop(!loop),
    toggleMuted: () => setMuted(!muted),
  }
}
