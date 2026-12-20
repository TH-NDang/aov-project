import { useId, type ReactNode, type Ref } from "react"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import "./meetings-section.css"

/**
 * The results of a group: what they are, how to read them, a way to read them otherwise, then the results. How to read
 * a table (`help`) waits behind a small "i" by the heading, which says it when pointed at or tapped, so the line under
 * the heading is left to what the reader chooses there (`note`).
 */
export function MeetingsSection({
  ref,
  title,
  help,
  note,
  part,
  control,
  width,
  children,
}: {
  ref?: Ref<HTMLElement>
  title: string
  help?: string
  note?: ReactNode
  /** One of several groups of a stage, under whose name the heading stands back. */
  part: boolean
  control?: ReactNode
  /** The width of a table narrower than the page, in pixels, so that the control stands over its end. */
  width?: number
  children: ReactNode
}) {
  const { text } = useStreamLocale()
  const id = useId()
  const Heading = part ? "h4" : "h3"
  return (
    <section
      ref={ref}
      className="tn-meet"
      data-part={part || undefined}
      aria-labelledby={id}
      // One group's results among several stand under the group's name, which the list of the page leaves out.
      data-toc={part ? undefined : title}
      data-toc-level="2"
    >
      <div className="tn-meet-head" style={{ maxWidth: width && Math.max(480, width) }}>
        <Heading>
          <span id={id}>{title}</span>
          {help && (
            <Tip label={text("Cách đọc", "How to read it")} line={help}>
              <span className="tn-meet-help" role="img" tabIndex={0} aria-label={help}>
                <StreamIcon name="info" size={15} />
              </span>
            </Tip>
          )}
        </Heading>
        {note && <p>{note}</p>}
        {control}
      </div>
      {children}
    </section>
  )
}
