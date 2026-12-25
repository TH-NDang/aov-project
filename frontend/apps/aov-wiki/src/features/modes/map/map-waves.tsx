import type { CSSProperties, HTMLAttributes } from "react"
import { heads, type MapContent, type Side } from "@aov/ui/lib/battle-map"
import type { LaneFight } from "@aov/ui/lib/map-fights"
import { GRAND, opened, strongest, SUPER, type LaneTower, type WaveLane } from "@aov/ui/lib/map-waves"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { ObjectIcon } from "./map-marker"
import { MapPanel, PanelButton } from "./map-panel"
import type { Battle } from "./use-battle"
import "./map-waves.css"

export const WAVES_ID = "wiki-map-waves"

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
  const soldier = heads(content).find(({ category }) => category === "MINION")
  return (
    <PanelButton
      id={WAVES_ID}
      icon={soldier && <ObjectIcon object={soldier} images={images} size={short ? 26 : 20} />}
      name={text("Tình huống lính", "Minion waves")}
      word={short ? null : text("Lính", "Waves")}
      beta
      on={changed}
      open={open}
      actions={actions}
    />
  )
}

/**
 * What the reader can make of the lanes: for each its towers to break, and at either end the side that pushes there. A
 * lane is set by itself, so the towers of both sides can be seen shooting at once; the first row sets them all.
 */
export function MapWaves({
  content,
  images,
  battle,
  fights,
  seconds,
  onClose,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  battle: Battle
  fights: readonly LaneFight[]
  seconds: number
  /** Without it the panel has no button to close, as in a drawer. */
  onClose?: () => void
}) {
  const text = useWikiText()
  const { lanes, fallen, clearers, changed, press, clear, reset } = battle
  const codes = lanes.map(({ lane }) => lane.code)
  const pushes = (side: Side) => codes.every((code) => clearers.get(code) === side)
  const push = (of: readonly string[], side: Side, on: boolean) => clear(of, on ? side : null)
  return (
    <MapPanel
      id={WAVES_ID}
      title={text("Tình huống lính", "Minion waves")}
      beta={text(
        "Cách lính đi và giao nhau còn sai sót so với trong trận.",
        "How the minions walk and fight still differs from a real match.",
      )}
      changed={changed}
      onReset={reset}
      onClose={onClose}
    >
      <ol className="wiki-map-waves">
        <li>
          <span>{text("Cả ba đường", "All lanes")}</span>
          {SIDES.map((side) => (
            <PushButton key={side} side={side} on={pushes(side)} worded onChange={(on) => push(codes, side, on)} />
          ))}
        </li>
        {lanes.map((lane) => {
          const { code, name } = lane.lane
          const [blue, red] = SIDES.map((side) => (
            <PushButton
              key={side}
              side={side}
              lane={name}
              on={clearers.get(code) === side}
              strong={opened(lane, side === "BLUE" ? "RED" : "BLUE", fallen)}
              onChange={(on) => push([code], side, on)}
            />
          ))
          return (
            <li key={code}>
              <span>{name}</span>
              {blue}
              <LaneLine
                lane={lane}
                fallen={fallen}
                fight={fights.find((fight) => fight.lane === lane)}
                onPress={press}
              />
              {red}
            </li>
          )
        })}
      </ol>
      <p className="wiki-map-waves-outcome">
        <Outcome content={content} images={images} battle={battle} seconds={seconds} />
      </p>
    </MapPanel>
  )
}

const SIDES: readonly Side[] = ["BLUE", "RED"]

/** Lets the heroes of a side clear the enemy's soldiers, so its own walk on into the enemy's towers; or no longer. */
function PushButton({
  side,
  lane,
  on,
  worded,
  strong,
  onChange,
}: {
  side: Side
  /** The lane it is for; without one it is for all. */
  lane?: string
  on: boolean
  worded?: boolean
  /** Whether each wave of the side has a strong soldier more here. */
  strong?: boolean
  onChange: (on: boolean) => void
}) {
  const text = useWikiText()
  const blue = side === "BLUE"
  const name = blue ? text("Xanh đẩy", "Blue pushes") : text("Đỏ đẩy", "Red pushes")
  return (
    <WikiTip
      title={name}
      line={strong && text("Mỗi đợt có thêm 1 lính siêu cấp", "Each wave has 1 super minion more")}
      disabled={worded}
    >
      <button
        type="button"
        className="wiki-map-push"
        data-side={side}
        data-worded={worded || undefined}
        aria-pressed={on}
        aria-label={lane && `${name}, ${lane}`}
        onClick={() => onChange(!on)}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d={blue ? "m3.5 4 4 4-4 4M8.5 4l4 4-4 4" : "m12.5 4-4 4 4 4M7.5 4l-4 4 4 4"} />
        </svg>
        {worded && name}
        {strong && <b>+1</b>}
      </button>
    </WikiTip>
  )
}

/**
 * A lane from the blue base to the red one: a button for each tower and a cross wherever the soldiers fight. It is blue
 * and red as far as each side comes.
 */
function LaneLine({
  lane,
  fallen,
  fight,
  onPress,
}: {
  lane: WaveLane
  fallen: ReadonlySet<string>
  fight: LaneFight | undefined
  onPress: (ref: string) => void
}) {
  const text = useWikiText()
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
    <div className="wiki-map-waves-line" style={fight && share(fight.comes.at)}>
      {[...lane.towers.BLUE].reverse().map(tower)}
      {lane.towers.RED.map(tower)}
      {fight?.meets.map(({ at }, index) => (
        <i key={index} style={share(at)} />
      ))}
    </div>
  )
}

/** What the fallen towers bring: how many of each strong soldier a side gets in a wave. */
function Outcome({
  content,
  images,
  battle: { lanes, fallen },
  seconds,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  battle: Battle
  seconds: number
}) {
  const text = useWikiText()
  if (!fallen.size)
    return text("Bấm trụ để phá, ở đây hoặc trên bản đồ", "Press a tower to break it, here or on the map")
  const kinds = [
    { code: SUPER, of: "common" },
    { code: GRAND, of: "enhanced" },
  ] as const
  const won = SIDES.flatMap((side) => {
    const counts = strongest(lanes, side, seconds, fallen)
    return kinds.flatMap(({ code, of }) => {
      const object = content.objects.find((each) => each.code === code)
      return object && counts[of] ? [{ side, object, count: counts[of] }] : []
    })
  })
  if (!won.length)
    return text("Phá hết trụ một đường để có lính siêu cấp", "Break every tower of a lane to get super minions")
  return (
    <>
      {text("Thêm mỗi đợt", "More in each wave")}
      {won.map(({ side, object, count }) => (
        <WikiTip key={side + object.code} title={object.name}>
          <strong data-side={side}>
            <ObjectIcon object={object} images={images} size={20} />
            {count}
          </strong>
        </WikiTip>
      ))}
    </>
  )
}
