import type { ReactNode } from "react"
import { InfoPip } from "@aov/ui/components/info-pip"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"

/**
 * A section of a page: a title, at its end what orders the list or a link to the place that has all of it, then the
 * content. Where a page gathers its sections into groups, a group names itself larger and its parts a step smaller
 * than a section alone, and the list of the page's parts shows the parts under their group.
 */
export function Section({
  id,
  title,
  note,
  help,
  control,
  more,
  toc,
  rank,
  children,
}: {
  /** Makes the section a landmark, named by its title. */
  id?: string
  title: ReactNode
  /**
   * Its name in the list of the page's parts (section-nav.tsx): the title where it is plain words, else this; false
   * leaves it out of the list.
   */
  toc?: string | false
  note?: ReactNode
  /** How to read the section, behind an "i" after the title instead of a line of words over the content. */
  help?: string
  control?: ReactNode
  more?: { label: string; open: () => void }
  rank?: "group" | "part"
  children: ReactNode
}) {
  const { text } = useStreamLocale()
  const Heading = rank === "part" ? "h3" : "h2"
  return (
    <section
      className="tn-block"
      aria-labelledby={id}
      data-toc={toc === false ? undefined : (toc ?? (typeof title === "string" ? title : undefined))}
      data-toc-level={rank === "part" ? "2" : undefined}
    >
      <div className="tn-heading" data-rank={rank}>
        <Heading id={id}>
          {title} {note && <small>{note}</small>}
          {help && (
            <Tip label={text("Cách đọc", "How to read it")} line={help}>
              <span className="tn-heading-help" role="img" tabIndex={0} aria-label={help}>
                <InfoPip size={14} />
              </span>
            </Tip>
          )}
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
