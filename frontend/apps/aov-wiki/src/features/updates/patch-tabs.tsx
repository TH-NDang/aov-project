import { useLayoutEffect, useRef, useState } from "react"
import { changeKindIcons } from "@aov/ui/components/change-kind-icons"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { SlideRow } from "../../components/slide-row"
import { usePinnedFilterBar } from "../../components/wiki-filter-bar"
import { raiseHeaderTitle, useLendHeaderTitle } from "../../components/wiki-header-title"
import { WikiIcon, type WikiIconName } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiText } from "../../context/wiki-context"
import { PATCH_PART_NAMES, type PatchPart, type PatchPlace } from "../../lib/patch-address"
import { PatchIndex } from "./patch-index"
import { PlaceLink, PlaceShareLink } from "./patch-place-link"
import { usePatchPlaces, useReadingPlace } from "./use-patch-place"
import "./patch-tabs.css"

export interface TabEntry {
  id: string
  spot: PatchPlace
  name: string
  kind?: string | null
  image?: string
}

export interface PatchTab {
  part: PatchPart
  count: number
  /** The entries the tab lists, each with a place of its own; none for the videos. */
  entries: readonly TabEntry[]
}

const PART_ICONS: Record<Exclude<PatchPart, "fixes">, WikiIconName> = {
  video: "video",
  hero: "hero",
  item: "items",
  enchantment: "enchantments",
  arcana: "arcana",
  spell: "spells",
}

/** The mark of a part of a patch: the one its section wears across the Wiki. */
export function PatchPartIcon({ part, size = 20 }: { part: PatchPart; size?: number }) {
  if (part === "fixes") return <changeKindIcons.FIX size={size} strokeWidth={2} aria-hidden="true" />
  return <WikiIcon name={PART_ICONS[part]} size={size} />
}

/** Keeps the frame round the open tab: where it stands and how wide it is, also once names or counts arrive. */
function useTabFrame(open: PatchPart | null, tabs: string) {
  const row = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const element = row.current
    if (!element) return
    const place = () => {
      const lit = element.querySelector<HTMLElement>("[aria-current]")?.parentElement
      if (!lit) return
      element.style.setProperty("--tab-at", `${lit.offsetLeft}px`)
      element.style.setProperty("--tab-room", `${lit.offsetWidth}px`)
    }
    place()
    // The frame glides only between tabs, not to the first one as the page opens.
    const frame = requestAnimationFrame(() => element.toggleAttribute("data-placed", true))
    const resize = new ResizeObserver(place)
    for (const tab of element.children) resize.observe(tab)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
    }
  }, [open, tabs])
  return row
}

/**
 * The tabs of a patch: the overview first, then a tab per part the patch has, each with the mark of its section and
 * its count, a frame round the open one. A tab is a link that the address then names, so it can be shared, opened
 * apart or come back to. The bar stays under the header; at its end are the link to the open tab and the list of every
 * entry, with a field to find one. Once the page's head has gone, that button shows the entry being read, and the
 * header of a phone the patch's name.
 */
export function PatchTabs({ title, tabs }: { title: string; tabs: readonly PatchTab[] }) {
  const text = useWikiText()
  const layout = usePageLayout()
  const compact = layout === "compact"
  const { open, named } = usePatchPlaces()
  const [listed, setListed] = useState(false)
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
  const row = useTabFrame(open, tabs.map(({ part }) => part).join(" "))
  const total = tabs.reduce((sum, { entries }) => sum + entries.length, 0)
  const shown = tabs.find(({ part }) => part === open)
  const reading = useReadingPlace(shown?.entries.map((entry) => entry.id) ?? [], named?.id)
  const now = pinned ? shown?.entries.find((entry) => entry.id === reading) : undefined
  const find = text("Tìm trong bản này", "Find in this update")
  const size = compact ? 22 : 20

  return (
    <>
      <span ref={marker} aria-hidden="true" />
      <div ref={bar} className="wiki-patch-tabs" data-under-header>
        <nav aria-label={text("Trong bản cập nhật này", "In this update")}>
          <SlideRow as="ul" chosen={`${open} ${tabs.length}`} trackRef={row} row={{ className: "wiki-patch-tabs-row" }}>
            <li className="wiki-patch-tabs-mark open-tabs-mark" aria-hidden="true" />
            <li>
              <PlaceLink place={null} aria-current={open === null ? "true" : undefined}>
                <WikiIcon name="sections" size={size} />
                {text("Tổng quan", "Overview")}
              </PlaceLink>
            </li>
            {tabs.map(({ part, count }) => (
              <li key={part}>
                <PlaceLink place={{ part }} aria-current={open === part ? "true" : undefined}>
                  <PatchPartIcon part={part} size={size} />
                  {text(...PATCH_PART_NAMES[part])}
                  <small>{count}</small>
                </PlaceLink>
              </li>
            ))}
          </SlideRow>
        </nav>
        <div className="wiki-patch-tabs-tools">
          {!compact && shown && (
            <PlaceShareLink
              key={shown.part}
              place={{ part: shown.part }}
              name={text(...PATCH_PART_NAMES[shown.part])}
              steady
            />
          )}
          {total > 1 && (
            <Popover open={listed} onOpenChange={setListed}>
              <PopoverTrigger asChild>
                <button type="button" className="wiki-patch-tabs-find" aria-label={now ? `${now.name}. ${find}` : find}>
                  {now?.image ? (
                    <span className="wiki-patch-tabs-face">
                      <WikiImage frameWidth={64} src={now.image} alt="" />
                    </span>
                  ) : (
                    <WikiIcon name="search" size={compact ? 20 : 18} />
                  )}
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
                <PatchIndex tabs={tabs} reading={now?.id} compact={compact} onPick={() => setListed(false)} />
              </PopoverContent>
            </Popover>
          )}
        </div>
      </div>
    </>
  )
}
