import type { ReactNode } from "react"
import { linkStanding, type OfficialLink, type OfficialLinksStatus } from "../../lib/official-links"
import { BrokenNote } from "./checked-day"

/**
 * One official page as a link in a new tab. A page that stopped opening is no link any more: its address may belong to
 * someone else by now, so the note says since when instead.
 */
export function OfficialAnchor({
  link,
  status,
  className,
  brief = false,
  children,
}: {
  link: OfficialLink
  status?: OfficialLinksStatus
  className: string
  /** Shortens the note of a broken page, for a small button. */
  brief?: boolean
  children: ReactNode
}) {
  const standing = linkStanding(link, status)
  if (standing.broken)
    return (
      <div className={className} data-broken="">
        {children}
        <BrokenNote day={standing.day} brief={brief} />
      </div>
    )
  return (
    <a className={className} href={link.url} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
}
