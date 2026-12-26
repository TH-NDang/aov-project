import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { MoreRows } from "../../../components/more-rows"
import { PageBar } from "../../../components/page-bar"
import { PlaceTitle } from "../../../components/place-trail"
import { RegionChips } from "../../../components/region-chips"
import { SlideRow } from "../../../components/slide-row"
import { StreamHead } from "../../../components/stream-head"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { officialChannelsQuery, officialVideosQuery } from "../../../lib/feed-queries"
import { regionFor } from "../../../lib/home-region"
import { officialRegions, regionOf } from "../../../lib/live-model"
import { officialMeta } from "../../../lib/seo/page-meta"
import { useHomeRegion } from "../../../lib/use-home-region"
import { OfficialLead } from "../components/official-lead"
import { OfficialPicker } from "../components/official-picker"
import { ShortTile } from "../components/shorts-row"
import { VideoCard } from "../components/video-card"
import "../components/community.css"
import "./official-page.css"

/** Videos at the head of the page: the newest large and the ones after it as lines beside it. */
const LEAD = 6
const ALL = "all"

/**
 * The official channels of a region, the reader's own at first: who they are, their newest video large with the ones
 * after it, their Shorts as a row that slides and every other video in a grid that goes on. The region and the channel
 * chosen live in the URL.
 */
export function OfficialPage() {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const home = useHomeRegion()
  const [params, setParams] = useSearchParams()
  const query = useQuery(officialChannelsQuery)
  const known = home !== undefined && !query.isPending
  const all = query.data?.items ?? []
  const regions = known ? officialRegions(all, home) : []
  const asked = params.get("region")
  const region = asked === ALL ? null : asked && regions.includes(asked) ? asked : regionFor(home ?? null, regions)
  const channels = region ? all.filter((row) => regionOf(row) === region) : all
  const channel = channels.find((row) => row.channel.id === params.get("channel"))?.channel.id ?? null

  const videos = useInfiniteQuery({ ...officialVideosQuery("VIDEO", { region, channel }), enabled: known })
  const shorts = useInfiniteQuery({ ...officialVideosQuery("SHORT", { region, channel }), enabled: known })
  const items = videos.data?.pages.flatMap((page) => page.items) ?? []
  const vertical = shorts.data?.pages[0]?.items ?? []
  const several = !channel && channels.length > 1
  const name = text("Kênh chính thức", "Official channels")
  const chips = (
    <RegionChips
      regions={regions}
      value={region ?? ALL}
      onChange={(next) => setParams({ region: next }, { replace: true })}
      className={compact ? "of-chips" : undefined}
    />
  )
  return (
    <StreamShell bar={compact && <PageBar title={name} />}>
      <StreamHead {...officialMeta(text)} />
      <div className="cp-container">
        <div className="of">
          <header className="of-head">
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
            {channels.length > 0 && (
              <OfficialPicker
                channels={channels}
                value={channel}
                flags={!region}
                onChange={(next) =>
                  setParams({ region: region ?? ALL, ...(next ? { channel: next } : {}) }, { replace: true })
                }
              />
            )}
          </header>
          {videos.isLoadingError ? (
            <div className="hub-state" role="alert">
              <h2>{text("Chưa tải được video", "The videos could not be loaded")}</h2>
              <button type="button" className="cp-button" onClick={() => void videos.refetch()}>
                {text("Thử lại", "Retry")}
              </button>
            </div>
          ) : !known || videos.isPending ? (
            <span
              className="hub-skeleton of-ghost"
              role="status"
              aria-label={text("Đang tải video", "Loading videos")}
            />
          ) : !items.length ? (
            <div className="hub-state">
              <h2>{text("Chưa có video của khu vực này", "No videos of this region yet")}</h2>
            </div>
          ) : (
            <>
              <OfficialLead videos={items.slice(0, LEAD)} />
              {vertical.length > 0 && (
                <section className="of-part" aria-labelledby="of-shorts">
                  <h2 id="of-shorts">Shorts</h2>
                  <SlideRow key={`${region} ${channel}`} label="Shorts" className="of-shorts">
                    {vertical.map((video) => (
                      <li key={video.id}>
                        <ShortTile video={video} />
                      </li>
                    ))}
                  </SlideRow>
                </section>
              )}
              {items.length > LEAD && (
                <section className="of-part" aria-labelledby="of-videos">
                  <h2 id="of-videos">{text("Video trước đó", "Earlier videos")}</h2>
                  <ul className="of-videos">
                    {items.slice(LEAD).map((video) => (
                      <li key={video.id}>
                        <VideoCard video={video} by={several} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <InfiniteScroll
                query={videos}
                placeholder={<MoreRows count={1} height={200} />}
                label={text("Đang tải thêm", "Loading more")}
                retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
              />
            </>
          )}
        </div>
      </div>
    </StreamShell>
  )
}
