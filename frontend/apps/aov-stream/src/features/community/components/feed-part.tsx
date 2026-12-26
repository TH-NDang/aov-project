import { useId, type ReactNode } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import "./feed-part.css"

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
  more?: { to: string; label: string }
  tools?: ReactNode
  className?: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <section className={`fd-part ${className}`} aria-labelledby={id}>
      <div className="fd-head">
        <h2 id={id} className="fd-name">
          {mark}
          {name}
          {note && <span className="fd-note">{note}</span>}
        </h2>
        <div className="fd-end">
          {more && (
            <Link className="fd-more" to={more.to} aria-label={`${more.label}: ${name}`}>
              {more.label}
              <StreamIcon name="chevronRight" size={14} />
            </Link>
          )}
          {tools}
        </div>
      </div>
      {children}
    </section>
  )
}
