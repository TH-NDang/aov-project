import { useCallback, useEffect, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { readPostSubject, type FeedVideo } from "@aov/community-contracts"
import { ShortsReel } from "@aov/ui/components/shorts-reel"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { TimeAgo } from "../../../components/community-ui"
import { music } from "../../../components/music-session"
import { StreamHead } from "../../../components/stream-head"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { useWholeScreen } from "../../../components/use-whole-screen"
import { watch } from "../../../components/watch-session"
import { channelLinkOf } from "../../../lib/channel-links"
import { channelVideosQuery } from "../../../lib/channel-videos"
import { pageByAddressQuery } from "../../../lib/community-queries"
import { feedVideoQuery, feedVideosQuery } from "../../../lib/feed-queries"
import { hasPageBefore } from "../../../lib/page-history"
import { noteWatched } from "../../../lib/watched-account"
import { postsAboutPath } from "../../../lib/posts-about"
import { profilePath } from "../../../lib/seo/page-meta"
import { useSeenPage } from "../../../lib/use-seen-page"
import { shortsSearch } from "../../../lib/video-paths"
import { channelSourceOf } from "../components/use-channel-page"
import { VideoBy } from "../components/video-by"
import { VideoSubjects } from "../components/video-entry"
import { VideoGone } from "../components/video-gone"
import { VideoShare } from "../components/video-share"
import { shortsFrom } from "../model/feed-order"
import { feedVideoTitle } from "../model/feed-video"
import "../components/community.css"
import "./shorts-page.css"

/** Milliseconds in view after which a Short counts as watched, as they pass one after another. */
const WATCHED = 5000

/**
 * Shorts a screen each, from the one the address names on: swipe, scroll or press ↑ and ↓. They are the feed's newest,
 * those about one subject with `?about=`, or those of the channel whose page code is in `?channel=`. A phone gives them the whole screen. The address follows the Short in
 * view without adding to the history, so Back leaves them all.
 */
export function ShortsPage() {
  const { text } = useStreamLocale()
  const { id = "" } = useParams()
  const [params] = useSearchParams()
  const compact = usePageLayout() === "compact"
  const navigate = useNavigate()
  const subject = readPostSubject(params.get("about") ?? "")
  const about = subject ? `${subject.kind}:${subject.id}` : undefined
  // The reel starts at the Short that was opened; the ones it comes to are in the list already.
  const [first] = useState(id)
  const opened = useQuery(feedVideoQuery(first))
  const of = (!about && params.get("channel")) || undefined
  const feed = useInfiniteQuery({ ...feedVideosQuery("SHORT", { about }), enabled: !of })
  const own = useChannelShorts(of)
  const list = of ? own : { ...feed, parts: feed.data?.pages.map((page) => page.items) }
  useWholeScreen(compact)
  // The sound of the page is the Short's.
  useEffect(() => {
    watch.pause()
    music.yieldTo()
  }, [])
  const search = shortsSearch({ about, channel: of })
  const select = useCallback(
    (next: string) => void navigate(`/shorts/${encodeURIComponent(next)}${search}`, { replace: true }),
    [navigate, search],
  )
  const { fetchNextPage, isFetchingNextPage } = list
  const more = useCallback(() => {
    if (!isFetchingNextPage) void fetchNextPage()
  }, [fetchNextPage, isFetchingNextPage])
  const leave = () =>
    hasPageBefore() ? navigate(-1) : navigate(about ? postsAboutPath(about) : of ? profilePath(of) : "/")

  // A list that cannot be read still leaves the Short that was opened.
  const ready = opened.data && !list.isPending
  const shorts = ready ? shortsFrom(opened.data, list.parts ?? []) : []
  const current = shorts.find((short) => short.id === id)
  useSeenPage(current?.channel.pageId, current?.publishedAt)
  useEffect(() => {
    if (!current) return
    const watched = window.setTimeout(() => {
      if (document.visibilityState === "visible")
        noteWatched(current, { second: null, played: WATCHED / 1000, now: Date.now(), ended: true })
    }, WATCHED)
    return () => window.clearTimeout(watched)
    // The list is made anew at each read; the Short in view is still the same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id])
  return (
    <StreamShell ownTop>
      {opened.isLoadingError ? (
        <VideoGone id={first} error={opened.error} onRetry={() => void opened.refetch()} />
      ) : (
        <div className="sh">
          <h1 className="sr-only">Shorts</h1>
          {current && (
            <>
              <StreamHead
                title={`${feedVideoTitle(current)} — AOV Stream`}
                description={text(`Short của ${current.channel.name}.`, `A Short by ${current.channel.name}.`)}
              />
              <ShortsReel
                shorts={shorts}
                openId={current.id}
                hasMore={list.hasNextPage}
                onMore={more}
                onSelect={select}
                onLeave={compact ? leave : undefined}
                who={(short) => (
                  <VideoBy video={short}>
                    <TimeAgo value={short.publishedAt} />
                  </VideoBy>
                )}
                about={(short) => <Words short={short} besides={about} />}
              />
            </>
          )}
        </div>
      )}
    </StreamShell>
  )
}

/** The Shorts of the channel whose page has this code; one without a channel has none, and leaves the Short opened. */
function useChannelShorts(code: string | undefined) {
  const page = useQuery({ ...pageByAddressQuery(code ?? ""), enabled: !!code })
  const link = channelLinkOf(page.data)
  const source = page.data && link ? channelSourceOf(page.data, link, undefined) : null
  const shorts = useInfiniteQuery(channelVideosQuery(source, "SHORT"))
  return { ...shorts, isPending: page.isPending || (!!source && shorts.isPending), parts: shorts.data }
}

function Words({ short, besides }: { short: FeedVideo; besides?: string }) {
  return (
    <div className="sh-words">
      <p>{feedVideoTitle(short)}</p>
      <div className="sh-about">
        <VideoSubjects subjects={short.subjects} besides={besides} />
      </div>
      <VideoShare video={short} className="hub-icon-button hub-share sh-share" />
    </div>
  )
}
