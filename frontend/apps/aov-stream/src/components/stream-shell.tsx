import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react"
import { flushSync } from "react-dom"
import { Link, useLocation } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import { StreamBrand } from "./stream-brand"
import { StreamAppSwitcher } from "./stream-app-switcher"
import { StreamFooter } from "./stream-footer"
import { GameIcon, type GameIconName } from "@aov/ui/components/game-icons"
import { StreamIcon } from "./stream-icon"
import { ListSearch, StreamSearch, type PageSearch } from "./stream-search"
import { useStreamLocale } from "./stream-locale"
import { CommunitySessionButton, NotificationBell } from "./community-session"
import { StreamPhoneDock } from "./stream-phone-dock"
import { useScreenTaken } from "./use-whole-screen"
import { PageBarFrame } from "./page-bar"
import { useCommunitySession } from "../lib/stream-auth"
import { MusicButton } from "./music-button"
import { MUSIC_SHOWN } from "../lib/music-switch"
import { SignInDialog } from "./community-signin"
import { inFeedPlace, inPeoplePlace, lastPeopleList, PEOPLE_PLACE_NAME, TEAMS_PATH } from "../lib/people-lists"
import { STREAM_SITE_NAME } from "../lib/stream-head"

/** Stands for the people's place in the list below; the link opens the list the reader saw last. */
const PEOPLE_PLACE_PATH = TEAMS_PATH

export const WIKI_URL = publicSiteUrl(import.meta.env.VITE_WIKI_URL, 5173, window.location.origin)

type Destination = {
  to: string
  label: string
  english: string
  /** Drawn with Game Icons, as the Wiki and Admin draw their sections. */
  icon: GameIconName
  active: (path: string) => boolean
}

/**
 * The same main destinations on desktop and phones: the feed, the competitions (game lookup belongs to them) and the
 * scene's people.
 */
const destinations: Destination[] = [
  {
    to: "/",
    label: "Bảng tin",
    english: "Feed",
    icon: "newspaper",
    active: inFeedPlace,
  },
  {
    to: "/competitions",
    label: "Giải đấu",
    english: "Tournaments",
    icon: "trophy-cup",
    active: (path) => /^\/(competitions|matches|games)(\/|$)/.test(path),
  },
  {
    // The place opens on the list the reader saw last (people-lists.ts).
    to: PEOPLE_PLACE_PATH,
    label: PEOPLE_PLACE_NAME[0],
    english: PEOPLE_PLACE_NAME[1],
    icon: "three-friends",
    active: inPeoplePlace,
  },
]

/**
 * The portal frame: a top bar with the main tabs, the page content and, on wide screens, an `aside` column that
 * follows the content on narrower ones. `lead` runs across the full width above both. On phones the main places, the
 * search and the account are in a bar at the bottom of the screen (stream-phone-dock.tsx), and the top bar scrolls
 * away with the page. A page with a list of its own passes `search`: on wide screens the bar's field then searches
 * that list as the reader types, so no page needs a second search; on a phone the search finds anything on Stream. A
 * page that stands on its own on a phone passes `bar` (a PageBar), which takes the top bar's place there; one whose own
 * first line already leads back up, as a match or a game does, passes `ownTop`, and that line stands at the top there.
 */
export function StreamShell({
  children,
  aside,
  asideWide = false,
  lead,
  search: listSearch,
  bar,
  ownTop = false,
  listedAt,
}: {
  children: ReactNode
  aside?: ReactNode
  /** Gives the column the room of a list of videos rather than of shortcuts. */
  asideWide?: boolean
  lead?: ReactNode
  search?: PageSearch
  bar?: ReactNode
  ownTop?: boolean
  /** Where the page is listed, when not where its address says: the phone bar lights that place (stream-phone-dock). */
  listedAt?: string
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  // The watch room of a phone on its side has the whole screen, and the bar at the bottom gives way to it.
  const roomWhole = useScreenTaken()
  // On a phone the bar's search is the search of the whole of Stream, which finds what the page's list holds too.
  const pageSearch = compact ? undefined : listSearch
  const { pathname, search, state } = useLocation()
  const session = useCommunitySession()
  // An old link to the results of a search opens the search with its words (App.tsx).
  const asked = pageSearch ? "" : ((state as { search?: string } | null)?.search ?? "")
  const [searchOpen, setSearchOpen] = useState(pageSearch ? !!pageSearch.value : !!asked)
  const searchInput = useRef<HTMLInputElement>(null)
  const searchTrigger = useRef<HTMLButtonElement>(null)
  // On a compact layout the search, opened from the bar's button, is a screen of its own over the page.
  const [sheetOpen, setSheetOpen] = useState(!!asked && compact)
  useEffect(() => {
    if (asked) searchInput.current?.focus()
  }, [asked])
  const openSearch = () => {
    flushSync(() => {
      setSearchOpen(true)
      // A page that searches its own list answers under the bar, so nothing covers it.
      setSheetOpen(!pageSearch && compact)
    })
    searchInput.current?.focus()
  }
  const closeSearch = () => {
    setSearchOpen(false)
    setSheetOpen(false)
    requestAnimationFrame(() => {
      if (searchTrigger.current?.offsetParent) searchTrigger.current.focus()
      else searchInput.current?.blur()
    })
  }
  // "/" (or Ctrl+K) puts the focus in the search from anywhere but a field, as on most sites with one search.
  const onShortcut = useEffectEvent(openSearch)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]")
      const slash = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey
      const command = event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)
      if ((!slash && !command) || (typing && !command) || event.defaultPrevented) return
      event.preventDefault()
      onShortcut()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  // The main places as tabs in the bar; a phone has them in the bar at the bottom instead.
  const topnav = (
    <nav className="hub-topnav" aria-label={text("Điều hướng chính", "Main navigation")}>
      {destinations.map((item) => (
        <Link
          key={item.to}
          to={item.to === PEOPLE_PLACE_PATH ? lastPeopleList() : item.to}
          aria-current={item.active(listedAt?.split("?")[0] ?? pathname) ? "page" : undefined}
        >
          <GameIcon name={item.icon} size={18} />
          {text(item.label, item.english)}
        </Link>
      ))}
    </nav>
  )
  return (
    <PageBarFrame>
      <div className="hub-shell" data-own-top={(compact && ownTop && !bar && !searchOpen) || undefined}>
        <a href="#main" className="stream-skip">
          {text("Đến nội dung chính", "Skip to content")}
        </a>
        {compact && (bar || ownTop) && !searchOpen ? (
          (bar ?? null)
        ) : (
          <header
            className={`hub-topbar${searchOpen ? " hub-search-open" : ""}${searchOpen && sheetOpen ? " hub-search-sheet-open" : ""}`}
          >
            <div className="hub-topbar-inner">
              <div className="hub-brand-group">
                <Link
                  to="/"
                  className="hub-brand-link"
                  aria-label={text(`${STREAM_SITE_NAME} — Bảng tin`, `${STREAM_SITE_NAME} — Feed`)}
                >
                  <StreamBrand />
                </Link>
                <StreamAppSwitcher wikiUrl={WIKI_URL} />
              </div>
              {!compact && topnav}
              {pageSearch ? (
                <ListSearch search={pageSearch} inputRef={searchInput} onDismiss={closeSearch} />
              ) : (
                <StreamSearch
                  key={`${pathname}:${search}`}
                  inputRef={searchInput}
                  initial={asked}
                  sheet={compact}
                  sheetOpen={searchOpen && sheetOpen}
                  onSheetOpen={(open) => {
                    setSearchOpen(true)
                    setSheetOpen(open)
                  }}
                  onDismiss={closeSearch}
                  onDone={closeSearch}
                />
              )}
              <button
                type="button"
                className="hub-search-close"
                onClick={closeSearch}
                aria-label={text("Đóng tìm kiếm", "Close search")}
              >
                {text("Đóng", "Close")}
              </button>
              <div className="hub-topbar-actions">
                {MUSIC_SHOWN && <MusicButton />}
                {/* On a phone the search and the account are in the bar at the bottom; the bell stays up here. */}
                {compact ? (
                  session.status === "authenticated" && <NotificationBell />
                ) : (
                  <>
                    <button
                      ref={searchTrigger}
                      type="button"
                      className="hub-icon-button hub-search-link"
                      aria-label={text("Mở tìm kiếm", "Open search")}
                      aria-expanded={searchOpen}
                      aria-controls="stream-global-search"
                      onClick={openSearch}
                    >
                      <StreamIcon name="search" size={18} />
                    </button>
                    <CommunitySessionButton />
                  </>
                )}
              </div>
            </div>
          </header>
        )}
        <main id="main" className="hub-body" tabIndex={-1}>
          {lead}
          <div
            className={aside ? "hub-content hub-content-split" : "hub-content"}
            data-aside={asideWide ? "wide" : undefined}
          >
            <div className="hub-main">{children}</div>
            {aside && (
              <aside className="hub-aside" aria-label={text("Gợi ý và tài khoản", "Suggestions and account")}>
                {aside}
              </aside>
            )}
          </div>
        </main>
        <StreamFooter />
        {compact && !roomWhole && (
          <StreamPhoneDock searching={searchOpen && sheetOpen} onSearch={openSearch} listedAt={listedAt} />
        )}
        <SignInDialog />
      </div>
    </PageBarFrame>
  )
}
