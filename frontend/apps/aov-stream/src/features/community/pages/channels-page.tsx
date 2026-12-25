import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { regionKey } from "../../../components/community-ui"
import { PeopleKinds } from "../../../components/people-kinds"
import { StreamHead } from "../../../components/stream-head"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"
import { StreamImage } from "../../../components/stream-image"
import { StreamShell } from "../../../components/stream-shell"
import { useStreamLocale } from "../../../components/stream-locale"
import { CHANNELS_PATH } from "../../../lib/people-lists"
import { PAGE_SCOPES, pageListQuery, type PageScope } from "../../../lib/search-queries"
import { useNow } from "../../../lib/use-now"
import { RegionChips } from "../../../components/region-chips"
import { CreatorCard } from "../components/creator-card"
import { OfficialChannels } from "../components/official-channels"
import { useCreators, type Creator } from "../components/use-creators"
import { creatorName, creatorsByNewest, officialChannels } from "../model/creator-model"
import "../components/community.css"
import "./channels-page.css"

/** How long the list waits for every channel before it is ordered with the ones that answered. */
const WAIT_MS = 6000

/** Every page of one scope with its channel, read whole: they are a few dozen. */
function useScope(scope: PageScope) {
  const pages = useInfiniteQuery({ ...pageListQuery(scope, "", 100), staleTime: 5 * 60_000 })
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = pages
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage({ cancelRefetch: false })
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])
  const items = useMemo(() => pages.data?.pages.flatMap((page) => page.items) ?? [], [pages.data])
  const { creators, answered } = useCreators(items)
  return { pages, items, creators, answered, complete: !!pages.data && !hasNextPage }
}

/**
 * The channels that publish about the game: the official ones, those of the reader's region first, then the creators,
 * each once with its newest video, the one that put a video out last first. Every channel is read from YouTube through
 * the service; a creator with no video to show stands last by name. Region and name live in the URL.
 */
export function ChannelsPage() {
  const { text, locale, languageTag } = useStreamLocale()
  const now = useNow()
  const [params, setParams] = useSearchParams()
  const region = params.get("region") || ""
  const name = params.get("name") || ""
  const organizations = useScope(PAGE_SCOPES[0]!)
  const people = useScope(PAGE_SCOPES[2]!)
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [])
  const both = [organizations, people]
  const ready = both.every((scope) => scope.pages.isError || (scope.complete && (scope.answered || waited)))

  const needle = foldSearchText(name.trim())
  const wanted = ({ page, channel }: Creator) =>
    (!region || regionKey(page.content?.country) === region) &&
    (!needle || [creatorName(page), channel?.title].some((value) => value && foldSearchText(value).includes(needle)))
  const active = officialChannels(organizations.creators, locale === "vi" ? "VN" : "", regionKey, now)
  const official = active.filter(({ creator }) => wanted(creator))
  const { shown, quiet } = creatorsByNewest(people.creators.filter(wanted), languageTag)
  const regions = busiestRegions(
    [...active.map(({ creator }) => creator.page), ...people.items].map((page) => regionKey(page.content?.country)),
  )
  const set = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )

  return (
    <StreamShell
      search={{
        value: name,
        onChange: (value) => set("name", value),
        label: text("Tìm kênh", "Search channels"),
        placeholder: text("Tìm kênh…", "Search channels…"),
      }}
    >
      <StreamHead
        title={text(`Kênh — ${STREAM_SITE_NAME}`, `Channels — ${STREAM_SITE_NAME}`)}
        description={text(
          "Các kênh Liên Quân Mobile chính thức của từng khu vực và nhà sáng tạo, cùng video mới nhất của từng kênh.",
          "The official Arena of Valor channels of each region and the creators, with the newest video of each.",
        )}
      />
      <div className="cp-container nc-page">
        <header className="pp-head">
          <PeopleKinds path={CHANNELS_PATH} />
          <RegionChips
            regions={regions}
            value={region || "all"}
            onChange={(value) => set("region", value === "all" ? "" : value)}
            className="pp-chips"
          />
        </header>
        {both.every(({ pages }) => pages.isLoadingError) ? (
          <div className="hub-state" role="alert">
            <h2>{text("Chưa tải được danh sách", "The list could not be loaded")}</h2>
            <button
              type="button"
              className="cp-button"
              onClick={() => both.forEach(({ pages }) => void pages.refetch())}
            >
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : !ready ? (
          <div className="nc-cards" role="status" aria-label={text("Đang đọc các kênh", "Reading the channels")}>
            {Array.from({ length: 6 }, (_, at) => (
              <span key={at} className="hub-skeleton nc-ghost" />
            ))}
          </div>
        ) : !official.length && !shown.length && !quiet.length ? (
          <div className="hub-state">
            <h2>{text("Không có kênh nào khớp bộ lọc", "No channel matches the filters")}</h2>
            <button type="button" className="cp-button" onClick={() => setParams({}, { replace: true })}>
              {text("Xóa bộ lọc", "Clear filters")}
            </button>
          </div>
        ) : (
          <>
            {official.length > 0 && <OfficialChannels channels={official} />}
            {shown.length > 0 && (
              <section className="nc-part" aria-labelledby="nc-creators">
                <h2 id="nc-creators">{text("Nhà sáng tạo", "Creators")}</h2>
                <ul className="nc-cards">
                  {shown.map(({ creator, video }) => (
                    <CreatorCard key={creator.page.id} creator={creator} video={video} />
                  ))}
                </ul>
              </section>
            )}
            {quiet.length > 0 && <Quiet creators={quiet} />}
          </>
        )}
      </div>
    </StreamShell>
  )
}

/** The channels with no video to show, which only lead to their pages. */
function Quiet({ creators }: { creators: Creator[] }) {
  const { text } = useStreamLocale()
  return (
    <section className="nc-quiet" aria-labelledby="nc-quiet">
      <h2 id="nc-quiet">{text("Chưa có video", "No videos yet")}</h2>
      <ul>
        {creators.map(({ page, channel }) => (
          <li key={page.id}>
            <Link to={`/pages/${page.code}`}>
              <StreamImage src={channel?.avatarUrl ?? page.content?.avatarUrl} name={creatorName(page)} />
              {creatorName(page)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The regions of a list, the one with the most channels first. */
function busiestRegions(keys: readonly string[]) {
  const counts = new Map<string, number>()
  for (const key of keys) if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).map(([key]) => key)
}
