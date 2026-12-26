import type { ReactNode } from "react"
import { Link } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { wikiEntryPath } from "@aov/ui/lib/wiki-routes"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiShareButton } from "../../components/wiki-share-button"
import { useWikiAddress } from "../../context/wiki-address"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { PATCH_PART_NAMES, placeId, type PatchEntryPart, type PatchPart } from "../../lib/patch-address"
import { usePatchPlaces } from "./use-patch-place"
import "./patch-panel.css"

/**
 * The tab of one part of a patch, such as its heroes: its entries, under a line of what the whole part offers. The tab
 * carries its name, so the heading is for screen readers. A tab that is not open stays on the page, out of sight, and
 * keeps what the reader opened in it. A link to an entry the part does not hold opens here, and is told so.
 */
export function PatchPanel({
  part,
  title,
  note,
  action,
  children,
}: {
  part: PatchPart
  /** The part's name, when it is not the short one of the tab. */
  title?: string
  /** A line about the whole part. */
  note?: ReactNode
  /** What the whole part offers, at the end of the line. */
  action?: ReactNode
  children: ReactNode
}) {
  const text = useWikiText()
  const { open, missing, linkOf } = usePatchPlaces()
  const compact = usePageLayout() === "compact"
  const id = placeId({ part })
  const name = title ?? text(...PATCH_PART_NAMES[part])
  return (
    <section
      id={id}
      tabIndex={-1}
      className="wiki-patch-panel"
      data-part={part}
      hidden={open !== part}
      aria-labelledby={`${id}-title`}
    >
      <h2 id={`${id}-title`} className="sr-only">
        {name}
      </h2>
      {(note || action) && (
        <div className="wiki-patch-panel-head">
          {note}
          {action}
        </div>
      )}
      {missing?.openedAt === part && <MissingPlace />}
      {children}
      {/* On a wide screen the bar of the tabs holds the link to the open one. */}
      {compact && (
        <div className="wiki-patch-panel-foot">
          <WikiShareButton
            worded
            words={text("Chia sẻ mục này", "Share this part")}
            link={() => linkOf({ part })}
            size={16}
          />
        </div>
      )}
    </section>
  )
}

/**
 * Says that this patch has nothing on what the link names, which happens when a note was taken back or a link was cut
 * short, and leads to the entry's own page where there is one. The page around it is whole, so the reader is never left
 * with an error.
 */
export function MissingPlace() {
  const { href } = useWikiContext()
  const text = useWikiText()
  const { locale, lookup } = useWikiAddress()
  const { missing } = usePatchPlaces()
  if (!missing) return null
  const { part, entry } = missing.wanted
  const known = entry && part !== "fixes" && part !== "video" ? lookup?.find(part, entry, locale) : undefined
  return (
    <p className="wiki-patch-missing" role="status">
      <WikiIcon name="info" size={16} />
      <span>{text("Bản này không có mục mà link nhắc tới.", "This update has nothing on what the link names.")}</span>
      {known && (
        <Link to={href(wikiEntryPath(part as PatchEntryPart, known.code))}>
          {text("Mở trang của mục đó", "Open its own page")}
        </Link>
      )}
    </p>
  )
}
