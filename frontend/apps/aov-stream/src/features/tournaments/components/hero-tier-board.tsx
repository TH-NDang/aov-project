import { useMemo } from "react"
import { Link } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { tierHelp, tierRows, tiersHref } from "../../../lib/hero-tiers"
import { TierRows } from "./hero-tier-parts"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./hero-tier-board.css"

/** The tiers the statistics show, and the most heroes of one of them, in one line on a computer. */
const TIERS = 2
const HEROES = 11

/**
 * The strongest heroes of a competition: its two highest tiers, each kept to one line, and the way to the whole list of
 * tiers on a page of its own.
 */
export function HeroTierBoard({ data }: { data: StatsData }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const rows = useMemo(
    () =>
      tierRows(data)
        .filter(({ heroes }) => heroes.length > 0)
        .slice(0, TIERS),
    [data],
  )
  if (!rows.length) return null
  const all = tiersHref(data.view.id)
  return (
    <Section
      rank="part"
      title={text("Bảng tier", "Tier list")}
      help={tierHelp(text)}
      control={
        <Link to={all}>
          {text("Đủ T0 đến T4", "All of T0 to T4")}
          <StreamIcon name="chevronRight" size={15} />
        </Link>
      }
    >
      <TierRows
        slide
        board={{ data }}
        rows={rows.map(({ tier, heroes }) => ({
          // A phone slides through all of them; on a computer the last place says how many more there are.
          row: { tier, heroes: compact || heroes.length <= HEROES ? heroes : heroes.slice(0, HEROES - 1) },
          count: heroes.length,
        }))}
        rest={(row, count) => (
          <Link className="tn-tier-more" to={all}>
            <b>+{count - row.heroes.length}</b>
            <span>{text("tướng", "heroes")}</span>
          </Link>
        )}
      />
    </Section>
  )
}
