import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { takeUrl } from "@/api/dubbing-api"
import { pace, slot } from "@/model/fit"
import { dubOf, takeOf, type Lang, type Project } from "@/model/project"
import { Player, type Voice } from "./player"

export function voicesOf(project: Project, lang: Lang): Voice[] {
  return project.lines.flatMap((line, index) => {
    const take = takeOf(dubOf(project, lang, line.id))
    if (!take) return []
    const room = slot(project.lines, index, project.duration)
    const quick = pace(take.duration, room)
    const lasts = Math.min(take.duration / quick, room)
    return [{ line: line.id, start: line.start, lasts, url: takeUrl(project.id, take.id, quick) }]
  })
}

/** The player of the page, following the script as it changes. */
export function usePlayer(project: Project, lang: Lang) {
  const [player] = useState(() => new Player())
  const video = useRef<HTMLVideoElement>(null)
  const bed = useRef<HTMLAudioElement>(null)
  const voices = useMemo(() => voicesOf(project, lang), [project, lang])

  useEffect(() => player.attach(video.current!, bed.current!), [player])
  useEffect(() => player.setScript(voices, project.bed), [player, voices, project.bed])

  return { player, video, bed }
}

export const usePlaying = (player: Player) => useSyncExternalStore(player.subscribe, () => player.playing)
export const useMode = (player: Player) => useSyncExternalStore(player.subscribe, () => player.mode)

/** Calls back with the moment of the picture on every frame, without drawing the page anew. */
export function useFrame(player: Player, show: (time: number) => void) {
  const latest = useRef(show)
  useEffect(() => {
    latest.current = show
  })
  useEffect(() => {
    let frame = 0
    let last = -1
    const look = () => {
      const { time } = player
      if (time !== last) latest.current((last = time))
      frame = requestAnimationFrame(look)
    }
    look()
    return () => cancelAnimationFrame(frame)
  }, [player])
}
