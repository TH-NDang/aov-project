import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { Link, useNavigate, useNavigationType } from "react-router"
import { Sheet, SheetContent, SheetTitle } from "@aov/ui/components/sheet"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { NoGlances } from "../../../components/no-glances"
import type { Step } from "../../../components/place-trail"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { heroByKey } from "../../../lib/game-feed"
import { namesOf } from "../../../lib/question-words"
import { shortCompetitionName } from "../../../lib/season-name"
import { inStatistics, statsPanel } from "../../../lib/statistics-routes"
import { addressBefore, useWayBackThrough } from "../../../lib/use-way-up"
import { NoHeroGlances } from "./hero-glances"
import type { StatsData } from "./stats-data"
import { BansUnknown } from "./stats-parts"
import "./stats-panel.css"

/** What a panel shows: its name, the ones before and after it, the way back inside it, and its body. */
export type PanelPage = {
  /** Tells one page from another, so a new one opens at its top. */
  key: string
  title: string
  /** Shown as the panel's heading; a hero or a team names itself in its own head. */
  titled?: boolean
  before?: Step | null
  after?: Step | null
  /** A list opened inside the page leads back to it. */
  back?: Step | null
  body: ReactNode
}

/** Whether two addresses name the same place, whatever the order of their keys. */
function sameAddress(a: string, b: string) {
  const [pathA, queryA = ""] = a.split("#")[0]!.split("?")
  const [pathB, queryB = ""] = b.split("#")[0]!.split("?")
  const sorted = (query: string) => [...new URLSearchParams(query)].map(([key, value]) => `${key}=${value}`).sort()
  return pathA === pathB && sorted(queryA).join("&") === sorted(queryB).join("&")
}

/** The panel an address of these statistics opens, by its name, or null where it opens none. */
function panelAt(data: StatsData, address: string | null, text: (vi: string, en: string) => string) {
  if (!address || !inStatistics(address, data.view.id)) return null
  const params = new URLSearchParams(address.split("#")[0]!.split("?")[1] ?? "")
  const panel = statsPanel(params)
  if (panel === "heroes") return text("Tướng", "Heroes")
  if (panel === "hero") return heroByKey(data.whole, params.get("hero"))?.name ?? null
  if (panel === "player") return namesOf(data.view, text).player(params.get("profile")!)
  if (panel === "team") return namesOf(data.view, text).team(params.get("club")!)
  if (panel === "players") return text("Tuyển thủ", "Players")
  if (panel === "clubs") return text("Các đội", "Teams")
  if (panel === "mvps") return "MVP"
  if (panel === "found") return text("Các ván", "Games")
  return panel === "games" ? text("Tìm ván", "Find games") : null
}

/**
 * Every hero, a hero, every player, a team, the search of the games, the games a link names or every MVP over the statistics, which stay as the reader left them: a
 * panel from the right on a wide screen, with the statistics dimmed behind it; a page over them on a phone, with "‹" at
 * its top. Its head steps to the ones before and after, and back to the panel it was opened from, which comes back
 * scrolled where the reader left it. Closing it goes back to the statistics behind, through the panels opened on the
 * way. Only the panel scrolls while it is open; on a phone its faces and names lead straight to their hero or page,
 * with no sheet over it.
 */
export function StatsPanel({ data, page, behind }: { data: StatsData; page: PanelPage | null; behind: string }) {
  const { text, eventName } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const navigate = useNavigate()
  const wayBack = useWayBackThrough()
  // The page stays drawn while the panel slides away.
  const [last, setLast] = useState(page)
  if (page && page.key !== last?.key) setLast(page)
  const shown = page ?? last
  // Where each page of the panel was left, for the way back to it; a page opened afresh starts at its top.
  const scrolls = useRef(new Map<string, number>())
  const returning = useNavigationType() === "POP"
  useEffect(() => {
    if (!page) scrolls.current.clear()
  }, [page])
  const key = shown?.key
  const body = useCallback(
    (node: HTMLDivElement | null) => {
      if (node && key) node.scrollTop = returning ? (scrolls.current.get(key) ?? 0) : 0
    },
    // Only a new page is scrolled, not the same one drawn again.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `returning` is read when the page changes
    [key],
  )
  const close = () =>
    (
      wayBack(
        (address) => sameAddress(address, behind),
        (address) => panelAt(data, address, text) !== null,
      ) ?? (() => void navigate(behind, { replace: true, preventScrollReset: true }))
    )()
  // The panel this one was opened from, which Back comes back to.
  const from = page ? panelAt(data, addressBefore(), text) : null
  const place = text(
    `Thống kê ${eventName(shortCompetitionName(data.view))}`,
    `${eventName(shortCompetitionName(data.view))} statistics`,
  )
  const step = (to: Step, forward: boolean) => (
    <Link
      className="tn-panel-step"
      to={to.to}
      replace
      rel={forward ? "next" : "prev"}
      aria-label={
        forward ? text(`Sau: ${to.name}`, `Next: ${to.name}`) : text(`Trước: ${to.name}`, `Previous: ${to.name}`)
      }
    >
      {!forward && <StreamIcon name="chevronLeft" size={16} />}
      <span>{to.name}</span>
      {forward && <StreamIcon name="chevronRight" size={16} />}
    </Link>
  )
  const backTo = (name: string, go: () => void) => (
    <button type="button" className="tn-panel-back" onClick={go}>
      <StreamIcon name="chevronLeft" size={16} />
      <span>{name}</span>
    </button>
  )
  return (
    <Sheet open={!!page} onOpenChange={(open) => !open && close()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="tn-panel"
        aria-describedby={undefined}
        // The panel takes the focus itself, so its first button opens without a ring round it; Tab goes on from it.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement).focus({ preventScroll: true })
        }}
      >
        {shown && (
          <>
            <header className="tn-panel-head">
              {compact ? (
                <>
                  <button
                    type="button"
                    className="tn-panel-up"
                    onClick={
                      shown.back
                        ? () => void navigate(shown.back!.to, { replace: true })
                        : from
                          ? () => void navigate(-1)
                          : close
                    }
                    aria-label={shown.back?.name ?? from ?? text("Về Thống kê", "Back to the statistics")}
                  >
                    <StreamIcon name="chevronLeft" size={22} />
                  </button>
                  <div className="tn-panel-name">
                    <SheetTitle>{shown.title}</SheetTitle>
                    <small>{place}</small>
                  </div>
                  {!shown.back && shown.after && step(shown.after, true)}
                </>
              ) : (
                <>
                  {shown.back
                    ? backTo(shown.back.name, () => void navigate(shown.back!.to, { replace: true }))
                    : from && backTo(from, () => void navigate(-1))}
                  <SheetTitle className={shown.titled ? "tn-panel-title" : "sr-only"}>{shown.title}</SheetTitle>
                  {!shown.titled && <span className="tn-panel-place">{place}</span>}
                  {!shown.back && (shown.before || shown.after) && (
                    <nav className="tn-panel-steps" aria-label={text("Trước và sau", "Before and after")}>
                      {shown.before && step(shown.before, false)}
                      {shown.after && step(shown.after, true)}
                    </nav>
                  )}
                  <button type="button" className="tn-panel-close" onClick={close} aria-label={text("Đóng", "Close")}>
                    <StreamIcon name="close" size={18} />
                  </button>
                </>
              )}
            </header>
            <div
              key={shown.key}
              ref={body}
              className="tn-panel-body"
              onScroll={(event) => scrolls.current.set(shown.key, event.currentTarget.scrollTop)}
            >
              <BansUnknown data={data} />
              {compact ? (
                <NoHeroGlances>
                  <NoGlances>{shown.body}</NoGlances>
                </NoHeroGlances>
              ) : (
                shown.body
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
