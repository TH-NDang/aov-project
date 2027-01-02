import type { ReactNode } from "react"
import { HeadingHelp } from "../../../components/heading-help"
import { StreamIcon } from "../../../components/stream-icon"

/**
 * A section of a page: a title, at its end what orders the list or a link to the place that has all of it, then the
 * content. Where a page gathers its sections into groups, a group names itself larger and its parts a step smaller
 * than a section alone.
 */
export function Section({
  id,
  title,
  note,
  help,
  control,
  more,
  rank,
  children,
}: {
  /** Makes the section a landmark, named by its title. */
  id?: string
  title: ReactNode
  note?: ReactNode
  /** How to read the section, behind an "i" after the title instead of a line of words over the content. */
  help?: string
  control?: ReactNode
  more?: { label: string; open: () => void }
  rank?: "group" | "part"
  children: ReactNode
}) {
  const Heading = rank === "part" ? "h3" : "h2"
  return (
    <section className="tn-block" aria-labelledby={id}>
      <div className="tn-heading" data-rank={rank}>
        <Heading id={id}>
          {title} {note && <small>{note}</small>}
          {help && <HeadingHelp>{help}</HeadingHelp>}
        </Heading>
        {control}
        {more && (
          <button type="button" onClick={more.open}>
            {more.label}
            <StreamIcon name="arrow" size={15} />
          </button>
        )}
      </div>
      {children}
    </section>
  )
}
