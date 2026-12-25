import type { ReactNode } from "react"
import { Link } from "react-router"
import { wikiEntryPath } from "@aov/ui/lib/wiki-routes"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiAddress } from "../../context/wiki-address"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { PATCH_PART_NAMES, placeId, type PatchEntryPart, type PatchPart } from "../../lib/patch-address"
import { PlaceShareLink } from "./patch-place-link"
import { usePatchPlaces } from "./use-patch-place"
import "./patch-section.css"

/**
 * A part of a patch, such as its heroes: its name with how many entries it has and the link to just this part, then the
 * entries. A link to an entry the part does not hold opens here, and is told so under the name.
 */
export function PatchSection({
  part,
  title,
  count,
  note,
  action,
  children,
}: {
  part: PatchPart
  /** The part's name, when it is not the short one of the bar. */
  title?: string
  count: number
  /** A line under the name. */
  note?: ReactNode
  /** What the whole part offers, at the end of the line. */
  action?: ReactNode
  children: ReactNode
}) {
  const text = useWikiText()
  const { missing } = usePatchPlaces()
  const id = placeId({ part })
  const name = title ?? text(...PATCH_PART_NAMES[part])
  return (
    <section id={id} tabIndex={-1} className="wiki-patch-section" aria-labelledby={`${id}-title`}>
      <header className="wiki-patch-section-head" data-place-host="">
        <div>
          <div className="wiki-patch-section-name">
            <h2 id={`${id}-title`}>
              {name} <small>{count}</small>
            </h2>
            <PlaceShareLink place={{ part }} name={name} />
          </div>
          {note}
        </div>
        {action}
      </header>
      {missing?.openedAt === part && <MissingPlace />}
      {children}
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
