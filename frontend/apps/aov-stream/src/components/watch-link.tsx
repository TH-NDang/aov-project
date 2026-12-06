import { createContext, useContext, type MouseEvent, type ReactNode } from "react"
import { Link } from "react-router"
import { targetOf, watchHref, type WatchAddress } from "../lib/watch-routes"
import { openingOf } from "../lib/watch-start"
import type { WatchMatch } from "../lib/watch-types"
import { smallPlayerBox } from "./video-frame"
import { placeNow } from "./video-place"
import { watch } from "./watch-session"

/** What a link says that was pressed to be watched: the page of the match then opens its room by itself. */
const TO_PLAY = { play: true }

/** The match a page is about, as it can be watched; null on a page that is about none, or while it is read. */
const PageMatch = createContext<WatchMatch | null>(null)

/** Lets the links of a page into the video of its match play it where they are, without leaving the page. */
export const WatchHereProvider = PageMatch.Provider

/** Where a link plays a match: the place it names, or else where the head of the match would begin. */
function openingAt(match: WatchMatch, address: WatchAddress, open: boolean) {
  const view = watch.view()
  const length = open ? view.length : watch.kept()
  if (address.game == null && address.second == null) {
    const stop = watch.remembered(match.seriesId)
    return openingOf(match, { view, stop, address: null, asked: undefined, kept: watch.kept() })
  }
  const target = targetOf(match, address, length)
  return target && { target, length }
}

/**
 * Plays a place of a match on the page that is read: in the room of the match where the page has it open, else small
 * over the page. False where neither the video that is open nor the page knows that match, or the match has no such
 * place; the link then leads to the room.
 */
function playHere(seriesId: string, page: WatchMatch | null, address: WatchAddress) {
  const view = watch.view()
  const open = view.match?.seriesId === seriesId && view.player !== "CLOSED"
  const match = open ? view.match : page?.seriesId === seriesId ? page : null
  const opening = match && openingAt(match, address, open)
  if (!match || !opening) return false
  const room = placeNow()?.seriesId === seriesId
  if (!open) watch.open(match, opening.target, opening.length, !room)
  else {
    watch.go(opening.target)
    if (!room) watch.shrink()
  }
  return true
}

/** Keeps what was pressed in sight once the small player is drawn: above it, where it would stand under it. */
function keepClear(pressed: Element) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  // The player takes its form as it is drawn, and its height once its row is.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const small = smallPlayerBox()
      const own = pressed.getBoundingClientRect()
      if (!small || own.bottom <= small.top || own.right <= small.left || own.left >= small.right) return
      window.scrollBy({ top: own.bottom - small.top + 16, behavior: calm ? "instant" : "smooth" })
    }),
  )
}

/**
 * Leads into the video of a match, at a game, a second of it or a second of the video. Where that video is open, or the
 * page knows the match, it plays there and the page stays; otherwise, and with a key held, it opens the room.
 */
export function WatchLink({
  seriesId,
  game,
  at,
  second,
  label,
  className,
  children,
}: {
  seriesId: string
  game?: number
  at?: number
  second?: number
  label?: string
  className?: string
  children: ReactNode
}): ReactNode {
  const page = useContext(PageMatch)
  const press = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (!playHere(seriesId, page, { game: game ?? null, at: at ?? null, second: second ?? null })) return
    event.preventDefault()
    keepClear(event.currentTarget)
  }
  return (
    <Link
      to={watchHref(seriesId, { game, at, second })}
      state={TO_PLAY}
      className={className}
      title={label}
      aria-label={label}
      onClick={press}
    >
      {children}
    </Link>
  )
}
