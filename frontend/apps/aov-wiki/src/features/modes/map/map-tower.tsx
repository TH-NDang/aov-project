import type { CSSProperties } from "react"
import { HERO_BLOW, wholeLife } from "@aov/ui/lib/map-strength"
import type { LaneTower, WaveLane } from "@aov/ui/lib/map-waves"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { useLife, type Lives } from "./tower-lives"
import "./map-tower.css"

/** What comes of breaking a standing tower: which others fall with it, and what the soldiers do then. */
function Breaks({ tower, lanes, down }: { tower: LaneTower; lanes: readonly WaveLane[]; down: ReadonlySet<string> }) {
  const text = useWikiText()
  const row = lanes.map(({ towers }) => towers[tower.side]).find((each) => each.some(({ ref }) => ref === tower.ref))
  if (!row) return null
  const at = row.findIndex(({ ref }) => ref === tower.ref)
  return (
    <p>
      {row.slice(0, at).some(({ ref }) => !down.has(ref)) &&
        `${text("Trụ phía trước cũng vỡ theo.", "The towers before it fall too.")} `}
      {at === row.length - 1
        ? text("Đường này sẽ có lính siêu cấp.", "This lane then gets super minions.")
        : text("Lính sẽ đi tiếp tới trụ sau.", "Minions then walk on to the next tower.")}
    </p>
  )
}

/** In the card of a tower or a base: the life it has now, and for a tower the way to break it or to raise it again. */
export function MapTower({
  tower,
  lives,
  lanes,
  down,
  fallen,
  onPress,
}: {
  tower: LaneTower
  lives: Lives
  lanes: readonly WaveLane[]
  /** The towers that have fallen. */
  down: ReadonlySet<string>
  fallen: boolean
  /** Breaks it or raises it; a base only falls to the soldiers. */
  onPress?: () => void
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const standing = useLife(lives, tower.ref)
  const life = fallen ? 0 : standing
  const whole = wholeLife(tower)
  const number = (value: number) => value.toLocaleString(locale)
  const words = fallen ? text("Đã vỡ", "Broken") : `${number(Math.ceil(life * whole))} / ${number(whole)}`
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
      {onPress && !fallen && <Breaks tower={tower} lanes={lanes} down={down} />}
      {!fallen && (
        <p>
          {text(
            `Mỗi đòn của tướng gây tối đa ${number(HERO_BLOW)} sát thương.`,
            `One blow of a hero deals ${number(HERO_BLOW)} damage at most.`,
          )}
        </p>
      )}
    </div>
  )
}

const MARK = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const

function TowerMark() {
  return (
    <svg {...MARK} width="22" height="22">
      <path d="M7 21h10M9 21l1-11h4l1 11M7.5 10h9V5.5l-2 1.2L12 4.5 9.5 6.7l-2-1.2Z" />
    </svg>
  )
}

/** The same tower with its head knocked over and a crack through what is left. */
export function BrokenTowerMark({ size = 22 }: { size?: number }) {
  return (
    <svg {...MARK} width={size} height={size}>
      <path d="M5 21h13M8 21l.8-8.5 2 1.4 1.6-2.4 1.9 1.7.9 7.8" />
      <path d="m12.4 11.5-.9 3.6 1.6 1.7-.8 2.4" />
      <path d="m11.2 7.6 6.9 3.9 2-3.6-2.2-.2-1-2.2-2.3.5-1.6-1.6Z" />
      <path d="M5.2 9.2 3.8 7.8M7.4 6.4 6.9 4.5M4.6 12.6l-1.8.3" />
    </svg>
  )
}
