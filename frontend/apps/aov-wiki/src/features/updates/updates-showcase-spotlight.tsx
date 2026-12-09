import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { LocalTime } from "@aov/ui/components/local-time"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import type { CSSProperties } from "react"
import { Link } from "react-router"
import { CatalogShowcase } from "../../components/catalog-showcase"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { patchDayLabel } from "../../lib/patch-day-label"
import { sizedImageSources } from "../../lib/sized-image"
import type { ShowcaseStop, StopHero } from "./updates-showcase-stops"
import "./updates-showcase-spotlight.css"

/** How many heroes of the update stand in the scene. */
const CAST = { wide: 7, compact: 5 }

/** Where each card starts below the banner's top, in a pattern that repeats along the row. */
const DROPS = [18, 0, 30, 8, 24, 2, 14]

/**
 * The head of the patch notes as a spotlight on the update in force (the newest one when none is marked): its heroes
 * stand as tall cards across the banner, each with its kind's mark at its feet, and under the title a framed card names
 * the update, its day and how many heroes it changed by kind, and opens it. While its notes load the card has its name
 * and day only.
 */
export function UpdatesSpotlight({ stop, title, count }: { stop?: ShowcaseStop; title: string; count?: string }) {
  const text = useWikiText()
  const { locale, regions, region } = useWikiContext()
  const layout = usePageLayout()
  const zone = regions.find((market) => market.code === region)?.timeZone
  const cast = (stop?.heroes ?? []).filter((hero) => hero.portrait || hero.image).slice(0, CAST[layout])
  const tally = stop?.tally.map(({ kind, count }) => `${count} ${changeKindLabel(kind, locale)}`).join(", ")
  return (
    <CatalogShowcase
      title={title}
      count={count}
      wide={layout === "wide"}
      align="middle"
      tall
      scene={cast.length > 0 && <Cast heroes={cast} />}
    >
      {stop && (
        <Link to={stop.href} className="wiki-updates-spot">
          <span className="wiki-updates-spot-flag" data-current={stop.current || undefined}>
            {stop.current ? text("Đang áp dụng", "Current") : text("Mới nhất", "Latest")}
            {stop.season && <span className="wiki-updates-spot-season">{stop.season}</span>}
          </span>
          <strong className="wiki-updates-spot-name">{stop.release.title || stop.release.code}</strong>
          <LocalTime
            className="wiki-updates-spot-day"
            value={stop.day}
            sourceTimeZone={zone}
            label={(shown) =>
              stop.day
                ? `${patchDayLabel(stop.day, shown)}/${patchDayLabel(stop.day, shown, "year")}`
                : stop.release.code
            }
            fallback={<span className="wiki-updates-spot-day">{stop.release.code}</span>}
          />
          {stop.tally.length > 0 && (
            <span className="wiki-updates-spot-tally" aria-label={tally}>
              <b aria-hidden="true">
                {text(`${stop.total} tướng`, stop.total === 1 ? "1 hero" : `${stop.total} heroes`)}
              </b>
              {stop.tally.map(({ kind, count }) => (
                <span key={kind} className="wiki-updates-spot-kind" aria-hidden="true">
                  <ChangeKindMark kind={kind} size={20} />
                  {count}
                </span>
              ))}
            </span>
          )}
          <span className="wiki-updates-spot-open">
            {text("Xem chi tiết", "Read the notes")}
            <WikiIcon name="chevronRight" size={16} />
          </span>
        </Link>
      )}
    </CatalogShowcase>
  )
}

/** The heroes of the update standing side by side, the last ones nearest the text, fading into mist at their feet. */
function Cast({ heroes }: { heroes: StopHero[] }) {
  return (
    <div className="wiki-updates-spot-cast" data-few={heroes.length < 4 || undefined}>
      {heroes.map((hero, index) => (
        <span
          key={hero.key}
          className="wiki-updates-spot-card"
          style={{ "--drop": `${DROPS[index % DROPS.length]}px`, "--order": index } as CSSProperties}
        >
          <img
            {...sizedImageSources((hero.portrait ?? hero.image)!, 128)}
            alt=""
            loading="eager"
            decoding="async"
            data-head={!hero.portrait || undefined}
          />
          <span className="wiki-updates-spot-card-mark">
            <ChangeKindMark kind={hero.kind} size={22} />
          </span>
        </span>
      ))}
    </div>
  )
}
