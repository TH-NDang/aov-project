import { useId, type ReactNode } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import "./feed-part.css"

/** The way to the rest of a part: another page, or another part of the page it stands on. */
export type FeedPartMore = { label: string } & ({ to: string } | { onOpen: () => void })

/**
 * A part of the feed with a name of its own, a word on it (`note`), the way to the rest of it where it has one and what
 * moves the part itself (`tools`).
 */
export function FeedPart({
  name,
  mark,
  note,
  more,
  tools,
  className = "",
  children,
}: {
  name: string
  mark?: ReactNode
  note?: ReactNode
  more?: FeedPartMore
  tools?: ReactNode
  className?: string
  children: ReactNode
}) {
  const id = useId()
  const words = more && (
    <>
      {more.label}
      {/* The parts of a profile page, which go to its tabs, all point with the same arrow. */}
      <StreamIcon name={"to" in more ? "chevronRight" : "arrow"} size={"to" in more ? 14 : 15} />
    </>
  )
  return (
    <section className={`fd-part ${className}`} aria-labelledby={id}>
      <div className="fd-head">
        <h2 id={id} className="fd-name">
          {mark}
          {name}
          {note && <span className="fd-note">{note}</span>}
        </h2>
        <div className="fd-end">
          {more &&
            ("to" in more ? (
              <Link className="fd-more" to={more.to} aria-label={`${more.label}: ${name}`}>
                {words}
              </Link>
            ) : (
              <button type="button" className="fd-more" onClick={more.onOpen} aria-label={`${more.label}: ${name}`}>
                {words}
              </button>
            ))}
          {tools}
        </div>
      </div>
      {children}
    </section>
  )
}
