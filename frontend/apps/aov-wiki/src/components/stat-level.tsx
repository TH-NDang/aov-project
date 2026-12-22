import type { CSSProperties } from "react"
import { useWikiText } from "../context/wiki-context"
import { MAX_HERO_LEVEL } from "../lib/hero-stat-analysis"
import "./stat-level.css"

/** Levels whose number is written under the slider on a phone; on a wide screen every level has its number. */
const MAJOR_LEVELS = new Set([1, 5, 10, 15])

/** The hero level the stats are read at, as "Level 7", for the head beside the slider that sets it. */
export function StatLevelValue({ level, sliderId }: { level: number; sliderId: string }) {
  const text = useWikiText()
  return (
    <output className="wiki-stat-level-value" htmlFor={sliderId}>
      {text("Cấp", "Level")} <strong>{level}</strong>
    </output>
  )
}

/**
 * The hero level the stats are read at, drawn like the cooldown slider of the skills: a track filled up to the thumb
 * and, under it, a notch for every level from 1 to 15 that is also a shortcut to it. Only shown when some stat rises
 * with the level.
 */
export function StatLevel({ id, level, onChange }: { id: string; level: number; onChange: (level: number) => void }) {
  const text = useWikiText()
  const levels = Array.from({ length: MAX_HERO_LEVEL }, (_, index) => index + 1)
  const at = (value: number) => (value - 1) / (MAX_HERO_LEVEL - 1)
  return (
    <div className="wiki-stat-level" style={{ "--wiki-stat-level-at": at(level) } as CSSProperties}>
      <input
        id={id}
        type="range"
        min={1}
        max={MAX_HERO_LEVEL}
        step={1}
        value={level}
        aria-label={text("Cấp của tướng", "Hero level")}
        aria-valuetext={text(`Cấp ${level}`, `Level ${level}`)}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {/* The notches are shortcuts for a pointer; the slider itself is what a keyboard moves. */}
      <div className="wiki-stat-level-stops" aria-hidden="true">
        {levels.map((stop) => (
          <button
            key={stop}
            type="button"
            tabIndex={-1}
            data-major={MAJOR_LEVELS.has(stop) || undefined}
            data-on={stop === level || undefined}
            data-passed={stop < level || undefined}
            style={{ "--wiki-stat-level-stop": at(stop) } as CSSProperties}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => onChange(stop)}
          >
            <span>{stop}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
