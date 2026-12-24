import { Fragment, type CSSProperties } from "react"
import { LaneMark } from "@aov/ui/components/battle-map-glyph"
import type { MapContent, Side } from "@aov/ui/lib/battle-map"
import {
  frontOf,
  lanesLost,
  strongest,
  waveOf,
  type Clearers,
  type LaneTower,
  type Rank,
  type WaveLane,
} from "@aov/ui/lib/map-waves"
import { useWikiText } from "../../../context/wiki-context"
import { WikiTip } from "../../../components/wiki-tip"
import type { ModeImage } from "../auto-chess-model"
import { ObjectIcon } from "./map-marker"
import { MapChoice } from "./map-choice"
import type { Battle } from "./use-battle"
import "./map-waves.css"

/** How many lanes the red side may have lost, for the row of ready situations. */
const LOST = [0, 1, 2, 3]

interface WavesProps {
  content: MapContent
  images: Record<string, ModeImage>
  battle: Battle
  seconds: number
  /** Opens what the map says of a kind of soldier. */
  onPick: (code: string) => void
}

/**
 * What the reader can make of the lanes, under the board: how many red has lost, which side clears the waves, and what
 * comes of both. Wide screens keep it to one row, since a tower is broken from its card on the board; phones can open
 * every lane as a line with towers large enough for a fingertip.
 */
export function MapWaves({ lines, ...props }: WavesProps & { lines: boolean }) {
  const text = useWikiText()
  const { lanes, fallen, clearers, open, clear } = props.battle
  const codes = lanes.map(({ lane }) => lane.code)
  /** The choice every lane shares, or undefined when they differ. */
  const [clearer = null, ...others] = new Set(codes.map((code) => clearers.get(code) ?? null))
  /** Whether these towers and no others have fallen. */
  const holds = (count: number) => {
    const lost = lanesLost(lanes, "RED", count)
    return lost.size === fallen.size && [...lost].every((ref) => fallen.has(ref))
  }
  return (
    <section className="wiki-map-waves" aria-label={text("Lính", "Minions")}>
      <MapChoice
        name={text("Đỏ mất đường", "Lanes red lost")}
        options={LOST.slice(0, lanes.length + 1).map((count) => ({ value: count, label: String(count) }))}
        value={LOST.find(holds)}
        onChange={open}
      />
      <ClearerSwitch value={others.length ? undefined : clearer} onChange={(side) => clear(codes, side)} />
      <p>
        <Outcome {...props} />
      </p>
      {lines && (
        <details>
          <summary>
            {text("Phá từng trụ", "Tower by tower")}
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <LaneLines {...props} />
        </details>
      )}
    </section>
  )
}

/** Which side's heroes clear the enemy's soldiers; `value` is undefined where the lanes differ. */
export function ClearerSwitch({
  value,
  onChange,
}: {
  value: Side | null | undefined
  onChange: (side: Side | null) => void
}) {
  const text = useWikiText()
  return (
    <MapChoice<Side | null>
      name={text("Dọn lính", "Clears waves")}
      options={[
        { value: null, label: text("Không ai", "Nobody") },
        { value: "BLUE", label: text("Xanh", "Blue") },
        { value: "RED", label: text("Đỏ", "Red") },
      ]}
      value={value}
      onChange={onChange}
    />
  )
}

/** Every lane with its towers and what each side sends down it. */
function LaneLines({ battle: { lanes, fallen, clearers, press }, seconds, ...rest }: WavesProps) {
  return (
    <ol>
      {lanes.map((lane) => (
        <li key={lane.lane.code}>
          <LaneLine lane={lane} fallen={fallen} clearers={clearers} onPress={press} />
          <div className="wiki-map-waves-ranks">
            {(["BLUE", "RED"] as const).map((side) => (
              <Ranks key={side} side={side} ranks={waveOf(lanes, lane, side, seconds, fallen)} {...rest} />
            ))}
          </div>
        </li>
      ))}
    </ol>
  )
}

/** A lane from the blue base to the red one, a button for each tower and a mark where the soldiers meet. */
function LaneLine({
  lane,
  fallen,
  clearers,
  onPress,
}: {
  lane: WaveLane
  fallen: ReadonlySet<string>
  clearers: Clearers
  onPress: (ref: string) => void
}) {
  const text = useWikiText()
  const { at, ahead } = frontOf(lane, fallen, clearers)
  const share = (along: number) => ({ "--along": along / lane.length }) as CSSProperties
  const tower = ({ ref, object, side, at: stands }: LaneTower) => {
    const broken = fallen.has(ref)
    const whose = side === "BLUE" ? text("Phe xanh", "Blue side") : text("Phe đỏ", "Red side")
    return (
      <WikiTip
        key={ref}
        title={object.name}
        line={broken ? text("Bấm để dựng lại", "Press to raise it") : text("Bấm để phá", "Press to break it")}
      >
        <button
          type="button"
          data-side={side}
          aria-pressed={broken}
          aria-label={text(
            `Phá ${object.name}, ${whose}, ${lane.lane.name}`,
            `Break ${object.name}, ${whose}, ${lane.lane.name}`,
          )}
          style={share(stands)}
          onClick={() => onPress(ref)}
        />
      </WikiTip>
    )
  }
  return (
    <div className="wiki-map-waves-lane">
      <WikiTip title={lane.lane.name}>
        <span className="wiki-map-waves-mark">
          <LaneMark lane={lane.lane} size={18} />
        </span>
      </WikiTip>
      <div className="wiki-map-waves-line">
        {[...lane.towers.BLUE].reverse().map(tower)}
        {lane.towers.RED.map(tower)}
        <i data-ahead={ahead ?? undefined} style={share(at)} />
      </div>
    </div>
  )
}

/** The kinds of soldiers a side sends in one wave, with how many of each. */
function Ranks({
  side,
  ranks,
  content,
  images,
  onPick,
}: {
  side?: Side
  ranks: Rank[]
  content: MapContent
  images: Record<string, ModeImage>
  onPick: (code: string) => void
}) {
  return (
    <div data-side={side}>
      {ranks.map(({ code, count }) => {
        const object = content.objects.find((candidate) => candidate.code === code)
        if (!object) return <Fragment key={code} />
        return (
          <WikiTip key={code} title={object.name}>
            <button type="button" aria-label={`${object.name}: ${count}`} onClick={() => onPick(code)}>
              <ObjectIcon object={object} images={images} size={22} />
              {count}
            </button>
          </WikiTip>
        )
      })}
    </div>
  )
}

/** What the fallen towers bring: how many of the strongest soldiers each side gets. */
function Outcome({ battle: { lanes, fallen }, seconds }: Pick<WavesProps, "battle" | "seconds">) {
  const text = useWikiText()
  const won = (["BLUE", "RED"] as const)
    .map((side) => ({ side, ...strongest(lanes, side, seconds, fallen) }))
    .filter(({ common, enhanced }) => common + enhanced > 0)
  if (!won.length) return text("Chưa có lính siêu cấp", "No super minions yet")
  return won.map(({ side, common, enhanced }) => (
    <span key={side}>
      <strong>{side === "BLUE" ? text("Đợt xanh có", "A blue wave has") : text("Đợt đỏ có", "A red wave has")}</strong>{" "}
      {[
        common && text(`${common} siêu cấp`, `${common} super`),
        enhanced && text(`${enhanced} cường hóa`, `${enhanced} enhanced`),
      ]
        .filter(Boolean)
        .join(", ")}
    </span>
  ))
}
