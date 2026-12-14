import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { useInfiniteQuery, useQueries } from "@tanstack/react-query"
import {
  personRoleLabels,
  type CommunityProfile,
  type ProfileLink,
  type YouTubeChannel,
  type YouTubeVideo,
} from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { personRoleEnglish, regionKey, regionName, timeAgo } from "../../../components/community-ui"
import { PeopleKinds } from "../../../components/people-kinds"
import { RegionMark } from "../../../components/region-mark"
import { StreamHead } from "../../../components/stream-head"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { StreamShell } from "../../../components/stream-shell"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { CREATORS_PATH } from "../../../lib/people-lists"
import { PAGE_SCOPES, pageListQuery } from "../../../lib/search-queries"
import { ChannelVideoCard, VideoCorner, VideoPicture } from "../components/channel-video-card"
import { ChannelViewer } from "../components/channel-viewer"
import { FollowChip } from "../components/feed-pages"
import { compactCount, isYouTubeChannel } from "../model/channel-model"
import "../components/community.css"
import "./creators-page.css"

/** Channels read from YouTube at a time, so a first visit does not ask the service for all of them at once. */
const AT_ONCE = 6
/** How long the list waits for every channel before it is ordered with the ones that answered. */
const WAIT_MS = 6000
/** Videos on the shelf of new ones, and at most this many of one channel. */
const SHELF = 12
const SHELF_PER_CHANNEL = 2

let running = 0
const waiting: (() => void)[] = []
/** Runs a request when one of the few places is free; a finished request hands its place to the next. */
function inTurn<T>(request: () => Promise<T>): Promise<T> {
  const start =
    running < AT_ONCE ? (running++, Promise.resolve()) : new Promise<void>((resolve) => waiting.push(resolve))
  return start.then(request).finally(() => {
    const next = waiting.shift()
    if (next) next()
    else running--
  })
}

type Creator = { page: CommunityProfile; link: ProfileLink | null; channel?: YouTubeChannel; failed: boolean }

const nameOf = (page: CommunityProfile) => page.content?.name || page.code

/**
 * The creators' YouTube channels, the fourth list of the scene's people. Every channel is read from YouTube through
 * the service, so the list shows each one's picture, subscribers and newest video, ordered by subscribers once they
 * have answered. Above it a shelf gathers the newest videos of all of them. A video plays in the channel's panel;
 * a card's name opens the creator's page. Region and name live in the URL.
 */
export function CreatorsPage() {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [params, setParams] = useSearchParams()
  const region = params.get("region") || ""
  const name = params.get("name") || ""
  const pages = useInfiniteQuery({ ...pageListQuery(PAGE_SCOPES[2]!, "", 100), staleTime: 5 * 60_000 })
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = pages
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage({ cancelRefetch: false })
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])
  const listed = useMemo(
    () =>
      (pages.data?.pages.flatMap((page) => page.items) ?? []).map((page) => ({
        page,
        link: page.content?.links.find((link) => isYouTubeChannel(link.url)) ?? null,
      })),
    [pages.data],
  )
  const channels = useQueries({
    queries: listed.map(({ page, link }) => ({
      queryKey: communityKeys.youtubeChannel(page.id, link?.url ?? ""),
      queryFn: () => inTurn(() => communityApi.youtubeChannel(page.id, link!.url)),
      enabled: !!link,
      staleTime: 5 * 60_000,
      retry: false,
    })),
  })
  const creators: Creator[] = listed.map((entry, at) => ({
    ...entry,
    channel: channels[at]?.data,
    failed: !!channels[at]?.isError,
  }))
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [])
  const complete = !!pages.data && !hasNextPage
  const answered = creators.every((creator) => !creator.link || creator.channel || creator.failed)
  const ready = complete && (answered || waited)

  const regions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const { page } of listed) {
      const key = regionKey(page.content?.country)
      if (key) counts.set(key, (counts.get(key) || 0) + 1)
    }
    return [...counts].sort((a, b) => b[1] - a[1])
  }, [listed])
  const needle = foldSearchText(name.trim())
  const shown = creators
    .filter(
      ({ page, channel }) =>
        (!region || regionKey(page.content?.country) === region) &&
        (!needle || [nameOf(page), channel?.title].some((value) => value && foldSearchText(value).includes(needle))),
    )
    .sort(
      (a, b) =>
        (b.channel?.subscriberCount ?? -1) - (a.channel?.subscriberCount ?? -1) ||
        nameOf(a.page).localeCompare(nameOf(b.page), languageTag),
    )
  const fresh = newestVideos(shown)

  const [viewer, setViewer] = useState<{ creator: Creator; video: YouTubeVideo | null } | null>(null)
  const [viewing, setViewing] = useState(false)
  const play = (creator: Creator, video: YouTubeVideo | null) => {
    setViewer({ creator, video })
    setViewing(true)
  }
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
          "Các kênh YouTube Liên Quân Mobile: video mới và số người đăng ký của từng kênh.",
          "Arena of Valor YouTube channels: each channel's newest videos and subscribers.",
        )}
      />
      <div className="cp-container nc-page">
        <header className="pp-head">
          <PeopleKinds path={CREATORS_PATH} total={pages.data?.pages[0]?.totalElements} />
          {complete && regions.length > 1 && (
            <div className="hub-pills pp-chips" role="group" aria-label={text("Khu vực", "Region")}>
              <button type="button" aria-pressed={!region} onClick={() => set("region", "")}>
                {text("Mọi khu vực", "All regions")}
                {compact && <small>{listed.length.toLocaleString(languageTag)}</small>}
              </button>
              {regions.map(([key, count]) => (
                <button key={key} type="button" aria-pressed={region === key} onClick={() => set("region", key)}>
                  <RegionMark code={key} size={16} />
                  {regionName(key, languageTag)}
                  <small>{count.toLocaleString(languageTag)}</small>
                </button>
              ))}
            </div>
          )}
        </header>
        {pages.isLoadingError ? (
          <div className="hub-state" role="alert">
            <h2>{text("Chưa tải được danh sách", "The list could not be loaded")}</h2>
            <button type="button" className="cp-button" onClick={() => void pages.refetch()}>
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : !ready ? (
          <div className="nc-ghost" role="status" aria-label={text("Đang đọc các kênh", "Reading the channels")}>
            <div className="nc-shelf">
              {Array.from({ length: 3 }, (_, at) => (
                <span key={at} className="hub-skeleton nc-ghost-video" />
              ))}
            </div>
            <div className="hub-skeleton-rows" />
          </div>
        ) : !shown.length ? (
          <div className="hub-state">
            <h2>{text("Không có kênh nào khớp bộ lọc", "No channel matches the filters")}</h2>
            <button type="button" className="cp-button" onClick={() => setParams({}, { replace: true })}>
              {text("Xóa bộ lọc", "Clear filters")}
            </button>
          </div>
        ) : (
          <>
            {fresh.length > 0 && (
              <section aria-labelledby="nc-fresh">
                <h2 id="nc-fresh" className="nc-title">
                  {text("Video mới", "New videos")}
                </h2>
                <ul className="nc-shelf">
                  {fresh.map(({ creator, video }) => (
                    <li key={video.id} className="nc-shelf-item">
                      <ChannelVideoCard video={video} playing={false} onPlay={() => play(creator, video)} />
                      <Link className="nc-by" to={`/pages/${creator.page.code}`}>
                        <StreamImage
                          src={creator.channel?.avatarUrl ?? creator.page.content?.avatarUrl}
                          name={nameOf(creator.page)}
                          className="nc-by-avatar"
                        />
                        <span>{nameOf(creator.page)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section aria-labelledby="nc-channels">
              <h2 id="nc-channels" className="nc-title">
                {text("Các kênh", "Channels")} <small>{shown.length.toLocaleString(languageTag)}</small>
                <span className="nc-order">{text("nhiều người đăng ký trước", "most subscribers first")}</span>
              </h2>
              <ul className="nc-cards">
                {shown.map((creator) => (
                  <CreatorCard key={creator.page.id} creator={creator} onPlay={play} />
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
      {viewer?.creator.link && (
        <ChannelViewer
          pageId={viewer.creator.page.id}
          link={viewer.creator.link}
          open={viewing}
          onOpenChange={setViewing}
          startWith={viewer.video}
        />
      )}
    </StreamShell>
  )
}

/** A channel: its picture, name and subscribers, then its newest video, which plays in the channel's panel. */
function CreatorCard({
  creator,
  onPlay,
}: {
  creator: Creator
  onPlay: (creator: Creator, video: YouTubeVideo | null) => void
}) {
  const { text, languageTag } = useStreamLocale()
  const { page, channel } = creator
  const name = nameOf(page)
  const roles = (page.content?.personRoles || []).filter((role) => role !== "CREATOR")
  const newest = channel?.videos.find((video) => video.broadcast !== "UPCOMING")
  const country = page.content?.country
  return (
    <li className="nc-card" data-live={newest?.broadcast === "LIVE" || undefined}>
      <div className="nc-who">
        <StreamImage src={channel?.avatarUrl ?? page.content?.avatarUrl} name={name} className="nc-avatar" />
        <span className="nc-name">
          <Link to={`/pages/${page.code}`}>
            {country && <RegionMark code={regionKey(country)} size={14} />}
            <span>{name}</span>
          </Link>
          <MetaFacts
            oneLine
            facts={[
              channel?.subscriberCount != null && {
                key: "subscribers",
                icon: <StreamIcon name="users" size={13} />,
                value: text(
                  `${compactCount(channel.subscriberCount, languageTag)} người đăng ký`,
                  `${compactCount(channel.subscriberCount, languageTag)} subscribers`,
                ),
              },
              roles.length > 0 && {
                key: "roles",
                value: roles.map((role) => text(personRoleLabels[role], personRoleEnglish[role])).join(", "),
              },
            ]}
          />
        </span>
        <FollowChip profile={page} compact />
      </div>
      {newest ? (
        <button
          type="button"
          className="nc-latest"
          aria-label={text(`Phát video mới nhất: ${newest.title}`, `Play the newest video: ${newest.title}`)}
          onClick={() => onPlay(creator, newest)}
        >
          <span className="nc-latest-picture">
            <VideoPicture videoId={newest.id} sharp={false} />
            <VideoCorner video={newest} />
          </span>
          <span className="nc-latest-text">
            <span className="nc-latest-title">{newest.title}</span>
            <MetaFacts
              oneLine
              facts={[
                {
                  key: "when",
                  icon: <StreamIcon name="clock" size={13} />,
                  value: timeAgo(newest.publishedAt, Date.now(), undefined, languageTag),
                },
                newest.viewCount != null && {
                  key: "views",
                  icon: <StreamIcon name="eye" size={13} />,
                  value: compactCount(newest.viewCount, languageTag),
                },
              ]}
            />
          </span>
        </button>
      ) : (
        creator.link &&
        !channel && (
          <a className="nc-out" href={creator.link.url} target="_blank" rel="noreferrer">
            {text("Xem kênh trên YouTube", "See the channel on YouTube")}
            <StreamIcon name="external" size={14} />
          </a>
        )
      )}
    </li>
  )
}

/**
 * The newest videos of the channels shown, a stream that is on first: shorts and announced streams left out, and at
 * most a couple of one channel, so that one busy channel does not fill the shelf.
 */
function newestVideos(creators: Creator[]) {
  const all = creators.flatMap((creator) =>
    (creator.channel?.videos ?? [])
      .filter((video) => !video.shortForm && video.broadcast !== "UPCOMING")
      .slice(0, SHELF_PER_CHANNEL)
      .map((video) => ({ creator, video })),
  )
  return all
    .sort(
      (a, b) =>
        Number(b.video.broadcast === "LIVE") - Number(a.video.broadcast === "LIVE") ||
        Date.parse(b.video.publishedAt) - Date.parse(a.video.publishedAt),
    )
    .slice(0, SHELF)
}
