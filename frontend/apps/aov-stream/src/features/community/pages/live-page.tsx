import { useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { PageBar } from "../../../components/page-bar"
import { PlaceTitle } from "../../../components/place-trail"
import { RegionChips } from "../../../components/region-chips"
import { StreamHead } from "../../../components/stream-head"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { liveNowQuery } from "../../../lib/feed-queries"
import { homeFirst, liveOf, regionsOf } from "../../../lib/live-model"
import { liveMeta } from "../../../lib/seo/page-meta"
import { useHomeRegion } from "../../../lib/use-home-region"
import { LiveCard } from "../components/live-card"
import { LiveSpotlight } from "../components/live-spotlight"
import { UpcomingLives } from "../components/upcoming-lives"
import { VideoCard } from "../components/video-card"
import "../components/community.css"
import "./live-page.css"

/**
 * What the site's channels broadcast: the one to watch first large, the others beside each other, then what is due with
 * its hour, and the recordings of the last days. The region chosen lives in the URL.
 */
export function LivePage() {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const home = useHomeRegion()
  const [params, setParams] = useSearchParams()
  const asked = params.get("region")
  const query = useQuery(liveNowQuery)
  const now = query.data
  const regions = now ? regionsOf(now.live, now.upcoming, now.ended) : []
  const region = asked && regions.includes(asked) ? asked : null
  const shown = now && liveOf(now, region)
  const [first, ...others] = homeFirst(shown?.live ?? [], home)
  const name = text("Đang trực tiếp", "Live now")
  const chips = (
    <RegionChips
      regions={regions}
      value={region ?? "all"}
      onChange={(next) => setParams(next === "all" ? {} : { region: next }, { replace: true })}
      className={compact ? "lp-chips" : undefined}
    />
  )
  return (
    <StreamShell bar={compact && <PageBar title={name} />}>
      <StreamHead {...liveMeta(text)} />
      <div className="cp-container">
        <div className="lp">
          {compact ? (
            <>
              <h1 className="sr-only">{name}</h1>
              {chips}
            </>
          ) : (
            <PlaceTitle up={{ to: "/", name: text("Bảng tin", "Feed") }} name={name}>
              {chips}
            </PlaceTitle>
          )}
          {query.isLoadingError ? (
            <div className="hub-state" role="alert">
              <h2>{text("Chưa tải được danh sách", "The list could not be loaded")}</h2>
              <button type="button" className="cp-button" onClick={() => void query.refetch()}>
                {text("Thử lại", "Retry")}
              </button>
            </div>
          ) : !shown || (!shown.checkedAt && !first) ? (
            <div className="lp-ghosts" role="status" aria-label={text("Đang đọc các kênh", "Reading the channels")}>
              <span className="hub-skeleton" />
              <span className="hub-skeleton" />
            </div>
          ) : (
            <>
              {first ? (
                <LiveSpotlight video={first} />
              ) : (
                <div className="hub-state">
                  <h2>{text("Chưa có kênh nào đang phát", "No channel is live")}</h2>
                </div>
              )}
              {others.length > 0 && (
                <ul className="lp-others" aria-label={text("Các kênh khác đang phát", "Other channels live now")}>
                  {others.map((video) => (
                    <li key={video.id ?? video.channel.id}>
                      <LiveCard video={video} line />
                    </li>
                  ))}
                </ul>
              )}
              {shown.upcoming.length > 0 && (
                <section className="lp-part" aria-labelledby="lp-upcoming">
                  <h2 id="lp-upcoming">{text("Sắp phát", "Coming up")}</h2>
                  <UpcomingLives videos={shown.upcoming} />
                </section>
              )}
              {shown.ended.length > 0 && (
                <section className="lp-part" aria-labelledby="lp-ended">
                  <h2 id="lp-ended">{text("Vừa phát xong", "Just ended")}</h2>
                  <ul className="lp-ended">
                    {shown.ended.map((video) => (
                      <li key={video.id}>
                        <VideoCard video={video} by />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </StreamShell>
  )
}
