import type { ComponentProps, MouseEvent } from "react"
import { Link } from "react-router"
import { ShareLink, ShareLinkTrigger } from "@aov/ui/components/share-link"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiText } from "../../context/wiki-context"
import type { PatchPlace } from "../../lib/patch-address"
import { usePatchPlaces } from "./use-patch-place"
import "./patch-place-link.css"

/** A link to a place of the notes on this page; the address then names the place, so it can be copied as well. */
export function PlaceLink({ place, ...props }: { place: PatchPlace | null } & Omit<ComponentProps<typeof Link>, "to">) {
  const { stepTo } = usePatchPlaces()
  return <Link {...props} {...stepTo(place)} />
}

/** A press meant for the browser: a new tab, a new window or a download. */
const forBrowser = (event: MouseEvent) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
/** A press on the mark itself: what is pressed in the panel comes through here as well. */
const onMark = (event: MouseEvent) => event.currentTarget.contains(event.target as Node)

/**
 * The link mark after the name of a part or an entry: it opens the share panel with the preview and the address of just
 * that place. On a wide screen it shows while the pointer or the focus is on the element marked `data-place-host`
 * around it; on a phone it is always there. It is a true link, so it can be copied or opened in a new tab as any other.
 */
export function PlaceShareLink({
  place,
  name,
  steady,
}: {
  place: PatchPlace
  name: string
  /** Always in view: it stands in a row of tools, not after a name. */
  steady?: boolean
}) {
  const text = useWikiText()
  const { addressOf, linkOf } = usePatchPlaces()
  return (
    // The panel opens on the way of the press through the mark; here a plain press is kept from following the address,
    // and one meant for the browser is kept from opening the panel.
    <span
      className="wiki-place-link-spot"
      onClickCapture={(event) => onMark(event) && forBrowser(event) && event.stopPropagation()}
      onClick={(event) => onMark(event) && event.preventDefault()}
    >
      <ShareLink link={() => linkOf(place)} align="start">
        <WikiTip title={text("Link tới mục này", "Link to this")}>
          <ShareLinkTrigger asChild>
            <a
              href={addressOf(place)}
              className="wiki-place-link"
              data-steady={steady || undefined}
              aria-label={text(`Chia sẻ ${name}`, `Share ${name}`)}
            >
              <WikiIcon name="link" size={16} />
            </a>
          </ShareLinkTrigger>
        </WikiTip>
      </ShareLink>
    </span>
  )
}
