import { changeKindTone } from "@aov/ui/lib/change-kinds"
import { useQueries } from "@tanstack/react-query"
import type { CSSProperties } from "react"
import { useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { CatalogShowcase } from "../../components/catalog-showcase"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText, type WikiPatch } from "../../context/wiki-context"
import { changeSetKind } from "../../lib/wiki-change-format"
import { patchChangesQuery, releaseDateValue, type PatchRelease } from "../../lib/updates-api"
import { LocalTime } from "@aov/ui/components/local-time"
import { patchDayLabel } from "../../lib/patch-day-label"
import { UpdatesPulse } from "./updates-showcase-pulse"
import { UpdatesRoad } from "./updates-showcase-road"
import { UpdatesSpotlight } from "./updates-showcase-spotlight"
import { useShowcaseStops, type HeroFace, type HeroRow } from "./updates-showcase-stops"
import "./updates-showcase.css"

export type { HeroFace, HeroRow } from "./updates-showcase-stops"

/** How many of the latest updates stand on the timeline. */
const STOPS = 5

/** How many faces stand over a stop before the rest are counted. */
const FACES = 4

/** How many of the latest updates the road and the pulse show. */
const ROAD = 7
const PULSE = { wide: 6, compact: 5 }

/**
 * The head of the patch notes, in one of the looks offered for review (`?show=a` spotlight, `b` road, `c` pulse); the
 * current timeline otherwise.
 */
export function UpdatesShowcase(props: {
  /** Newest first, as the list below shows them. */
  releases: readonly PatchRelease[]
  variants: ReadonlyMap<string, WikiPatch>
  faces: ReadonlyMap<string, HeroFace>
}) {
  const [params] = useSearchParams()
  const look = params.get("show")
  if (look === "a") return <SpotlightHead {...props} />
  if (look === "b") return <ListHead {...props} size={ROAD} Look={UpdatesRoad} />
  if (look === "c") return <PulseHead {...props} />
  return <UpdatesLine {...props} />
}

function useHeadText(count: number) {
  const text = useWikiText()
  return {
    title: text("Ghi chú cập nhật", "Patch notes"),
    count: count ? text(`${count} bản cập nhật`, count === 1 ? "1 update" : `${count} updates`) : undefined,
  }
}

function SpotlightHead({
  releases,
  variants,
  faces,
}: {
  releases: readonly PatchRelease[]
  variants: ReadonlyMap<string, WikiPatch>
  faces: ReadonlyMap<string, HeroFace>
}) {
  const current = releases.find((release) => variants.get(release.variantId)?.isCurrent) ?? releases[0]
  const [stop] = useShowcaseStops(current ? [current] : [], variants, faces)
  return <UpdatesSpotlight stop={stop} {...useHeadText(releases.length)} />
}

function PulseHead(props: {
  releases: readonly PatchRelease[]
  variants: ReadonlyMap<string, WikiPatch>
  faces: ReadonlyMap<string, HeroFace>
}) {
  return <ListHead {...props} size={PULSE[usePageLayout()]} Look={UpdatesPulse} />
}

function ListHead({
  releases,
  variants,
  faces,
  size,
  Look,
}: {
  releases: readonly PatchRelease[]
  variants: ReadonlyMap<string, WikiPatch>
  faces: ReadonlyMap<string, HeroFace>
  size: number
  Look: typeof UpdatesRoad
}) {
  const stops = useShowcaseStops(releases.slice(0, size).reverse(), variants, faces)
  return <Look stops={stops} {...useHeadText(releases.length)} />
}

/**
 * The head of the patch notes: the title and the number of updates in the top left corner, and under them a timeline
 * of the latest updates across the whole banner. Each update is a stop on a gold line, oldest on the left, with its
 * day under it and over it the faces of a few heroes it changed, each ringed in the colour of its change. The update
 * in force glows. While the list loads the head has its text only.
 */
function UpdatesLine({
  releases,
  variants,
  faces,
}: {
  /** Newest first, as the list below shows them. */
  releases: readonly PatchRelease[]
  variants: ReadonlyMap<string, WikiPatch>
  faces: ReadonlyMap<string, HeroFace>
}) {
  const text = useWikiText()
  const scope = useWikiContext()
  const zone = scope.regions.find((market) => market.code === scope.region)?.timeZone
  const wide = usePageLayout() === "wide"
  const latest = releases.slice(0, STOPS).reverse()
  // The same notes each row of the list reads, so the timeline costs no request of its own.
  const changes = useQueries({ queries: latest.map((release) => patchChangesQuery(scope, release, "HERO")) })
  const count = releases.length
  return (
    <CatalogShowcase
      title={text("Ghi chú cập nhật", "Patch notes")}
      count={count ? text(`${count} bản cập nhật`, count === 1 ? "1 update" : `${count} updates`) : undefined}
      wide={wide}
      align="top"
      scene={
        latest.length > 0 && (
          <div className="wiki-updates-line">
            <span className="wiki-updates-line-track" />
            {latest.map((release, index) => {
              const variant = variants.get(release.variantId)
              const day = releaseDateValue(variant?.regionalDate, release.effectiveAt)
              const rows: HeroRow[] = changes[index]?.data ?? []
              const shown = rows.flatMap((row) => {
                const face = faces.get(row.heroId ?? "") ?? faces.get(row.holderId ?? "")
                const kind = changeSetKind(row) ?? "UPDATED"
                return face?.image
                  ? [{ image: face.image, tone: changeKindTone(kind), key: row.heroId ?? face.name }]
                  : []
              })
              return (
                <div
                  key={release.id}
                  className="wiki-updates-stop"
                  data-current={variant?.isCurrent || undefined}
                  style={
                    {
                      "--at": latest.length === 1 ? "50%" : `${13 + (index * 74) / (latest.length - 1)}%`,
                      "--order": index,
                    } as CSSProperties
                  }
                >
                  <span className="wiki-updates-stop-faces">
                    {shown.slice(0, FACES).map((face) => (
                      <span key={face.key} className="wiki-updates-stop-face" data-tone={face.tone}>
                        <WikiImage frameWidth={48} src={face.image} alt="" />
                      </span>
                    ))}
                    {rows.length > FACES && shown.length >= FACES && (
                      <span className="wiki-updates-stop-more">+{rows.length - FACES}</span>
                    )}
                  </span>
                  <span className="wiki-updates-stop-dot" />
                  <LocalTime
                    className="wiki-updates-stop-date"
                    value={day}
                    sourceTimeZone={zone}
                    label={(shown) => (day ? patchDayLabel(day, shown) : release.code)}
                    fallback={<span className="wiki-updates-stop-date">{release.code}</span>}
                  />
                </div>
              )
            })}
          </div>
        )
      }
    />
  )
}
