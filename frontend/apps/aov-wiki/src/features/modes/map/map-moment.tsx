import { useMemo, type ReactNode, type Ref } from "react"
import { PatrolMark } from "@aov/ui/components/battle-map-glyph"
import { PATROL, refOf, type MapContent, type TempoMoment } from "@aov/ui/lib/battle-map"
import type { Draw } from "@aov/ui/lib/map-draw"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { CloseButton } from "./map-details-parts"
import { minuteName, PATROL_BOSS } from "./map-layer-model"
import { ObjectIcon } from "./map-marker"
import { linesOf, runsOf, type MomentLine } from "./map-prose"
import "./map-moment.css"

const NAME = "wiki-map-moment-title"
/** The eyes of the die. */
const DOT = { strokeWidth: 2.6, strokeLinecap: "round" } as const

/**
 * What a mark of the match brings, to be taken in at a glance: when it is, the one thing to watch for, then a line for
 * each thing it speaks of, which opens the card of that thing. It lies low over the foot of the board on a wide screen
 * and under the line of the match on a phone, so the places it speaks of and the other marks stay in reach. Where the
 * game picks a monster at random, the one of this match is marked and the reader can have another picked.
 */
export function MapMoment({
  ref,
  content,
  images,
  moment,
  draw,
  onDraw,
  onStep,
  onPick,
  onClose,
}: {
  ref?: Ref<HTMLElement>
  content: MapContent
  images: Record<string, ModeImage>
  moment: TempoMoment
  /** What the game has picked by then, or null while nothing is left to chance. */
  draw: Draw | null
  onDraw: () => void
  /** Goes to the mark before or after it. */
  onStep: (moment: TempoMoment) => void
  onPick: (ref: string) => void
  /** Without it there is no button to close, as where nothing lies over the board. */
  onClose?: () => void
}) {
  const text = useWikiText()
  const patrolName = text(...PATROL_BOSS)
  const lines = useMemo(
    () => linesOf(content.objects, moment.steps, [...PATROL_BOSS, patrolName]),
    [content.objects, moment.steps, patrolName],
  )
  const at = content.tempo.indexOf(moment)
  /** What marks the line of the monster that has come: on its own line that it did, on that of its way which one it is. */
  const pickedOn = ({ object, patrol }: MomentLine) => {
    if (!draw || !object) return null
    if (patrol) return draw.form.name
    return object.code === draw.form.code ? text("Lần này", "This time") : null
  }
  return (
    <article className="wiki-map-moment" ref={ref} aria-labelledby={NAME}>
      <header>
        <h2 id={NAME}>{text(...minuteName(moment.seconds))}</h2>
        {moment.notice && (
          <p>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" aria-hidden="true">
              <path
                d="M12 8.5v4.5M12 16.4v.1M10.3 4.2 2.9 17a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="sr-only">{text("Cần chú ý: ", "Watch for: ")}</span>
            {moment.notice}
          </p>
        )}
        <nav aria-label={text("Các mốc", "Marks")}>
          {draw && (
            <WikiTip title={text("Ra ngẫu nhiên lại", "Pick at random again")}>
              <button type="button" aria-label={text("Ra ngẫu nhiên lại", "Pick at random again")} onClick={onDraw}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" aria-hidden="true">
                  <rect x="4" y="4" width="16" height="16" rx="3.5" strokeWidth="1.8" />
                  <path d="M8.5 8.5v.01M15.5 8.5v.01M12 12v.01M8.5 15.5v.01M15.5 15.5v.01" {...DOT} />
                </svg>
              </button>
            </WikiTip>
          )}
          <Step to={content.tempo[at - 1]} name={text("Mốc trước", "Mark before")} back onStep={onStep} />
          <Step to={content.tempo[at + 1]} name={text("Mốc sau", "Next mark")} onStep={onStep} />
          {onClose && <CloseButton onClose={onClose} />}
        </nav>
      </header>
      {lines.length > 0 && (
        <ul>
          {lines.map((line, index) => (
            <li key={index}>
              <Line line={line} picked={pickedOn(line)} images={images} onPick={onPick} />
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

function Step({
  to,
  name,
  back,
  onStep,
}: {
  to: TempoMoment | undefined
  name: string
  back?: boolean
  onStep: (moment: TempoMoment) => void
}) {
  return (
    <button type="button" aria-label={name} disabled={!to} onClick={() => to && onStep(to)}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" aria-hidden="true">
        <path
          d={back ? "m14.5 6-6 6 6 6" : "m9.5 6 6 6-6 6"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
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
