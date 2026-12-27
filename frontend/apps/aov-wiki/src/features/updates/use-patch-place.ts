import { createContext, useContext, useEffect, useEffectEvent, useState } from "react"
import { useLocation, useNavigate, useNavigationType } from "react-router"
import type { SharedLink } from "@aov/ui/components/share-link"
import { useWikiAddress } from "../../context/wiki-address"
import { activeSection } from "../../lib/hero-section-position"
import {
  placeId,
  placeSearch,
  readPlace,
  readPlaceHash,
  TEST_PATCH_PARAM,
  type PatchPart,
  type PatchPlace,
} from "../../lib/patch-address"
import { alsoCalled, findPlace, type FoundPlace } from "../../lib/patch-places"
import { holdPlace, opensWhereLeft } from "../../lib/use-scroll-memory"
import type { SharedPatch } from "./shared-patch"

/** Far enough below the sticky header and the section bar that a section counts as being read once it settles. */
const READING_LINE = 140
/** How long a place just opened is held in view: pictures and notes above it still arrive and push it down. */
const SETTLE_MS = 1500

/**
 * A step to a place of the notes. One to another tab is a step of the history, so Back returns to the tab before; one
 * inside the open tab takes the place of the address on screen, as reading on down the page does.
 */
interface PlaceStep {
  to: { search: string }
  replace: boolean
  state: { toPlace: true }
}

/** The id of the overview, the tab of the patch as a whole. */
export const OVERVIEW_ID = "patch-overview"

/** What the parts of a patch's page share about its places: see `usePatchPlaces`. */
export interface PatchPlaces {
  /** The part whose tab is open; null for the overview, which the patch's own address opens. */
  open: PatchPart | null
  /** The place the address names, by its element's id; `asked` is new each time it is asked for. */
  named?: { id: string; asked: string }
  /** What the address names when the patch does not hold it, and the part the page opens at instead, if any. */
  missing?: { wanted: PatchPlace; openedAt: PatchPart | null }
  stepTo: (place: PatchPlace | null) => PlaceStep
  /** The address of a place for the world outside; null for the patch as a whole. */
  addressOf: (place: PatchPlace | null) => string
  /** What a link to a place says of itself, for the share panel. */
  linkOf: (place: PatchPlace | null) => SharedLink
}

const PlacesContext = createContext<PatchPlaces | null>(null)
export const PatchPlacesProvider = PlacesContext.Provider

/** The places of the patch on screen: the one its address names, the way to each and the link to each. */
export function usePatchPlaces() {
  const places = useContext(PlacesContext)
  if (!places) throw new Error("PatchPlacesProvider is required.")
  return places
}

/** Where a place starts, under the header and the bar its scroll margin leaves room for. */
function topOf(element: HTMLElement) {
  const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0
  return Math.max(0, element.getBoundingClientRect().top + window.scrollY - margin)
}

/**
 * Follows the place the address names once the notes are there (`ready`): looks for it in them and opens its tab. An
 * entry is brought into view and held there while the page settles; another tab leaves the page where it is, or at the
 * tab's start for a reader who had scrolled into the one before. A link from before the query named places (`#patch-hero-…`) is rewritten to
 * the address of today. Coming back to the page leaves the scroll to `useScrollMemory`.
 */
export function useNamedPlace(shared: SharedPatch, ready: boolean) {
  const location = useLocation()
  const action = useNavigationType()
  const navigate = useNavigate()
  const { locale, lookup } = useWikiAddress()
  const { search, hash, key } = location
  // The test server moves on to another patch, so its links say which one they mean.
  const base = new URLSearchParams(search)
  if (shared.onTest) base.set(TEST_PATCH_PARAM, shared.patch.code)
  const old = readPlaceHash(hash)
  const rewritten = old && placeSearch(old, base.toString())
  useEffect(() => {
    if (rewritten) void navigate({ search: rewritten }, { replace: true })
  }, [navigate, rewritten])

  const wanted = readPlace(search)
  const found: FoundPlace | undefined =
    ready && wanted ? findPlace(wanted, shared, alsoCalled(lookup, locale)) : undefined
  const stepped = !!(location.state as { toPlace?: boolean } | null)?.toPlace
  const asked = stepped ? key : ""
  const target = found?.place ? placeId(found.place) : undefined
  const isEntry = found?.place?.entry !== undefined
  // A tab the reader opens starts at its top; one a link opens shows the patch's head above it.
  const starts = isEntry || stepped ? (target ?? (wanted ? undefined : OVERVIEW_ID)) : undefined
  const arrive = useEffectEvent((id: string) => {
    if (opensWhereLeft(location, action)) return
    const element = document.getElementById(id)
    if (!element) return
    if (!isEntry) {
      const top = topOf(element)
      return window.scrollY > top ? holdPlace(() => topOf(element)) : undefined
    }
    if (stepped) element.focus({ preventScroll: true })
    // Looked for again each time: an entry is drawn anew under its tier once the shop says which one that is.
    // Instant on purpose: an animated scroll stops partway when pictures load in the sections it passes.
    return holdPlace(() => topOf(document.getElementById(id) ?? element), SETTLE_MS)
  })
  useEffect(() => {
    if (!starts) return
    let release: (() => void) | undefined
    // After the app's own return to the top of a new address, which runs once this effect has.
    const frame = requestAnimationFrame(() => (release = arrive(starts)))
    return () => {
      cancelAnimationFrame(frame)
      release?.()
    }
  }, [starts, asked])

  const named = isEntry && target ? { id: target, asked: `${target} ${asked}` } : undefined
  const missing = found?.missing && { wanted: found.missing, openedAt: found.place?.part ?? null }
  // While the notes load, the tab the address asks for is open already.
  const open = (found ? found.place?.part : wanted?.part) ?? null
  const stepTo = (place: PatchPlace | null): PlaceStep => ({
    to: { search: placeSearch(place, base.toString()) },
    replace: (place?.part ?? null) === open,
    state: { toPlace: true },
  })
  return { open, named, missing, stepTo }
}

/**
 * Shows an entry of a list when the address names it: `show` runs while the list is drawn, once each time the entry is
 * asked for, and undoes what hides it (a filter, a folded list), so it is on the page when the page goes to it.
 */
export function useShownWhenNamed<T extends { id: string }>(entries: readonly T[], show: (entry: T) => void) {
  const { named } = usePatchPlaces()
  const [answered, setAnswered] = useState<string>()
  if (!named || named.asked === answered) return
  setAnswered(named.asked)
  const entry = entries.find((candidate) => candidate.id === named.id)
  if (entry) show(entry)
}

/**
 * The place being read: the lowest one on the page whose start has passed under the header. Of several side by side it
 * is the first, or `chosen` when the reader has just gone to that one.
 */
export function useReadingPlace(ids: readonly string[], chosen?: string) {
  const [active, setActive] = useState<string>()
  const list = ids.join(" ")
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const positions = list.split(" ").flatMap((id) => {
        const box = id ? document.getElementById(id)?.getBoundingClientRect() : undefined
        return box?.height ? [{ id, top: box.top }] : []
      })
      // In the order the page shows them, whatever order the caller lists them in.
      positions.sort((a, b) => a.top - b.top)
      const page = document.documentElement
      const atEnd =
        page.scrollHeight > window.innerHeight && window.scrollY + window.innerHeight >= page.scrollHeight - 2
      const read = positions.find((position) => position.id === activeSection(positions, READING_LINE, atEnd))
      const beside = positions.filter(({ top }) => read && Math.abs(top - read.top) < 4)
      const own = positions.find((position) => position.id === chosen)
      // At the foot of the page the last places cannot reach the line, so the one gone to is read while it is in view.
      const reached = own && (beside.includes(own) || (atEnd && own.top > 0))
      setActive(reached ? own.id : beside[0]?.id)
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [list, chosen])
  return active
}
