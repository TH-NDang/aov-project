import { useCallback, useEffect, useRef, useState } from "react"
import { crossed, type TempoMoment } from "@aov/ui/lib/battle-map"

/** Each is about twice the one before it, so no step makes the match rush off. */
export const CLOCK_SPEEDS = [1, 2, 5, 10, 20] as const
export type ClockSpeed = (typeof CLOCK_SPEEDS)[number]

/**
 * A match clock for the timeline. At x1 it keeps real time, so a reader can start it with their own match; it reads the
 * time that passed rather than counting ticks, so a tab in the background stays on time. `onCross` hears each mark the
 * running clock passes, never one the reader jumps to.
 */
export function useMatchClock(tempo: readonly TempoMoment[], end: number, onCross: (moment: TempoMoment) => void) {
  const [seconds, setSeconds] = useState(0)
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState<ClockSpeed>(5)
  const at = useRef(0)
  /** When `at` was read, while the clock runs. */
  const read = useRef(0)
  const listener = useRef(onCross)

  useEffect(() => {
    listener.current = onCross
  })

  useEffect(() => {
    if (!running) return
    read.current = performance.now()
    const tick = () => {
      const now = performance.now()
      const next = Math.min(end, at.current + ((now - read.current) / 1000) * speed)
      read.current = now
      const passed = crossed(tempo, at.current, next)
      at.current = next
      // Whole seconds are all the page shows, so at x1 it draws once a second and not at every tick.
      setSeconds(Math.floor(next))
      const last = passed.at(-1)
      if (last) listener.current(last)
      if (next >= end) setRunning(false)
    }
    const timer = window.setInterval(tick, 250)
    return () => {
      window.clearInterval(timer)
      // It rests where it was last seen, not at the tick before.
      tick()
    }
  }, [running, speed, end, tempo])

  const seek = (value: number) => {
    // Its own second takes it nowhere, or a clock that runs on would jump back by a part of one.
    if (value !== Math.floor(at.current)) at.current = Math.max(0, Math.min(end, value))
    read.current = performance.now()
    setSeconds(Math.floor(at.current))
  }
  /** The time to a part of a second, for what moves between two ticks. */
  const now = useCallback(
    () => (running ? Math.min(end, at.current + ((performance.now() - read.current) / 1000) * speed) : at.current),
    [running, speed, end],
  )

  return {
    seconds,
    running,
    speed,
    setSpeed,
    seek,
    now,
    toggle: () => {
      if (!running && at.current >= end) seek(0)
      setRunning((value) => !value)
    },
  }
}

export type MatchClock = ReturnType<typeof useMatchClock>
