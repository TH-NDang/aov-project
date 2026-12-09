import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { LocalTime } from "@aov/ui/components/local-time"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Fragment, useLayoutEffect, useRef, type CSSProperties } from "react"
import { Link } from "react-router"
import { CatalogShowcase } from "../../components/catalog-showcase"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { patchDayLabel } from "../../lib/patch-day-label"
import { sizedImageSources } from "../../lib/sized-image"
import type { ShowcaseStop } from "./updates-showcase-stops"
import "./updates-showcase-road.css"

/** How many kinds a stop counts over its medal before the rest are left to the update's page. */
const KINDS = 3

/**
 * The head of the patch notes as the season's road, like the level track of the game's season pass: the latest updates
 * are medals on one line, oldest on the left. Each medal holds the face of the first hero the update changed and the
 * number of heroes it changed; over it a mark and a number for each kind, under it the day and the update's name. The
 * update in force is the larger, lit medal. Where a season begins, a small flag on the line names it. Each medal opens
 * its update. Behind the road the heroes of the update in force are a soft wash of colour. On phones the road runs under
 * the count and swipes sideways, opened at its newest end.
 */
export function UpdatesRoad({ stops, title, count }: { stops: ShowcaseStop[]; title: string; count?: string }) {
  const wide = usePageLayout() === "wide"
  const lead = stops.find((stop) => stop.current) ?? stops[stops.length - 1]
  const wash = (lead?.heroes ?? []).flatMap((hero) => (hero.portrait ? [hero.portrait] : [])).slice(0, 4)
  const road = stops.length > 0 && <Road stops={stops} />
  return (
    <CatalogShowcase
      title={title}
      count={count}
      wide={wide}
      align="top"
      tall
      scene={
        wash.length > 0 && (
          <div className="wiki-updates-road-wash">
            {wash.map((url) => (
              <img key={url} {...sizedImageSources(url, 256)} alt="" decoding="async" />
            ))}
          </div>
        )
      }
      stage={wide ? road : undefined}
    >
      {wide ? undefined : road}
    </CatalogShowcase>
  )
}

function Road({ stops }: { stops: ShowcaseStop[] }) {
  const text = useWikiText()
  const { locale, regions, region } = useWikiContext()
  const zone = regions.find((market) => market.code === region)?.timeZone
  const list = useRef<HTMLOListElement>(null)
  // A road wider than the screen opens at its newest end, where the update in force stands.
  useLayoutEffect(() => {
    const element = list.current
    if (element) element.scrollLeft = element.scrollWidth
  }, [stops.length])
  return (
    <ol ref={list} className="wiki-updates-road" aria-label={text("Các bản cập nhật gần đây", "Recent updates")}>
      {stops.map((stop, index) => {
        const lead = stop.heroes.find((hero) => hero.image)
        const opensSeason = stop.season && stop.season !== stops[index - 1]?.season
        const tally = stop.tally.map(({ kind, count }) => `${count} ${changeKindLabel(kind, locale)}`).join(", ")
        return (
          <Fragment key={stop.release.id}>
            {opensSeason && (
              <li className="wiki-updates-road-gate" aria-hidden="true">
                <span>{stop.season}</span>
              </li>
            )}
            <li className="wiki-updates-road-stop" style={{ "--order": index } as CSSProperties}>
              <Link
                to={stop.href}
                data-current={stop.current || undefined}
                aria-label={[
                  stop.release.title || stop.release.code,
                  stop.current && text("Đang áp dụng", "Current"),
                  tally,
                ]
                  .filter(Boolean)
                  .join(". ")}
              >
                <span className="wiki-updates-road-kinds" aria-hidden="true">
                  {stop.tally.slice(0, KINDS).map(({ kind, count }) => (
                    <span key={kind}>
                      <ChangeKindMark kind={kind} size={16} />
                      {count}
                    </span>
                  ))}
                </span>
                <span className="wiki-updates-road-medal wiki-frame-socket" data-lit={stop.current || undefined}>
                  {lead?.image && (
                    <WikiImage className="wiki-frame-socket-picture" frameWidth={64} src={lead.image} alt="" />
                  )}
                  {stop.total > 0 && <b className="wiki-updates-road-count">{stop.total}</b>}
                </span>
                <LocalTime
                  className="wiki-updates-road-day"
                  value={stop.day}
                  sourceTimeZone={zone}
                  label={(shown) => (stop.day ? patchDayLabel(stop.day, shown) : stop.release.code)}
                  fallback={<span className="wiki-updates-road-day">{stop.release.code}</span>}
                />
                <span className="wiki-updates-road-name">{stop.release.title || stop.release.code}</span>
              </Link>
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}
