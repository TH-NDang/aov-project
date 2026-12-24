import type { CSSProperties, HTMLAttributes } from "react"
import { heads, type MapContent, type Side } from "@aov/ui/lib/battle-map"
import { frontOf, opened, strongest, type Clearers, type LaneTower, type WaveLane } from "@aov/ui/lib/map-waves"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { MapChoice } from "./map-choice"
import { ObjectIcon } from "./map-marker"
import type { Battle } from "./use-battle"
import "./map-waves.css"

/** The panel's own id, for the button that opens it, and that of its name, for the card around it. */
const WAVES_ID = "wiki-map-waves"
export const WAVES_NAME = "wiki-map-waves-name"

/**
 * The way to what the reader can make of the lanes, at the end of the line of the match; gold once they have. A soldier
 * says it where a mouse opens the panel by resting on it, and on a phone its name stands beside.
 */
export function WavesButton({
  content,
  images,
  changed,
  open,
  short,
  actions,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  /** Whether the lanes are no longer as a match begins. */
  changed: boolean
  open: boolean
  /** Shows the soldier alone. */
  short: boolean
  /** What opens the panel. */
  actions: HTMLAttributes<HTMLButtonElement>
}) {
  const text = useWikiText()
  const name = text("Tình huống lính", "Minion waves")
  const soldier = heads(content).find(({ category }) => category === "MINION")
  return (
    <button
      type="button"
      className="wiki-map-waves-open"
      data-changed={changed || undefined}
      data-short={short || undefined}
      aria-label={name}
      aria-expanded={open}
      aria-controls={open ? WAVES_ID : undefined}
      {...actions}
    >
      {soldier && <ObjectIcon object={soldier} images={images} size={short ? 26 : 20} />}
      {!short && name}
    </button>
  )
}

/**
 * What the reader can make of the lanes: a line for each with its towers to break, where the soldiers then meet, which
 * side clears the waves, and how many of the strongest soldiers come of it.
 */
export function MapWaves({
  battle,
  seconds,
  onClose,
}: {
  battle: Battle
  seconds: number
  /** Without it the panel has no button to close, as in a drawer. */
  onClose?: () => void
}) {
  const text = useWikiText()
  const { lanes, fallen, clearers, changed, press, clear, reset } = battle
  const codes = lanes.map(({ lane }) => lane.code)
  return (
    <section className="wiki-map-waves" id={WAVES_ID} aria-labelledby={WAVES_NAME}>
      <header data-grip>
        <h2 id={WAVES_NAME}>{text("Tình huống lính", "Minion waves")}</h2>
        <button type="button" className="wiki-map-waves-reset" disabled={!changed} onClick={reset}>
          {text("Làm lại", "Reset")}
        </button>
        {onClose && (
          <button type="button" className="wiki-map-waves-close" aria-label={text("Đóng", "Close")} onClick={onClose}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        )}
      </header>
      <div>
        <ol>
          {lanes.map((lane) => (
            <li key={lane.lane.code}>
              <LaneLine lane={lane} fallen={fallen} clearers={clearers} onPress={press} />
            </li>
          ))}
        </ol>
        <ClearerSwitch value={clearers.get(codes[0]!) ?? null} onChange={(side) => clear(codes, side)} />
        <p>
          <Outcome battle={battle} seconds={seconds} />
        </p>
      </div>
    </section>
  )
}

/** Which side's heroes clear the enemy's soldiers, on every lane. */
function ClearerSwitch({ value, onChange }: { value: Side | null; onChange: (side: Side | null) => void }) {
  const text = useWikiText()
  return (
    <MapChoice<Side | null>
      name={text("Ai dọn lính", "Who clears waves")}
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

/**
 * A lane from the blue base to the red one: a button for each tower, a mark where the soldiers meet, and at its end the
 * strong soldier that a side with no enemy tower left there gets in each wave.
 */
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
    <>
      <span>{lane.lane.name}</span>
      <div className="wiki-map-waves-line">
        {[...lane.towers.BLUE].reverse().map(tower)}
        {lane.towers.RED.map(tower)}
        <i data-ahead={ahead ?? undefined} style={share(at)} />
      </div>
      <em>
        {opened(lane, "RED", fallen) && <strong data-side="BLUE">+1</strong>}
        {opened(lane, "BLUE", fallen) && <strong data-side="RED">+1</strong>}
      </em>
    </>
  )
}

/** What the fallen towers bring: how many of the strongest soldiers each side gets. */
function Outcome({ battle: { lanes, fallen }, seconds }: { battle: Battle; seconds: number }) {
  const text = useWikiText()
  const won = (["BLUE", "RED"] as const)
    .map((side) => ({ side, ...strongest(lanes, side, seconds, fallen) }))
    .filter(({ common, enhanced }) => common + enhanced > 0)
  if (!fallen.size) return text("Bấm vào trụ để phá", "Press a tower to break it")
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
