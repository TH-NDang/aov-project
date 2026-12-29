import { useEffect, useId, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { regionKey } from "../../../components/community-ui"
import { PageBar } from "../../../components/page-bar"
import { RegionHead } from "../../../components/region-head"
import { StreamHead } from "../../../components/stream-head"
import { channelsMeta } from "../../../lib/seo/page-meta"
import { StreamImage } from "../../../components/stream-image"
import { StreamShell } from "../../../components/stream-shell"
import { useStreamLocale } from "../../../components/stream-locale"
import { useFollowedPages } from "../../../lib/community-queries"
import { regionFor } from "../../../lib/home-region"
import { CHANNELS_NAME } from "../../../lib/people-lists"
import { PAGE_SCOPES, pageListQuery, type PageScope } from "../../../lib/search-queries"
import { useCommunitySession } from "../../../lib/stream-auth"
import { useHomeRegion } from "../../../lib/use-home-region"
import { useNow } from "../../../lib/use-now"
import { ChannelCard } from "../components/channel-card"
import { useCreators, type Creator } from "../components/use-creators"
import { channelGroups, creatorName, type ListedChannel } from "../model/creator-model"
import "../components/community.css"
import "./channels-page.css"

/** How long the list waits for every channel before it is ordered with the ones that answered. */
const WAIT_MS = 6000
/** The region chip of every region, as the URL has it. */
const ALL = "all"

/**
 * Every page of one scope with its channel, read whole: they are a few dozen. The browser keeps both under the name
 * `kept`, so the next visit shows them at once and reads them again behind that.
 */
function useScope(scope: PageScope, kept: string) {
  const pages = useInfiniteQuery({
    ...pageListQuery(scope, "", 100),
    staleTime: 5 * 60_000,
    meta: { storedAnswer: `stream-${kept}-pages@1` },
  })
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = pages
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage({ cancelRefetch: false })
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])
  const items = useMemo(() => pages.data?.pages.flatMap((page) => page.items) ?? [], [pages.data])
  const { creators, answered } = useCreators(items, `${kept}-channels`)
  return { pages, items, creators, answered, complete: !!pages.data && !hasNextPage }
}

/**
 * The channels that publish about the game, each as a card with the way to its page and its newest videos: those the
 * reader follows, the official ones, then the creators. It opens on the reader's own region, or on all of them where a
 * name is searched for. Every channel is read from YouTube through the service; a creator with no video to show stands
 * last by name. Region and name live in the URL.
 */
export function ChannelsPage() {
  const { text, locale, languageTag } = useStreamLocale()
  const now = useNow()
  const compact = usePageLayout() === "compact"
  const home = useHomeRegion()
  const session = useCommunitySession().status
  const follows = useFollowedPages()
  const [params, setParams] = useSearchParams()
  const asked = params.get("region")
  const name = params.get("name") || ""
  const organizations = useScope(PAGE_SCOPES[0]!, "organizers")
  const people = useScope(PAGE_SCOPES[2]!, "creators")
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [])
  const both = [organizations, people]
  const ready =
    home !== undefined &&
    session !== "loading" &&
    !(session === "authenticated" && follows.isPending && !follows.failureCount) &&
    both.every((scope) => scope.pages.isError || (scope.complete && (scope.answered || waited)))

  const groupsOf = (wanted: (creator: Creator) => boolean) =>
    channelGroups(
      { organizers: organizations.creators.filter(wanted), creators: people.creators.filter(wanted) },
      {
        followed: new Set(follows.data?.items.map(({ id }) => id)),
        home: home ?? (locale === "vi" ? "VN" : ""),
        regionOf: regionKey,
        locale: languageTag,
        now,
      },
    )
  const every = groupsOf(() => true)
  const regions = busiestRegions(
    [...every.following, ...every.official, ...every.creators]
      .map(({ creator }) => creator.page)
      .concat(every.quiet.map(({ page }) => page))
      .map((page) => regionKey(page.content?.country)),
  )
  const own = name ? null : regionFor(home ?? null, regions)
  const region = asked === ALL ? null : asked && regions.includes(asked) ? asked : own
  const needle = foldSearchText(name.trim())
  const { following, official, creators, quiet } = groupsOf(
    ({ page, channel }) =>
      (!region || regionKey(page.content?.country) === region) &&
      (!needle || [creatorName(page), channel?.title].some((value) => value && foldSearchText(value).includes(needle))),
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
      bar={compact && <PageBar title={text(...CHANNELS_NAME)} />}
      search={{
        value: name,
        onChange: (value) => set("name", value),
        label: text("Tìm kênh", "Search channels"),
        placeholder: text("Tìm kênh…", "Search channels…"),
      }}
    >
      <StreamHead {...channelsMeta(text)} />
      <div className="cp-container nc-page">
        <div className="nc-head">
          <RegionHead
            name={text(...CHANNELS_NAME)}
            regions={regions}
            value={region ?? ALL}
            onChange={(value) => set("region", value)}
          />
        </div>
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
          <div className="nc-part" role="status" aria-label={text("Đang đọc các kênh", "Reading the channels")}>
            <span className="hub-skeleton nc-ghost-name" />
            <div className="nc-cards">
              {Array.from({ length: 6 }, (_, at) => (
                <span key={at} className="hub-skeleton nc-ghost" />
              ))}
            </div>
          </div>
        ) : !following.length && !official.length && !creators.length && !quiet.length ? (
          <div className="hub-state">
            <h2>{text("Không có kênh nào khớp bộ lọc", "No channel matches the filters")}</h2>
            <button type="button" className="cp-button" onClick={() => setParams({ region: ALL }, { replace: true })}>
              {text("Xóa bộ lọc", "Clear filters")}
            </button>
          </div>
        ) : (
          <>
            <Group name={text("Đang theo dõi", "Following")} channels={following} flags={!region} />
            <Group name={text("Kênh chính thức", "Official channels")} channels={official} flags={!region} />
            <Group name={text("Nhà sáng tạo", "Creators")} channels={creators} flags={!region} />
            {quiet.length > 0 && <Quiet creators={quiet} />}
          </>
        )}
      </div>
    </StreamShell>
  )
}

function Group({ name, channels, flags }: { name: string; channels: ListedChannel<Creator>[]; flags: boolean }) {
  const title = useId()
  if (!channels.length) return null
  return (
    <section className="nc-part" aria-labelledby={title}>
      <h2 id={title}>{name}</h2>
      <ul className="nc-cards" data-few={channels.length < 3 || undefined}>
        {channels.map((channel) => (
          <ChannelCard key={channel.creator.page.id} {...channel} flag={flags} />
        ))}
      </ul>
    </section>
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
