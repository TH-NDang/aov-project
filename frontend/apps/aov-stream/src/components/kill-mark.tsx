import type { CSSProperties } from "react"
import "./objective-mark.css"

/** One broad blade, its point at the top right and its hilt at the bottom left, and its guard across the hilt. */
const SWORD =
  "M22 2.4 21 9 11.4 17.6 8 14.2 16 4.6ZM4.4 13.4 6 11.8 12.9 18.7 11.3 20.3ZM6.6 16.6 8.3 18.3 4.5 22 2.4 19.9Z"

/**
 * The sign of the kills of a game: two blades crossed, as the game counts them at the top of its own screen today. Drawn
 * here, light on the dark disc that the objectives of a game stand on, so that it reads as one of them.
 */
export function KillMark({ size }: { size: number }) {
  return (
    <span
      className="hub-objective hub-objective-kill"
      style={{ "--size": `${size + 4}px` } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width={size - 1} height={size - 1}>
        <path d={SWORD} transform="matrix(-1 0 0 1 24 0)" />
        <path d={SWORD} />
      </svg>
    </span>
  )
}
