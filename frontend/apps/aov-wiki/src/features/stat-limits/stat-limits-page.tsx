import { useEffect, type ReactNode } from "react"
import { useLocation } from "react-router"
import { isCalendarDate } from "@aov/ui/lib/time-zone"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { CatalogHeading } from "../../layout/catalog-heading"
import { patchDayLabel } from "../../lib/patch-day-label"
import { HERO_RULES } from "../../lib/stat-limits/hero-rules"
import { STAT_LIMITS, TRIED_DAY, TRIED_VERSION } from "../../lib/stat-limits/stat-limits"
import { STAT_SUMS } from "../../lib/stat-limits/stat-sums"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import { HeroRuleList } from "./hero-rule-list"
import { LimitBoard } from "./limit-board"
import { LimitCatalogContext, useLimitCatalogQuery } from "./limit-words"
import { SharedPassiveList } from "./shared-passive-list"
import { StatSumList } from "./stat-sum-list"
import "./stat-limits-page.css"

/** When the figures were tried, and whether a newer version has come out since. */
function useTriedLine() {
  const text = useWikiText()
  const { options } = useWikiContext()
  const day = (value: string) => patchDayLabel(value, "UTC")
  const tried = `${day(TRIED_DAY)}/${patchDayLabel(TRIED_DAY, "UTC", "year")}`
  // A version is named by the day it came out.
  const current = options?.patches.find((patch) => patch.isCurrent)?.code
  const newer = isCalendarDate(current) && current > TRIED_VERSION ? day(current) : undefined
  return newer
    ? text(
        `Thử trong Thao trường ngày ${tried}, bản ${day(TRIED_VERSION)}. Chưa thử lại ở bản ${newer}.`,
        `Tried in training mode on ${tried}, version ${day(TRIED_VERSION)}. Not tried again in version ${newer}.`,
      )
    : text(
        `Thử trong Thao trường ngày ${tried}, bản ${day(TRIED_VERSION)}.`,
        `Tried in training mode on ${tried}, version ${day(TRIED_VERSION)}.`,
      )
}

/**
 * How far every stat goes, what is lost past it, how the same stat from several places adds up, and the heroes it works
 * differently for (ADR-112). The figures are in the code, each tried in the game; the items that share a passive are
 * read from today's shop.
 */
export function StatLimitsPage() {
  const text = useWikiText()
  const { hash } = useLocation()
  const tried = useTriedLine()
  const { catalog, failed, retry } = useLimitCatalogQuery()
  const target = hash ? decodeURIComponent(hash.slice(1)) : undefined
  const ready = !!catalog
  useEffect(() => {
    if (!target || !ready) return
    // The app returns to the top of the page on every new address after this runs; the row is shown once it has.
    const frame = requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: "center" }))
    return () => cancelAnimationFrame(frame)
  }, [target, ready])

  const page = (children: ReactNode) => (
    <div className="wiki-limits">
      <CatalogHeading title={text(...SECTION_NAMES.statLimits!)} lead={tried} />
      <p className="wiki-limits-tried">{tried}</p>
      {children}
    </div>
  )
  if (failed)
    return page(
      <div className="wiki-limits-state wiki-mascot-state" role="status">
        <h2>{text("Chưa tải được trang này", "Could not load this page")}</h2>
        <button type="button" onClick={retry}>
          {text("Thử lại", "Retry")}
        </button>
      </div>,
    )
  if (!catalog)
    return page(
      <div className="wiki-limits-waiting" role="status">
        <span className="sr-only">{text("Đang tải…", "Loading…")}</span>
        {Array.from({ length: 6 }, (_, at) => (
          <span key={at} className="wiki-skeleton wiki-limits-waiting-row" />
        ))}
      </div>,
    )
  return page(
    <LimitCatalogContext value={catalog}>
      <section>
        <h2 className="sr-only">{text("Mức tối đa", "The limits")}</h2>
        <LimitBoard limits={STAT_LIMITS} target={target} />
      </section>
      <section>
        <h2>{text("Cộng dồn thế nào", "How they add up")}</h2>
        <StatSumList sums={STAT_SUMS} target={target} />
      </section>
      <section>
        <h2>{text("Nội tại trùng tên", "Passives of the same name")}</h2>
        <p>
          {text(
            "Mua hai món cùng nhóm thì chỉ món mạnh hơn có tác dụng.",
            "Of two items in a group, only the stronger one works.",
          )}
        </p>
        <SharedPassiveList />
      </section>
      <section>
        <h2>{text("Tướng có luật riêng", "Heroes with their own rules")}</h2>
        <HeroRuleList rules={HERO_RULES} />
      </section>
    </LimitCatalogContext>,
  )
}
