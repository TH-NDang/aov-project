import { useId, type ReactNode } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import "./feed-part.css"

/** A part of the feed with a name of its own, and the way to the rest of it where it has one. */
export function FeedPart({
  name,
  mark,
  more,
  className = "",
  children,
}: {
  name: string
  mark?: ReactNode
  more?: { to: string; label: string }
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
        </h2>
        {more && (
          <Link className="fd-more" to={more.to}>
            {more.label}
            <StreamIcon name="chevronRight" size={14} />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}
