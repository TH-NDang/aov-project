import type { MapContent, Side } from "@aov/ui/lib/battle-map"
import { SIDES } from "@aov/ui/lib/map-sight"
import { GRAND, strongest, SUPER, type WaveLane } from "@aov/ui/lib/map-waves"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import type { Met } from "./map-board"
import { ObjectIcon } from "./map-marker"
import { laneShort } from "./map-parts"
import { MapSaid } from "./map-said"
import type { Battle, PlayedBattle } from "./use-battle"
import "./map-soldiers.css"

type Named = readonly [string, string]
/** What is said of killing the soldiers of a side: its name, and what comes of it. */
const KILLED: Record<Side, { now: Named; then: Named }> = {
  BLUE: {
    now: ["Hạ lính xanh", "Kill the blue minions"],
    then: [
      "Hạ cả nhóm lính xanh đi cùng, lính đỏ sẽ tiến lên.",
      "Kills the blue minions around it, so the red ones walk on.",
    ],
  },
  RED: {
    now: ["Hạ lính đỏ", "Kill the red minions"],
    then: [
      "Hạ cả nhóm lính đỏ đi cùng, lính xanh sẽ tiến lên.",
      "Kills the red minions around it, so the blue ones walk on.",
    ],
  },
}

interface Pressed {
  /** The soldier whose card is open. */
  soldier: NonNullable<Met["soldier"]>
  lane: WaveLane
  battle: PlayedBattle
}

/** Whose soldier it is and which lane it walks, under its name. */
export function SoldierLine({ soldier: { side }, lane: { lane } }: Pick<Pressed, "soldier" | "lane">) {
  const text = useWikiText()
  const way = lane.name.charAt(0).toLowerCase() + lane.name.slice(1)
  return (
    <span className="wiki-map-soldier" data-side={side}>
      {side === "BLUE"
        ? text(`Lính xanh, ${way}`, `Blue minion, ${lane.name}`)
        : text(`Lính đỏ, ${way}`, `Red minion, ${lane.name}`)}
    </span>
  )
}

/** Beside the name of a soldier: kills it with all who walk close to it, then the group that comes next. */
export function KillButton({ soldier, battle }: Pressed) {
  const text = useWikiText()
  return (
    <button
      type="button"
      className="wiki-map-kill"
      data-side={soldier.side}
      aria-label={text(...KILLED[soldier.side].now)}
      onClick={() => battle.kill(soldier)}
    >
      <SwordMark />
      {text("Hạ", "Kill")}
    </button>
  )
}

/** What the sword does, for a reader who has not tried it. */
export function KillNote({ side }: { side: Side }) {
  const text = useWikiText()
  return <p className="wiki-map-kill-note">{text(...KILLED[side].then)}</p>
}

/** A sword in the middle of its blow. */
export function SwordMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16.5 3.5 20 3l-.5 3.5-9.7 9.7-3-3ZM5.2 11.6l6.2 6.2M7.8 15.2l-4 4" />
      <path d="M21 10.5a11 11 0 0 1-8 9.5M17.800 13a8 8 0 0 1-3.3 3.9" />
    </svg>
  )
}

/** Under the line of the match while the lanes are not as a match begins: what has been made of them, and the way back. */
export function BattleSaid({
  content,
  images,
  battle: { lanes, fallen, kills, reset },
  seconds,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  battle: Battle
  seconds: number
}) {
  const text = useWikiText()
  const deaths = SIDES.map((side) => {
    const where = lanes
      .filter(({ lane }) => kills.some((kill) => kill.lane === lane.code && kill.side === side))
      .map(({ lane }) => laneShort(lane.name))
      .join(", ")
    if (!where) return null
    return side === "BLUE"
      ? text(`Đã hạ lính xanh: ${where}.`, `Blue minions killed: ${where}.`)
      : text(`Đã hạ lính đỏ: ${where}.`, `Red minions killed: ${where}.`)
  })
  const down = fallen.size > 0 && text(`Đã phá ${fallen.size} trụ.`, `Towers broken: ${fallen.size}.`)
  const strong = SIDES.flatMap((side) => {
    const counts = strongest(lanes, side, seconds, fallen)
    return (
      [
        [SUPER, "common"],
        [GRAND, "enhanced"],
      ] as const
    ).flatMap(([code, of]) => {
      const object = content.objects.find((each) => each.code === code)
      return object && counts[of] ? [{ side, object, count: counts[of] }] : []
    })
  })
  return (
    <MapSaid action={{ name: text("Làm lại", "Reset"), onPress: reset }}>
      {[down, ...deaths].filter(Boolean).join(" ")}
      {strong.length > 0 && (
        <span className="wiki-map-strong">
          {text("Mỗi đợt thêm", "More in each wave")}
          {strong.map(({ side, object, count }) => (
            <WikiTip key={side + object.code} title={object.name}>
              <b data-side={side}>
                <ObjectIcon object={object} images={images} size={18} />
                {count}
              </b>
            </WikiTip>
          ))}
        </span>
      )}
    </MapSaid>
  )
}
