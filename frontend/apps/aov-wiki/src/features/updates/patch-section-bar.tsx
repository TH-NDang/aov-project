import { useState } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { SlideRow } from "../../components/slide-row"
import { usePinnedFilterBar } from "../../components/wiki-filter-bar"
import { raiseHeaderTitle, useLendHeaderTitle } from "../../components/wiki-header-title"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiText } from "../../context/wiki-context"
import { PATCH_PART_NAMES, placeId, type PatchPart, type PatchPlace } from "../../lib/patch-address"
import { PatchIndex } from "./patch-index"
import { PlaceLink } from "./patch-place-link"
import { usePatchPlaces, useReadingPlace } from "./use-patch-place"
import "./patch-section-bar.css"

export interface BarEntry {
  id: string
  spot: PatchPlace
  name: string
  kind?: string | null
  image?: string
}

export interface BarSection {
  part: PatchPart
  count: number
  /** The entries the section lists, each with a place of its own; none for the videos. */
  entries: readonly BarEntry[]
}

/**
 * The bar of a patch, which stays under the header while the notes scroll. It says where the reader is: a tab per part
 * with its count, the one being read lit, and once the page's head has gone, the patch's name (on a phone in the header)
 * and the entry being read. That entry opens the list of all of them, with a field to find one in a long patch.
 */
export function PatchSectionBar({ title, sections }: { title: string; sections: readonly BarSection[] }) {
  const text = useWikiText()
  const layout = usePageLayout()
  const compact = layout === "compact"
  const { named } = usePatchPlaces()
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const { bar, marker } = usePinnedFilterBar(
    true,
    (now) => {
      setPinned(now)
      if (compact) raiseHeaderTitle(now)
    },
    layout,
  )
  useLendHeaderTitle(title)
  const entries = sections.flatMap((section) => section.entries)
  const active = useReadingPlace(sections.map(({ part }) => placeId({ part })))
  const reading = useReadingPlace(
    entries.map((entry) => entry.id),
    named?.id,
  )
  const section = sections.find(({ part }) => placeId({ part }) === active)
  const now = pinned ? section?.entries.find((entry) => entry.id === reading) : undefined
  const find = text("Tìm trong bản này", "Find in this update")

  return (
    <>
      <span ref={marker} aria-hidden="true" />
      <div ref={bar} className="wiki-patch-bar" data-under-header>
        <nav aria-label={text("Trong bản cập nhật này", "In this update")}>
          <SlideRow as="ul" chosen={active} row={{ className: "wiki-patch-bar-tabs" }}>
            {sections.map(({ part, count }) => (
              <li key={part}>
                <PlaceLink place={{ part }} aria-current={placeId({ part }) === active ? "location" : undefined}>
                  {text(...PATCH_PART_NAMES[part])}
                  <small>{count}</small>
                </PlaceLink>
              </li>
            ))}
          </SlideRow>
        </nav>
        {!compact && (
          <PlaceLink place={null} className="wiki-patch-bar-title" tabIndex={pinned ? undefined : -1}>
            {title}
          </PlaceLink>
        )}
        {entries.length > 1 && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button type="button" className="wiki-patch-bar-now" aria-label={now ? `${now.name}. ${find}` : find}>
                {now?.image ? (
                  <span className="wiki-patch-bar-face">
                    <WikiImage frameWidth={64} src={now.image} alt="" />
                  </span>
                ) : (
                  <WikiIcon name={now ? "rows" : "search"} size={16} />
                )}
                <span className="wiki-patch-bar-word">{now?.name ?? find}</span>
                <WikiIcon name="down" size={14} />
              </button>
            </PopoverTrigger>
            <PopoverContent
              className="wiki-patch-index"
              drawerTitle={text("Trong bản cập nhật này", "In this update")}
              align="end"
              sideOffset={8}
              collisionPadding={12}
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              <PatchIndex sections={sections} reading={now?.id} compact={compact} onPick={() => setOpen(false)} />
            </PopoverContent>
          </Popover>
        )}
      </div>
    </>
  )
}
