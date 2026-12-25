import { useQuery } from "@tanstack/react-query"
import { Link, Navigate, useLocation, useParams } from "react-router"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { WikiApiError } from "../../../lib/wiki-api"
import { mapMeta, notFoundMeta } from "../../../lib/seo/page-meta"
import { usePageHead } from "../../../lib/seo/use-page-head"
import { mapQuery, modeCardsQuery } from "../mode-api"
import { MapScreen } from "./map-screen"
import "./map-page.css"

/** `/map` opens the first mode that has a published map; `/map/:code` opens that mode's map. */
export function MapPage() {
  const { code } = useParams()
  const { search } = useLocation()
  const { href, locale } = useWikiContext()
  const text = useWikiText()
  const cards = useQuery({ ...modeCardsQuery(locale), enabled: !code })
  if (code) return <MapView key={code} code={code} />
  if (cards.isPending) return <MapSkeleton />
  const first = cards.data?.items.find((card) => card.hasMap)
  if (first) return <Navigate to={`${href(`/map/${encodeURIComponent(first.code)}`)}${search}`} replace />
  return (
    <div className="wiki-map-page">
      <div className="wiki-map-notice wiki-mascot-state" role="status">
        <h1>{text("Chưa có bản đồ nào", "No map yet")}</h1>
        <Link to={href("/modes")}>{text("Xem các chế độ chơi", "See the game modes")}</Link>
      </div>
    </div>
  )
}

function MapView({ code }: { code: string }) {
  const { href, locale } = useWikiContext()
  const text = useWikiText()
  const map = useQuery(mapQuery(code, locale))
  const missing = map.error instanceof WikiApiError && map.error.status === 404
  const background = map.data?.content.backgroundAssetId
  usePageHead(
    map.data
      ? mapMeta(
          {
            code,
            contentLocale: map.data.contentLocale,
            modeName: map.data.modeName,
            name: map.data.content.name,
            summary: map.data.content.summary,
            art: background ? map.data.images[background] : null,
          },
          locale,
        )
      : missing
        ? notFoundMeta(locale, `/map/${encodeURIComponent(code)}`, "map")
        : null,
  )

  if (map.isPending) return <MapSkeleton />
  // A refresh that fails behind the open map keeps the map, with everything the reader has set on it.
  if (map.isLoadingError)
    return (
      <div className="wiki-map-page">
        <div className="wiki-map-notice wiki-mascot-state" role={missing ? "status" : "alert"}>
          <h1>
            {missing
              ? text("Chế độ này chưa có bản đồ", "This mode has no map yet")
              : text("Chưa tải được bản đồ", "The map could not be loaded")}
          </h1>
          {!missing && (
            <button type="button" className="wiki-map-retry" onClick={() => map.refetch()}>
              {text("Thử lại", "Retry")}
            </button>
          )}
          <Link to={href("/modes")}>{text("Xem các chế độ chơi", "See the game modes")}</Link>
        </div>
      </div>
    )
  return <MapScreen code={code} map={map.data} />
}

function MapSkeleton() {
  return (
    <div className="wiki-map-page" aria-busy="true">
      <div className="wiki-map-skeleton-title" />
      <div className="wiki-map-skeleton-filter" />
      <div className="wiki-map-stage">
        <div className="wiki-map-stage-board wiki-map-skeleton-board" />
      </div>
    </div>
  )
}
