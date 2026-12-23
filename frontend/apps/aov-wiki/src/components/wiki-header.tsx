import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { Link, useLocation, useNavigate } from "react-router"
import { cn } from "@aov/ui/lib/utils"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import { PublicAppOptionBody, PublicAppWordmark } from "@aov/ui/components/public-app-brand"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTitle,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { PublicPreferencesDrawer } from "@aov/ui/components/public-preferences-drawer"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useScrollTuck } from "@aov/ui/hooks/use-scroll-tuck"
import { SITE_NAME } from "../lib/seo/page-meta"
import "./wiki-header.css"
import { useWikiContext, wikiText, useWikiText } from "../context/wiki-context"
import { WikiPreferenceControls } from "../context/wiki-preferences"
import { WikiIcon } from "./wiki-icon"
import { WikiSearch } from "./search/wiki-search"
import { useAddressSearch, useSearchShortcut } from "./search/search-entry-points"
import { WikiAccountMenu } from "./wiki-account"
import { WikiUserMenu } from "./wiki-user-menu"
import { useWikiAccountPreferences } from "../lib/wiki-auth"
import { WikiShareButton } from "./wiki-share-button"
import { useHeaderTitle } from "./wiki-header-title"

type IconName = "chevron" | "check" | "chevronRight"

function Icon({ name, className }: { name: IconName; className?: string }) {
  return <WikiIcon name={name} className={cn("size-5 shrink-0", className)} />
}

const WIKI_LOGO_URL = "/images/mole-logo-v4-160.png"
const STREAM_URL = publicSiteUrl(import.meta.env.VITE_STREAM_URL, 5174, window.location.origin)

type Section = {
  id: "wiki" | "stream"
  product: "Wiki" | "Stream"
  label: string
  description: string
  image: string
  href: string
}

/** The two public apps; the switcher beside the wordmark moves between them. */
const SECTIONS: Section[] = [
  {
    id: "wiki",
    product: "Wiki",
    label: SITE_NAME,
    description: "Tra cứu thông tin game",
    image: WIKI_LOGO_URL,
    href: "/",
  },
  {
    id: "stream",
    product: "Stream",
    label: "AOV Stream",
    description: "Giải đấu, cộng đồng người chơi",
    image: "/icons/stream-owl.svg",
    href: STREAM_URL,
  },
]
const CURRENT_SECTION = "wiki"

function SectionItemBody({ section }: { section: Section }) {
  const { locale } = useWikiContext()
  return (
    <PublicAppOptionBody
      product={section.product}
      image={section.image}
      description={wikiText(
        locale,
        section.description,
        section.id === "wiki" ? "Look up game information" : "Tournaments and the player community",
      )}
      current={section.id === CURRENT_SECTION}
      currentLabel={wikiText(locale, "Đang xem", "Current")}
    />
  )
}

/** Area switcher beside the wordmark. The compact layout has this list in the "more" sheet. */
function SectionSelector() {
  const { link } = useWikiContext()
  const t = useWikiText()
  const current = SECTIONS.find((s) => s.id === CURRENT_SECTION)!
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className="public-app-trigger wiki-app-switcher"
        data-product="wiki"
        aria-label={`${t("Chọn ứng dụng", "Choose application")} — ${current.label}`}
      >
        <PublicAppWordmark product="Wiki" className="wiki-header-wordmark" />
        <span className="public-app-chevron">
          <Icon name="chevron" />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        alignOffset={-42}
        sideOffset={10}
        className="public-app-theme public-app-menu"
        drawerTitle={t("Chọn ứng dụng", "Choose application")}
        data-appearance="wiki"
      >
        <DropdownMenuTitle className="public-app-menu-title">
          {t("Chọn ứng dụng", "Choose application")}
        </DropdownMenuTitle>
        {SECTIONS.map((s) => {
          const selected = s.id === CURRENT_SECTION
          return (
            <DropdownMenuItem
              key={s.id}
              className="public-app-option"
              data-product={s.id}
              data-current={selected || undefined}
              asChild
            >
              <a href={selected ? link(s.href) : s.href} aria-current={selected ? "true" : undefined}>
                <SectionItemBody section={s} />
              </a>
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Writes scroll progress (0 at the top, 1 after `distance` px) to the `--header-solid` CSS variable
 * of the element. Set directly on the element so scrolling never re-renders React.
 */
function useScrollProgressVar(ref: RefObject<HTMLElement | null>, distance: number) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Scroll events already fire at most once per frame, and setting one CSS variable is cheap.
    const update = () =>
      el.style.setProperty("--header-solid", String(Math.max(0, Math.min(1, window.scrollY / distance))))
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [ref, distance])
}

/** Whether a menu or sheet opened from the bar is open: the button that opened it reads aria-expanded="true". */
function useOpenMenu(bar: RefObject<HTMLElement | null>, shows: unknown) {
  const [open, setOpen] = useState(false)
  // `shows` names which row the bar draws (the search or the buttons), so the new row is the one watched.
  useEffect(() => {
    const element = bar.current
    if (!element) return
    const read = () => setOpen(element.querySelector('[aria-expanded="true"]') !== null)
    read()
    const watch = new MutationObserver(read)
    watch.observe(element, { subtree: true, childList: true, attributeFilter: ["aria-expanded"] })
    return () => watch.disconnect()
  }, [bar, shows])
  return open
}

/**
 * Whether the reader moved into the bar with the keyboard: the bar then stays, with the bars pinned under it. Read here
 * rather than with `:has(:focus-visible)` in the stylesheet: a :has() ahead of the bars it moved made every change the
 * page's :has() rules watch restyle the whole page.
 */
function useKeyboardFocus(bar: RefObject<HTMLElement | null>, shows: unknown) {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    const element = bar.current
    if (!element) return
    const read = () => {
      const focused = document.activeElement
      setHeld(focused instanceof Element && element.contains(focused) && focused.matches(":focus-visible"))
    }
    read()
    // focusout fires before the focus lands elsewhere: read once it has.
    const later = () => queueMicrotask(read)
    element.addEventListener("focusin", read)
    element.addEventListener("focusout", later)
    return () => {
      element.removeEventListener("focusin", read)
      element.removeEventListener("focusout", later)
    }
  }, [bar, shows])
  return held
}

/** The motion of the header tucking away, as --wiki-tuck-motion writes it for the header itself (wiki-header.css). */
const TUCK_MOTION: KeyframeAnimationOptions = { duration: 220, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }
const followerMotions = new WeakMap<Element, Animation>()

/**
 * Turns the header's state and carries the bars pinned under it (marked `data-under-header`) to their new line by
 * sliding them there. Their line, --wiki-sticky-top, changes at once; each bar that it moved then starts from where it
 * was drawn and slides home on the compositor. Animating `top` instead made the browser lay out the whole page in every
 * frame of the move and drew the pinned bars a frame behind the scroll, so they shook while the header came and went.
 */
function turnHeader(tucked: boolean) {
  const root = document.documentElement
  if (root.hasAttribute("data-wiki-header-tucked") === tucked) return
  const followers = Array.from(document.querySelectorAll<HTMLElement>("[data-under-header]"))
  // Where each bar is drawn now, a slide still under way included: the new slide picks up from there.
  const drawn = followers.map((bar) => bar.getBoundingClientRect().top)
  for (const bar of followers) followerMotions.get(bar)?.cancel()
  root.toggleAttribute("data-wiki-header-tucked", tucked)
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
  followers.forEach((bar, index) => {
    const shift = drawn[index]! - bar.getBoundingClientRect().top
    if (Math.abs(shift) < 1) return
    const slide = bar.animate([{ transform: `translateY(${shift}px)` }, { transform: "translateY(0)" }], {
      ...TUCK_MOTION,
      composite: "add",
    })
    followerMotions.set(bar, slide)
  })
}

/**
 * Tucks the compact bar away while the reader scrolls down a page and brings it back on the way up, together with the
 * phone bar at the bottom (they share one reading of the scroll). It stays while the search is open, a menu opened
 * from it is or the keyboard is in it, and typing in the page does not move it. The page's root carries the state, so the bars pinned under it
 * (a list's filters, a page's tabs) take its place at the top of the screen: they stick at --wiki-sticky-top
 * (wiki-header.css) and slide there with it (`turnHeader`).
 */
function useHeaderTuck(bar: RefObject<HTMLElement | null>, searching: boolean) {
  const menuOpen = useOpenMenu(bar, searching)
  const keyboard = useKeyboardFocus(bar, searching)
  const tucked = useScrollTuck(!searching && !menuOpen && !keyboard, { whileTyping: false })
  useLayoutEffect(() => {
    turnHeader(tucked)
  }, [tucked])
  useLayoutEffect(() => () => document.documentElement.removeAttribute("data-wiki-header-tucked"), [])
}

/** The compact layout's sheet for what is not about the wiki's contents: account, the other app and settings. */
function MoreMenu() {
  const { link, locale } = useWikiContext()
  const t = useWikiText()

  return (
    <PublicPreferencesDrawer
      product="wiki"
      locale={locale}
      trigger={
        <button type="button" className="wiki-compact-button" aria-label={t("Thêm", "More")}>
          <WikiIcon name="dots" />
        </button>
      }
    >
      <WikiAccountMenu />
      <div className="public-preferences-label">{t("Chọn ứng dụng", "Choose application")}</div>
      <nav
        aria-label={t("Chọn ứng dụng", "Choose application")}
        className="public-preferences-apps"
        data-appearance="wiki"
      >
        {SECTIONS.map((s) => {
          const selected = s.id === CURRENT_SECTION
          return (
            <a
              key={s.id}
              href={selected ? link(s.href) : s.href}
              className="public-preferences-app"
              data-product={s.id}
              data-current={selected || undefined}
              aria-current={selected ? "true" : undefined}
            >
              <img src={s.image} alt="" width={32} height={32} />
              <span>
                <strong>AOV {s.product}</strong>
                <small>
                  {selected ? wikiText(locale, "Đang xem", "Current") : wikiText(locale, "Mở ứng dụng", "Open app")}
                </small>
              </span>
              <Icon name={selected ? "check" : "chevronRight"} className="public-preferences-app-status" />
            </a>
          )
        })}
      </nav>
      <div className="public-preferences-label">{wikiText(locale, "Cài đặt", "Settings")}</div>
      <WikiPreferenceControls />
    </PublicPreferencesDrawer>
  )
}

interface WikiHeaderProps {
  variant?: "home" | "library" | "hero"
  pageTitle?: string
  /** The compact title names the page (its h1) unless the page below it is one item of the section with its own h1. */
  pageTitleIsHeading?: boolean
  /**
   * Makes the compact bar that of a page of its own, below a section: a way back instead of the way home, and only a
   * "more" menu for the page on the right. The way back returns to the page before when the reader came from inside the
   * Wiki, otherwise it leads here.
   */
  backTo?: string
  /** Fills the compact bar from the first pixel, for a page with no artwork under it. */
  solid?: boolean
  /** Leaves the compact bar clear over a scene at the top of the page; it turns solid as the page scrolls. */
  clear?: boolean
  /** The home page itself: the compact bar has no way home on its left, only the wordmark in the middle. */
  home?: boolean
  /** What the compact bar shows in its middle in place of a title, such as the hero once its name scrolls away. */
  centre?: ReactNode
}

/**
 * One row: the way home, where you are, then the sheet with everything that is not about the wiki's contents. The
 * search and the sections are in the phone bar at the bottom (wiki-phone-dock.tsx). A page of its own has the way back,
 * where you are and its own menu only. The row tucks away while the reader scrolls down (`useHeaderTuck`).
 */
function WikiHeaderCompact({
  variant = "home",
  pageTitle,
  pageTitleIsHeading = true,
  backTo,
  solid = false,
  clear = false,
  home = false,
  centre,
}: WikiHeaderProps) {
  const { href, link, locale } = useWikiContext()
  const t = useWikiText()
  // The open search is an entry of its own in the history, so the system back gesture closes it.
  const location = useLocation()
  const navigate = useNavigate()
  const searchState = location.state as { wikiSearch?: boolean; wikiSearchText?: string } | null
  const searching = Boolean(searchState?.wikiSearch)
  const here = location.pathname + location.search + location.hash
  const openSearch = (text?: string, path = here) =>
    void navigate(path, { state: { wikiSearch: true, wikiSearchText: text } })
  useSearchShortcut(() => openSearch(), !searching && !backTo)
  // A search an older address carries opens the search screen with it, over the page without it.
  useAddressSearch((text, path) => openSearch(text, path), !searching)
  const closeSearch = () =>
    void (location.key === "default" ? navigate(here, { replace: true, state: null }) : navigate(-1))
  const Title = pageTitleIsHeading ? "h1" : "p"
  // Over artwork the row starts clear and darkens during the first 100px of scroll.
  const headerRef = useRef<HTMLElement>(null)
  useScrollProgressVar(headerRef, 100)
  useHeaderTuck(headerRef, searching)
  const lentTitle = useHeaderTitle()
  if (searching)
    return (
      <header ref={headerRef} className="wiki-compact-header" data-variant="library" data-searching>
        {/* A picked result replaces the search's history entry, so back from it returns to the page itself. */}
        <WikiSearch size="sheet" autoFocus replace initialText={searchState?.wikiSearchText} onCancel={closeSearch} />
        <button type="button" className="wiki-compact-cancel" onClick={closeSearch}>
          {wikiText(locale, "Hủy", "Cancel")}
        </button>
      </header>
    )
  return (
    <header
      ref={headerRef}
      className="wiki-compact-header"
      data-variant={variant}
      data-solid={solid || undefined}
      data-clear={clear || undefined}
    >
      {backTo ? (
        <Link
          className="wiki-compact-button"
          to={href(backTo)}
          aria-label={wikiText(locale, "Quay lại", "Back")}
          onClick={(event) => {
            // Back to where the reader was, with its filters and place, when that was a page of the Wiki.
            if (((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0) {
              event.preventDefault()
              void navigate(-1)
            }
          }}
        >
          <WikiIcon name="chevronLeft" size={22} weight="bold" />
        </Link>
      ) : home ? (
        <span />
      ) : (
        <a className="wiki-compact-button" href={link("/")} aria-label={t("Trang chủ", "Home")}>
          <WikiIcon name="house" weight="bold" />
        </a>
      )}
      {pageTitle && lentTitle.lent ? (
        // The page's title, and the name of the list it holds rising in its place once the list's own name has
        // scrolled under the bar; the list keeps its own heading, so the risen name is not read out twice.
        <div className="wiki-compact-title-swap" data-raised={lentTitle.raised || undefined}>
          <Title className="wiki-compact-title">{pageTitle.replace(/^Thư viện\s+/u, "")}</Title>
          <p className="wiki-compact-title wiki-compact-title-lent" aria-hidden="true">
            {lentTitle.lent.text}
            {lentTitle.lent.count && <small>{lentTitle.lent.count}</small>}
          </p>
        </div>
      ) : pageTitle ? (
        <Title className="wiki-compact-title">{pageTitle.replace(/^Thư viện\s+/u, "")}</Title>
      ) : centre ? (
        <div className="wiki-compact-centre">{centre}</div>
      ) : variant === "hero" ? (
        // The hero's name stands large on its artwork just below, so the bar leaves the middle to the picture.
        <span />
      ) : (
        <PublicAppWordmark product="Wiki" size="small" className="wiki-compact-wordmark" />
      )}
      {backTo ? (
        <nav className="wiki-compact-utilities" aria-label={t("Tiện ích", "Utilities")}>
          <WikiShareButton className="wiki-compact-button" size={20} />
        </nav>
      ) : (
        <nav className="wiki-compact-utilities" aria-label={t("Tiện ích", "Utilities")}>
          <MoreMenu />
        </nav>
      )}
    </header>
  )
}

/** The brand, the search and the tools. The sections are on the home page and in the sidebar of every section page. */
function WikiHeaderWide({ variant = "home" }: WikiHeaderProps) {
  const { link } = useWikiContext()
  const t = useWikiText()
  // Hero headers darken over the first 100px of scroll, as they start on top of the artwork.
  const headerRef = useRef<HTMLElement>(null)
  useScrollProgressVar(headerRef, 100)
  return (
    <header ref={headerRef} data-variant={variant} className="wiki-header">
      <div className="wiki-header-inner">
        <div className="public-app-theme wiki-header-brand" data-appearance="wiki">
          <a className="wiki-header-logo" href={link("/")} aria-label={`${SITE_NAME} — ${t("Trang chủ", "Home")}`}>
            <img src={WIKI_LOGO_URL} alt="" width={32} height={32} fetchPriority="high" />
          </a>
          <SectionSelector />
        </div>
        <WikiSearch shortcut />
        <nav className="wiki-header-tools" aria-label={t("Tiện ích", "Utilities")}>
          <WikiShareButton />
          <WikiUserMenu />
        </nav>
      </div>
    </header>
  )
}

export function WikiHeader(props: WikiHeaderProps) {
  useWikiAccountPreferences()
  return usePageLayout() === "compact" ? <WikiHeaderCompact {...props} /> : <WikiHeaderWide {...props} />
}
