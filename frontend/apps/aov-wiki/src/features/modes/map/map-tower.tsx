import type { CSSProperties } from "react"
import { lifeRead } from "@aov/ui/lib/map-strength"
import type { LaneTower } from "@aov/ui/lib/map-waves"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { useLife, type Lives } from "./tower-lives"
import "./map-tower.css"

/** In the card of a tower or a base: the life it has now, and for a tower the way to break it or to raise it again. */
export function MapTower({
  tower,
  lives,
  fallen,
  onPress,
}: {
  tower: LaneTower
  lives: Lives
  fallen: boolean
  /** Breaks it or raises it; a base only falls to the soldiers. */
  onPress?: () => void
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const standing = useLife(lives, tower.ref)
  const life = fallen ? 0 : standing
  const whole = lifeRead(tower)
  const number = (value: number) => value.toLocaleString(locale)
  const words = fallen
    ? text("Đã vỡ", "Broken")
    : whole
      ? `${number(Math.ceil(life * whole))} / ${number(whole)}`
      : `${Math.ceil(life * 100)}%`
  return (
    <div className="wiki-map-tower" data-side={tower.side}>
      <div className="wiki-map-tower-life">
        <span>{text("Máu", "Life")}</span>
        <strong>{words}</strong>
        <i
          role="meter"
          aria-label={text("Máu", "Life")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.ceil(life * 100)}
          style={{ "--life": life } as CSSProperties}
        />
      </div>
      {onPress && (
        <button type="button" onClick={onPress}>
          {fallen ? <TowerMark /> : <BrokenTowerMark />}
          {fallen ? text("Dựng lại", "Raise again") : text("Phá trụ", "Break it")}
        </button>
      )}
    </div>
  )
}

const MARK = {
  viewBox: "0 0 24 24",
  width: 22,
  height: 22,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const

function TowerMark() {
  return (
    <svg {...MARK}>
      <path d="M7 21h10M9 21l1-11h4l1 11M7.5 10h9V5.5l-2 1.2L12 4.5 9.5 6.7l-2-1.2Z" />
    </svg>
  )
}

/** The same tower with its head knocked over and a crack through what is left. */
function BrokenTowerMark() {
  return (
    <svg {...MARK}>
      <path d="M5 21h13M8 21l.8-8.5 2 1.4 1.6-2.4 1.9 1.7.9 7.8" />
      <path d="m12.4 11.5-.9 3.6 1.6 1.7-.8 2.4" />
      <path d="m11.2 7.6 6.9 3.9 2-3.6-2.2-.2-1-2.2-2.3.5-1.6-1.6Z" />
      <path d="M5.2 9.2 3.8 7.8M7.4 6.4 6.9 4.5M4.6 12.6l-1.8.3" />
    </svg>
  )
}
