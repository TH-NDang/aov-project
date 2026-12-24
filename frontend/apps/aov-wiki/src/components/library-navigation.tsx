import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react"
import { Link } from "react-router"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@aov/ui/components/tooltip"
import { WikiIcon, type WikiIconName } from "./wiki-icon"
import { ChangeKindMark } from "./change-tag"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { useSeasonMarks } from "../lib/season-updates"
import { wikiSections, type WikiSectionKey, SECTION_NAMES } from "../lib/wiki-sections"
import "./library-navigation.css"

/** Matches the width below which `library-navigation.css` narrows the sidebar to its icons. */
const ICONS_ONLY_QUERY = "(max-width: 1179.98px)"

function subscribeToIconsOnly(onChange: () => void) {
  const query = window.matchMedia(ICONS_ONLY_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

/** Whether the sidebar shows only its icons, so each link needs a tooltip with its name. */
function useIconsOnly() {
  return useSyncExternalStore(
    subscribeToIconsOnly,
    () => window.matchMedia(ICONS_ONLY_QUERY).matches,
    () => false,
  )
}

/** Room left past the current tile once it is brought into view, more than the edge that fades takes. */
const CURRENT_MARGIN = 56

/**
 * Scrolls the sidebar, never the page, to the current section when a page opens with its tile out of sight: a short
 * window has no room for every group. The names can take more lines once the typeface arrives, so it looks again then.
 */
function useCurrentInView(active: WikiSectionKey | undefined, sidebar: boolean) {
  const nav = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const box = sidebar && nav.current?.parentElement
    if (!box) return
    let left = false
    const bring = () => {
      const tile = !left && nav.current?.querySelector('[aria-current="page"]')
      if (!tile) return
      const frame = box.getBoundingClientRect()
      const place = tile.getBoundingClientRect()
      const below = place.bottom + CURRENT_MARGIN - frame.bottom
      const above = frame.top - (place.top - CURRENT_MARGIN)
      if (below > 0) box.scrollTop += below
      else if (above > 0) box.scrollTop -= above
    }
    bring()
    void document.fonts.ready.then(bring)
    return () => {
      left = true
    }
  }, [active, sidebar])
  return nav
}

/** What a tooltip says: the section's name, and under it what the season changed or how many versions it holds. */
interface Tip {
  name: string
  line?: ReactNode
}

/** The short word players use for each kind of change, in the tooltip's tally. */
const KIND_WORDS: Record<string, [string, string]> = {
  BUFF: ["tăng", "buff"],
  NERF: ["giảm", "nerf"],
  REWORK: ["làm lại", "rework"],
  FIX: ["sửa lỗi", "fix"],
  RELEASE: ["mới", "new"],
  ADDED: ["mới", "new"],
}

/**
 * Every section of the Wiki in its group, as quiet tiles: each section's mark in a hexagonal socket over its name, two
 * to a row under a muted title; only the current tile takes the gold. `sidebar` is the column beside every section page
 * of the wide layout, which starts with the home page and narrows to its sockets below 1180px; `sheet` is the contents
 * sheet of the compact header, the same tiles three to a row. A section the version in force changed carries a quiet
 * "New" tag on its corner (a small blue dot when only sockets show); its tooltip says what the version changed.
 */
export function LibraryNavigation({
  active,
  onNavigate,
  layout = "sheet",
}: {
  active?: WikiSectionKey
  onNavigate?: () => void
  layout?: "sheet" | "sidebar"
}) {
  const { href, locale } = useWikiContext()
  const t = useWikiText()
  const sidebar = layout === "sidebar"
  const iconsOnly = useIconsOnly() && sidebar
  const { season, patchCount, marks } = useSeasonMarks()
  const nav = useCurrentInView(active, sidebar)

  const entry = (key: string, to: string, icon: WikiIconName, name: string, current = false) => {
    const mark = marks[key as WikiSectionKey]
    const tip: Tip = mark
      ? {
          name,
          line: mark.kinds.length ? (
            <>
              {t(`Bản ${mark.day}:`, `Update ${mark.day}:`)}
              {mark.kinds.map(([kind, count]) => (
                <span key={kind} className="wiki-library-nav-tip-kind">
                  <ChangeKindMark kind={kind} size={14} />
                  {count.toLocaleString(locale)} {t(...(KIND_WORDS[kind] ?? ["chỉnh", "tweak"]))}
                </span>
              ))}
            </>
          ) : (
            t(`Đổi ở bản ${mark.day}`, `Changed in ${mark.day}`)
          ),
        }
      : key === "updates" && patchCount
        ? {
            name,
            line: season
              ? t(`Mùa ${season} có ${patchCount} bản`, `${patchCount} updates in season ${season}`)
              : t(`${patchCount} bản trong mùa này`, `${patchCount} updates this season`),
          }
        : { name }
    return (
      <NamedLink key={key} tip={tip} tooltip={sidebar && (iconsOnly || Boolean(tip.line))}>
        <Link
          to={to}
          onClick={onNavigate}
          className="wiki-library-nav-link"
          aria-current={current ? "page" : undefined}
        >
          <span className="wiki-library-nav-socket">
            <WikiIcon name={icon} size={22} />
          </span>
          <span className="wiki-library-nav-name">{name}</span>
          {mark && (
            <span className="wiki-library-nav-tag">
              <span className="sr-only">: </span>
              {t("Mới", "New")}
            </span>
          )}
        </Link>
      </NamedLink>
    )
  }

  const groups = (
    <>
      {sidebar && (
        <div className="wiki-library-nav-group" data-group="home">
          {entry("home", href("/"), "home", t("Trang chủ", "Home"))}
        </div>
      )}
      {(["characters", "warehouse", "play", "news"] as const).map((group) => (
        <div className="wiki-library-nav-group" key={group}>
          <h3>{t(...SECTION_NAMES[group]!)}</h3>
          {wikiSections
            .filter((section) => section.group === group)
            .map((section) =>
              entry(
                section.key,
                href(section.path),
                section.icon,
                t(...SECTION_NAMES[section.key]!),
                active === section.key,
              ),
            )}
        </div>
      ))}
    </>
  )

  return (
    <TooltipProvider delayDuration={150}>
      <nav
        ref={nav}
        className="wiki-library-navigation"
        data-layout={layout}
        aria-label={sidebar ? t("Các mục của Wiki", "Wiki sections") : t("Mục lục", "Contents")}
      >
        {groups}
      </nav>
    </TooltipProvider>
  )
}

/**
 * Wraps a link in a tooltip when it needs one: a small dark card beside the item, the name in bold and, under it, what
 * the season changed. Shown on hover and on keyboard focus.
 */
function NamedLink({ tip, tooltip, children }: { tip: Tip; tooltip: boolean; children: ReactNode }) {
  if (!tooltip) return children
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10} collisionPadding={12} className="wiki-library-nav-tooltip">
        <span className="wiki-library-nav-tip">
          <strong>{tip.name}</strong>
          {tip.line && <span className="wiki-library-nav-tip-line">{tip.line}</span>}
        </span>
      </TooltipContent>
    </Tooltip>
  )
}
