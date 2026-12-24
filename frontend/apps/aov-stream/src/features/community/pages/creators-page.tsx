import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { regionKey } from "../../../components/community-ui"
import { PeopleKinds } from "../../../components/people-kinds"
import { StreamHead } from "../../../components/stream-head"
import { StreamImage } from "../../../components/stream-image"
import { StreamShell } from "../../../components/stream-shell"
import { useStreamLocale } from "../../../components/stream-locale"
import { CREATORS_PATH } from "../../../lib/people-lists"
import { PAGE_SCOPES, pageListQuery } from "../../../lib/search-queries"
import { RegionChips } from "../../../components/region-chips"
import { CreatorCard } from "../components/creator-card"
import { useCreators, type Creator } from "../components/use-creators"
import { creatorName, creatorsByNewest } from "../model/creator-model"
import "../components/community.css"
import "./creators-page.css"

/** How long the list waits for every channel before it is ordered with the ones that answered. */
const WAIT_MS = 6000

/**
 * The creators' YouTube channels, each once with its newest video, the one that put a video out last first. Every
 * channel is read from YouTube through the service; one with no video to show stands after them by name. Region and
 * name live in the URL.
 */
export function CreatorsPage() {
  const { text, languageTag } = useStreamLocale()
  const [params, setParams] = useSearchParams()
  const region = params.get("region") || ""
  const name = params.get("name") || ""
  const pages = useInfiniteQuery({ ...pageListQuery(PAGE_SCOPES[2]!, "", 100), staleTime: 5 * 60_000 })
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = pages
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage({ cancelRefetch: false })
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])
  const pageItems = useMemo(() => pages.data?.pages.flatMap((page) => page.items) ?? [], [pages.data])
  const { creators, answered } = useCreators(pageItems)
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [])
  const complete = !!pages.data && !hasNextPage
  const ready = complete && (answered || waited)

  const regions = useMemo(() => busiestRegions(pageItems.map((page) => regionKey(page.content?.country))), [pageItems])
  const needle = foldSearchText(name.trim())
  const { shown, quiet } = creatorsByNewest(
    creators.filter(
      ({ page, channel }) =>
        (!region || regionKey(page.content?.country) === region) &&
        (!needle ||
          [creatorName(page), channel?.title].some((value) => value && foldSearchText(value).includes(needle))),
    ),
    languageTag,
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
        label: text("Tìm nhà sáng tạo", "Search creators"),
        placeholder: text("Tìm nhà sáng tạo…", "Search creators…"),
      }}
    >
      <StreamHead
        title={text("Nhà sáng tạo — AOV Stream", "Creators — AOV Stream")}
        description={text(
          "Các kênh YouTube Liên Quân Mobile và video mới nhất của từng kênh.",
          "Arena of Valor YouTube channels and the newest video of each.",
        )}
      />
      <div className="cp-container nc-page">
        <header className="pp-head">
          <PeopleKinds path={CREATORS_PATH} />
          <RegionChips
            regions={regions}
            value={region || "all"}
            onChange={(value) => set("region", value === "all" ? "" : value)}
            className="pp-chips"
          />
        </header>
        {pages.isLoadingError ? (
          <div className="hub-state" role="alert">
            <h2>{text("Chưa tải được danh sách", "The list could not be loaded")}</h2>
            <button type="button" className="cp-button" onClick={() => void pages.refetch()}>
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : !ready ? (
          <div className="nc-cards" role="status" aria-label={text("Đang đọc các kênh", "Reading the channels")}>
            {Array.from({ length: 6 }, (_, at) => (
              <span key={at} className="hub-skeleton nc-ghost" />
            ))}
          </div>
        ) : !shown.length && !quiet.length ? (
          <div className="hub-state">
            <h2>{text("Không có kênh nào khớp bộ lọc", "No channel matches the filters")}</h2>
            <button type="button" className="cp-button" onClick={() => setParams({}, { replace: true })}>
              {text("Xóa bộ lọc", "Clear filters")}
            </button>
          </div>
        ) : (
          <>
            {shown.length > 0 && (
              <ul className="nc-cards">
                {shown.map(({ creator, video }) => (
                  <CreatorCard key={creator.page.id} creator={creator} video={video} />
                ))}
              </ul>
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
