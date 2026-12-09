import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { LocalTime } from "@aov/ui/components/local-time"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import type { CSSProperties } from "react"
import { Link } from "react-router"
import { CatalogShowcase } from "../../components/catalog-showcase"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { patchDayLabel } from "../../lib/patch-day-label"
import type { ShowcaseStop, StopHero } from "./updates-showcase-stops"
import "./updates-showcase-pulse.css"

/** How many faces a side of a column holds before it counts the rest: two rows of three, or one file of three. */
const STACK = { wide: 6, compact: 3 }

/** The kinds that stand over the line and under it; every other kind is counted at the column's foot. */
const ABOVE = "BUFF"
const BELOW = "NERF"

/**
 * The head of the patch notes as the pulse of the balance: each of the latest updates is a column across a grey line,
 * oldest on the left, its day on the line. The heroes it made stronger stack up over the line and the heroes it made
 * weaker hang under it, so a season's swings read at a glance; the other kinds (reworks, new heroes, fixes) are a mark
 * and a number at the column's foot. The update in force stands in a faint light. Each column opens its update. On
 * wide screens the columns run under the title across the whole banner, the faces three abreast; on phones they fill
 * the width under the count, one face abreast.
 */
export function UpdatesPulse({ stops, title, count }: { stops: ShowcaseStop[]; title: string; count?: string }) {
  const layout = usePageLayout()
  const columns = stops.length > 0 && <Columns stops={stops} stack={STACK[layout]} />
  return (
    <CatalogShowcase
      title={title}
      count={count}
      wide={layout === "wide"}
      align="top"
      tall
      stage={layout === "wide" ? columns : undefined}
    >
      {layout === "wide" ? undefined : columns}
    </CatalogShowcase>
  )
}

function Columns({ stops, stack }: { stops: ShowcaseStop[]; stack: number }) {
  const text = useWikiText()
  const { locale, regions, region } = useWikiContext()
  const zone = regions.find((market) => market.code === region)?.timeZone
  return (
    <div className="wiki-updates-pulse">
      <span className="wiki-updates-pulse-axis" aria-hidden="true">
        <span>
          <ChangeKindMark kind={ABOVE} size={18} />
          <span className="wiki-updates-pulse-axis-word">{changeKindLabel(ABOVE, locale)}</span>
        </span>
        <span>
          <ChangeKindMark kind={BELOW} size={18} />
          <span className="wiki-updates-pulse-axis-word">{changeKindLabel(BELOW, locale)}</span>
        </span>
      </span>
      <ol aria-label={text("Các bản cập nhật gần đây", "Recent updates")}>
        {stops.map((stop, index) => {
          const above = stop.heroes.filter((hero) => hero.kind === ABOVE)
          const below = stop.heroes.filter((hero) => hero.kind === BELOW)
          const rest = stop.tally.filter(({ kind }) => kind !== ABOVE && kind !== BELOW)
          const tally = stop.tally.map(({ kind, count }) => `${count} ${changeKindLabel(kind, locale)}`).join(", ")
          return (
            <li key={stop.release.id} style={{ "--order": index } as CSSProperties}>
              <Link
                to={stop.href}
                className="wiki-updates-pulse-column"
                data-current={stop.current || undefined}
                aria-label={[
                  stop.release.title || stop.release.code,
                  stop.current && text("Đang áp dụng", "Current"),
                  tally,
                ]
                  .filter(Boolean)
                  .join(". ")}
              >
                <Stack heroes={above} limit={stack} side="above" />
                <span className="wiki-updates-pulse-line">
                  <LocalTime
                    className="wiki-updates-pulse-day"
                    value={stop.day}
                    sourceTimeZone={zone}
                    label={(shown) => (stop.day ? patchDayLabel(stop.day, shown) : stop.release.code)}
                    fallback={<span className="wiki-updates-pulse-day">{stop.release.code}</span>}
                  />
                </span>
                <Stack heroes={below} limit={stack} side="below" />
                <span className="wiki-updates-pulse-rest" aria-hidden="true">
                  {rest.map(({ kind, count }) => (
                    <span key={kind}>
                      <ChangeKindMark kind={kind} size={16} />
                      {count}
                    </span>
                  ))}
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** The faces of one side of a column, nearest the line first, then how many more. */
function Stack({ heroes, limit, side }: { heroes: StopHero[]; limit: number; side: "above" | "below" }) {
  const shown = heroes.length > limit ? heroes.slice(0, limit - 1) : heroes
  return (
    <span className="wiki-updates-pulse-stack" data-side={side} aria-hidden="true">
      {shown.map((hero) => (
        <span key={hero.key} className="wiki-updates-pulse-face">
          {hero.image && <WikiImage className="wiki-updates-pulse-picture" frameWidth={40} src={hero.image} alt="" />}
        </span>
      ))}
      {heroes.length > shown.length && (
        <span className="wiki-updates-pulse-face" data-more>
          +{heroes.length - shown.length}
        </span>
      )}
    </span>
  )
}
