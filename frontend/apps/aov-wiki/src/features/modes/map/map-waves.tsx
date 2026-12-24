import { Fragment, type CSSProperties } from "react"
import { LaneMark } from "@aov/ui/components/battle-map-glyph"
import type { MapContent, Side } from "@aov/ui/lib/battle-map"
import { frontOf, lanesLost, strongest, waveOf, type LaneTower, type Rank, type WaveLane } from "@aov/ui/lib/map-waves"
import { useWikiText } from "../../../context/wiki-context"
import { WikiTip } from "../../../components/wiki-tip"
import type { ModeImage } from "../auto-chess-model"
import { ObjectIcon } from "./map-board"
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
 * The soldiers of the shown time under the board: ready situations, who walks in a wave and what comes of the towers that
 * have fallen. Wide screens keep it to one row, since a tower is broken from its card on the board; phones can open every
 * lane as a line with towers large enough for a fingertip.
 */
export function MapWaves({ lines, ...props }: WavesProps & { lines: boolean }) {
  const text = useWikiText()
  const { lanes, fallen, open } = props.battle
  /** Whether these towers and no others have fallen. */
  const holds = (count: number) => {
    const lost = lanesLost(lanes, "RED", count)
    return lost.size === fallen.size && [...lost].every((ref) => fallen.has(ref))
  }
  return (
    <section className="wiki-map-waves" aria-label={text("Lính", "Minions")}>
      <div className="wiki-map-waves-lost" role="group" aria-labelledby="wiki-map-waves-lost">
        <span id="wiki-map-waves-lost">{text("Đường đỏ mất hết trụ", "Lanes red has lost")}</span>
        <div>
          {LOST.slice(0, lanes.length + 1).map((count) => (
            <button type="button" key={count} aria-pressed={holds(count)} onClick={() => open(count)}>
              {count}
            </button>
          ))}
        </div>
      </div>
      {!lines && <CommonWave {...props} />}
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

/** Every lane with its towers and what each side sends down it. */
function LaneLines({ battle: { lanes, fallen, press }, seconds, ...rest }: WavesProps) {
  return (
    <ol>
      {lanes.map((lane) => (
        <li key={lane.lane.code}>
          <LaneLine lane={lane} fallen={fallen} onPress={press} />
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

const NONE: ReadonlySet<string> = new Set()

/** The wave each side sends whatever has fallen, once for the side lanes and once for the middle where that differs. */
function CommonWave({ battle: { lanes }, seconds, ...rest }: WavesProps) {
  const text = useWikiText()
  const waves = [lanes.find(({ middle }) => !middle), lanes.find(({ middle }) => middle)].flatMap((lane) =>
    lane ? [{ lane, ranks: waveOf(lanes, lane, "BLUE", seconds, NONE) }] : [],
  )
  const alike = new Set(waves.map(({ ranks }) => JSON.stringify(ranks))).size < 2
  return (
    <dl>
      {(alike ? waves.slice(0, 1) : waves).map(({ lane, ranks }) => (
        <div key={lane.lane.code}>
          <dt>
            {alike
              ? text("Mỗi đợt", "Each wave")
              : lane.middle
                ? text("Đường giữa", "Middle lane")
                : text("Đường bên", "Side lanes")}
          </dt>
          <dd className="wiki-map-waves-ranks">
            <Ranks ranks={ranks} {...rest} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** A lane from the blue base to the red one, a button for each tower and a mark where the soldiers meet. */
function LaneLine({
  lane,
  fallen,
  onPress,
}: {
  lane: WaveLane
  fallen: ReadonlySet<string>
  onPress: (ref: string) => void
}) {
  const text = useWikiText()
  const { at, ahead } = frontOf(lane, fallen)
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
