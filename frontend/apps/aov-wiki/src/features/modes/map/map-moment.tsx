import { useMemo, type ReactNode, type Ref } from "react"
import { PatrolMark } from "@aov/ui/components/battle-map-glyph"
import { clock, PATROL, refOf, type MapContent, type TempoMoment } from "@aov/ui/lib/battle-map"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { CloseButton } from "./map-details-parts"
import { PATROL_BOSS } from "./map-layer-model"
import { ObjectIcon } from "./map-marker"
import { linesOf, runsOf, type MomentLine } from "./map-prose"
import "./map-moment.css"

const NAME = "wiki-map-moment-title"

/**
 * What a mark of the match brings, to be taken in at a glance: when it is, the one thing to watch for, then a line for
 * each thing it speaks of, which opens the card of that thing. It lies low over the foot of the board on a wide screen
 * and under the line of the match on a phone, so the places it speaks of and the other marks stay in reach.
 */
export function MapMoment({
  ref,
  content,
  images,
  moment,
  onStep,
  onPick,
  onClose,
}: {
  ref?: Ref<HTMLElement>
  content: MapContent
  images: Record<string, ModeImage>
  moment: TempoMoment
  /** Goes to the mark before or after it. */
  onStep: (moment: TempoMoment) => void
  onPick: (ref: string) => void
  /** Without it there is no button to close, as where nothing lies over the board. */
  onClose?: () => void
}) {
  const text = useWikiText()
  const lines = useMemo(() => linesOf(content.objects, moment.steps, PATROL_BOSS), [content.objects, moment.steps])
  const at = content.tempo.indexOf(moment)
  const things = lines.flatMap(({ object, name }) => (object && name ? [name] : []))
  const title = moment.phase ?? (things.length ? things : moment.callouts.map(({ label }) => label)).join(", ")
  return (
    <article className="wiki-map-moment" ref={ref} aria-labelledby={NAME}>
      <header>
        <h2 id={NAME}>
          <strong>{clock(moment.seconds)}</strong> {title}
        </h2>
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
          <Step to={content.tempo[at - 1]} name={text("Mốc trước", "Mark before")} back onStep={onStep} />
          <Step to={content.tempo[at + 1]} name={text("Mốc sau", "Next mark")} onStep={onStep} />
          {onClose && <CloseButton onClose={onClose} />}
        </nav>
      </header>
      {lines.length > 0 && (
        <ul>
          {lines.map((line, index) => (
            <li key={index}>
              <Line line={line} images={images} onPick={onPick} />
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
  images,
  onPick,
}: {
  line: MomentLine
  images: Record<string, ModeImage>
  onPick: (ref: string) => void
}) {
  const words: ReactNode = (
    <>
      <i>{patrol ? <PatrolMark size={24} /> : object && <ObjectIcon object={object} images={images} size={26} />}</i>
      {name && <strong>{name}</strong>}
      <span data-alone={!name || undefined}>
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
