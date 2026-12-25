import { useLayoutEffect, useRef } from "react"
import { Link, useLocation } from "react-router"
import { activeNavPage, activeNavTab, navPageFor, type NavTab } from "@/app/nav"
import { useSession } from "@/app/auth/auth-gate"
import { formatNumber } from "@/lib/text"
import "./page-tabs.css"

/**
 * The page made of parts whose part is being read, as this reader may open it, or null on every other page. An entry
 * opened beside its list names the part it is `within`.
 */
export function usePageTabs(within?: string) {
  const location = useLocation()
  const { pathname, search } = within ? { pathname: within, search: "" } : location
  const { actor } = useSession()
  const page = activeNavPage(pathname)
  const shown = page && navPageFor(page, actor?.capabilities ?? [])
  const active = shown && activeNavTab(shown, pathname, search)
  return active && shown.tabs ? { title: shown.title, tabs: shown.tabs, active } : null
}

/** The parts of one page. They are links, so each keeps its own address, its filters and its place in the history. */
export function PageTabs({
  title,
  tabs,
  active,
  counts,
}: {
  title: string
  tabs: readonly Pick<NavTab, "title" | "to">[]
  active: Pick<NavTab, "to">
  /** How many entries a part holds, by its address. */
  counts?: Record<string, number | undefined>
}) {
  const strip = useRef<HTMLElement>(null)
  // On a narrow screen the strip scrolls sideways; the open part is brought into view without moving the page.
  useLayoutEffect(() => {
    const element = strip.current
    const link = element?.querySelector<HTMLElement>('[aria-current="page"]')
    if (element && link) element.scrollLeft = link.offsetLeft - (element.clientWidth - link.offsetWidth) / 2
  }, [active.to])
  return (
    <nav ref={strip} aria-label={title} className="ptb">
      {tabs.map((tab) => (
        <Link key={tab.to} to={tab.to} className="ptb-tab" aria-current={tab.to === active.to ? "page" : undefined}>
          {tab.title}
          {counts?.[tab.to] !== undefined && <span className="ptb-count">{formatNumber(counts[tab.to]!)}</span>}
        </Link>
      ))}
    </nav>
  )
}
