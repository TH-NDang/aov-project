import { useState } from "react"
import { useWikiText } from "../../../context/wiki-context"
import { FIRST, isFolded, pointsOf, runsOf, type Point } from "./map-prose"
import "./map-sections.css"

/**
 * The game's texts about a place, to be read at a glance: a point a line with its numbers lit, the first part open and
 * the longer ones after it folded under their titles.
 */
export function Sections({
  sections,
}: {
  sections: readonly { title: string | null; body: string | null | undefined }[]
}) {
  const parts = sections
    .map(({ title, body }) => ({ title, points: pointsOf(body) }))
    .filter(({ points }) => points.length > 0)
  if (!parts.length) return null
  // What comes without a title stands before the first part and takes nothing from it.
  const opening = parts.findIndex(({ title }) => title)
  return (
    <div className="wiki-map-sections">
      {parts.map(({ title, points }, index) =>
        title && isFolded(points, index - opening) ? (
          <details key={index}>
            <summary>
              {title}
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" aria-hidden="true">
                <path d="m6 9 6 6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <Points points={points} />
          </details>
        ) : (
          <section key={index}>
            {title && <h3>{title}</h3>}
            <Points points={points} first={index > opening ? undefined : FIRST} />
          </section>
        ),
      )}
    </div>
  )
}

/** The points of a part; with `first` only that many until the reader asks for the others. */
function Points({ points, first = Infinity }: { points: readonly Point[]; first?: number }) {
  const text = useWikiText()
  const [all, setAll] = useState(false)
  // One left over takes no more room than the button that would hide it.
  const cut = !all && points.length > first + 1
  const shown = cut ? points.slice(0, first) : points
  return (
    <>
      <ul data-single={points.length === 1 || undefined}>
        {shown.map((point, index) => (
          <li key={index}>
            {point.label && <strong>{point.label}</strong>}
            {point.label && " "}
            {runsOf(point.text).map((run, at) => (run.strong ? <b key={at}>{run.text}</b> : run.text))}
          </li>
        ))}
      </ul>
      {cut && (
        <button type="button" onClick={() => setAll(true)}>
          {text(`Xem thêm ${points.length - first} ý`, `${points.length - first} more`)}
        </button>
      )}
    </>
  )
}
