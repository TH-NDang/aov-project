import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { romanTier } from "../../lib/tier-names"
import { usePatchPlaces } from "./use-patch-place"
import "./tier-strip.css"

/**
 * The items of a lower tier on a phone: one row that slides sideways, so the tier a build ends with is what the page is
 * long with, and a button that opens the same items one under another in a drawer. An item a link names is slid into view.
 */
export function TierStrip({
  group,
  tier,
  count,
  cards,
}: {
  /** The name of the group they stand under. */
  group: string
  tier: number
  count: number
  /** Their cards: as entries of the page, or as copies of them, which hold no place on it. */
  cards: (copy: boolean) => ReactNode
}) {
  const text = useWikiText()
  const { named } = usePatchPlaces()
  const [open, setOpen] = useState(false)
  // The row snaps to its cards once it is touched: before that, a card drawn late would push it along.
  const [touched, setTouched] = useState(false)
  const row = useRef<HTMLDivElement>(null)
  const id = named?.id
  const asked = named?.asked
  useLayoutEffect(() => {
    const card = id && document.getElementById(id)
    if (card && row.current?.contains(card)) row.current.scrollLeft = card.offsetLeft
  }, [id, asked, count])
  return (
    <div className="wiki-tier-strip">
      <p>
        {text(`${count} món`, `${count} items`)}
        <button type="button" onClick={() => setOpen(true)}>
          <WikiIcon name="contents" size={16} />
          {text("Xem dọc", "View as a list")}
        </button>
      </p>
      <div
        ref={row}
        className="wiki-tier-strip-row"
        data-touched={touched || undefined}
        onPointerDown={() => setTouched(true)}
      >
        {cards(false)}
      </div>
      <PublicDrawer open={open} onOpenChange={setOpen}>
        <PublicDrawerContent
          title={text(`${group} cấp ${romanTier(tier)}`, `${group}, tier ${romanTier(tier)}`)}
          aria-describedby={undefined}
        >
          <div className="wiki-armory-stack" data-part="item">
            {cards(true)}
          </div>
        </PublicDrawerContent>
      </PublicDrawer>
    </div>
  )
}
