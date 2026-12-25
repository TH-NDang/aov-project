import { useMemo, type ReactNode, type Ref } from "react"
import { PatrolMark } from "@aov/ui/components/battle-map-glyph"
import { PATROL, refOf, type MapContent, type TempoMoment } from "@aov/ui/lib/battle-map"
import type { Draw } from "@aov/ui/lib/map-draw"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { labelsOf, minuteName, PATROL_BOSS } from "./map-layer-model"
import { ObjectIcon } from "./map-marker"
import { linesOf, runsOf, type MomentLine } from "./map-prose"
import { MapSaid } from "./map-said"
import "./map-moment.css"

/** The eyes of the die. */
const DOT = { strokeWidth: 2.6, strokeLinecap: "round" } as const

/**
 * All that is said of a mark of the match, which its one sentence under the board leaves out: a line for each thing it
 * speaks of, which opens the card of that thing. It lies low over the foot of the board on a wide screen and under its
 * sentence on a phone, so the places it speaks of and the other marks stay in reach. Where the game picks a monster at
 * random, the one of this match is marked and the reader can have another picked.
 */
export function MapMoment({
  ref,
  content,
  images,
  moment,
  draw,
  onDraw,
  onPick,
}: {
  ref?: Ref<HTMLElement>
  content: MapContent
  images: Record<string, ModeImage>
  moment: TempoMoment
  /** What the game has picked by then, or null while nothing is left to chance. */
  draw: Draw | null
  onDraw: () => void
  onPick: (ref: string) => void
}) {
  const text = useWikiText()
  const lines = useMemo(() => linesOf(content.objects, moment.steps, PATROL_BOSS), [content.objects, moment.steps])
  /** What marks the line of the monster that has come: on its own line that it did, on that of its way which one it is. */
  const pickedOn = ({ object, patrol }: MomentLine) => {
    if (!draw || !object) return null
    if (patrol) return draw.form.name
    return object.code === draw.form.code ? text("Lần này", "This time") : null
  }
  return (
    <article className="wiki-map-moment" ref={ref} aria-label={text(...minuteName(moment.seconds))}>
      <ul>
        {lines.map((line, index) => (
          <li key={index}>
            <Line line={line} picked={pickedOn(line)} images={images} onPick={onPick} />
          </li>
        ))}
      </ul>
      {draw && (
        <button type="button" onClick={onDraw}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="3.5" strokeWidth="1.8" />
            <path d="M8.5 8.5v.01M15.5 8.5v.01M12 12v.01M8.5 15.5v.01M15.5 15.5v.01" {...DOT} />
          </svg>
          {text("Thử ra boss khác", "Try another boss")}
        </button>
      )}
    </article>
  )
}

/** One thing the mark speaks of: a button where the map has a card for it, a plain line where it has none. */
function Line({
  line: { object, patrol, name, said },
  picked,
  images,
  onPick,
}: {
  line: MomentLine
  /** What marks it as the pick of this match. */
  picked: string | null
  images: Record<string, ModeImage>
  onPick: (ref: string) => void
}) {
  const words: ReactNode = (
    <>
      <i>{patrol ? <PatrolMark size={24} /> : object && <ObjectIcon object={object} images={images} size={26} />}</i>
      {name && <strong>{name}</strong>}
      <span data-alone={!name || undefined}>
        {picked && <em>{picked}</em>}
        {runsOf(said).map((run, at) => (run.strong ? <b key={at}>{run.text}</b> : run.text))}
      </span>
    </>
  )
  return object ? (
    <button type="button" onClick={() => onPick(refOf(object.code, patrol ? PATROL : null))}>
      {words}
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" aria-hidden="true">
        <path d="m9.5 6 6 6-6 6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  ) : (
    <div>{words}</div>
  )
}

/** The sentence under the line of the match: what the reader should know from the last mark on, or how to begin. */
export function MomentSaid({
  moment,
  more,
  onMore,
}: {
  /** The mark that is lit, else the last that has come, or null before the match has run. */
  moment: TempoMoment | null
  /** Whether all that is said of it is open. */
  more: boolean
  onMore: (more: boolean) => void
}) {
  const text = useWikiText()
  if (!moment)
    return (
      <MapSaid>
        {text(
          "Bấm một mốc giờ để xem lúc đó có gì. Bấm trụ hoặc lính trên bản đồ để phá trụ, dọn lính.",
          "Press a time to see what comes then. Press a tower or a minion on the map to break it or clear the lane.",
        )}
      </MapSaid>
    )
  const name = more ? text("Thu gọn", "Show less") : text("Xem thêm", "Show more")
  return (
    <MapSaid
      lead={text(...minuteName(moment.seconds))}
      action={moment.steps.length ? { name, expanded: more, onPress: () => onMore(!more) } : null}
    >
      {moment.notice || labelsOf(moment)}
    </MapSaid>
  )
}
