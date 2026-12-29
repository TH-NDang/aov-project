import { useEffect, useRef, useState } from "react"
import { useNavigate, useParams } from "react-router"
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query"
import type { FeedVideo } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import type { YouTubePlayer } from "@aov/ui/lib/youtube-player"
import { music } from "../../../components/music-session"
import { PageBar } from "../../../components/page-bar"
import { StreamHead } from "../../../components/stream-head"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { watch } from "../../../components/watch-session"
import { feedVideoQuery, feedVideosQuery, videosAfterQuery } from "../../../lib/feed-queries"
import { EXPLORE_NAME } from "../../../lib/people-lists"
import { postsAboutPath } from "../../../lib/posts-about"
import { useSubjectReferences } from "../../../lib/use-references"
import { useSeenPage } from "../../../lib/use-seen-page"
import { videoPath } from "../../../lib/video-paths"
import { AutoplaySwitch } from "../components/autoplay-switch"
import { useVideoFacts } from "../components/channel-video-card"
import { FeedPart } from "../components/feed-part"
import { PageFollowButton } from "../components/page-follow"
import { ShortsRow } from "../components/shorts-row"
import { SubjectMark, subjectName } from "../components/subject-chip"
import { useAutoplay } from "../components/use-autoplay"
import { useBroadcastFacts } from "../components/use-broadcast-facts"
import { useVideoFrame } from "../components/use-video-frame"
import { VideoBy } from "../components/video-by"
import { VideoFailure } from "../components/video-failure"
import { VideoGone } from "../components/video-gone"
import { VideoLine } from "../components/video-line"
import { VideoShare } from "../components/video-share"
import { feedVideoTitle } from "../model/feed-video"
import "../components/community.css"
import "./video-page.css"

/**
 * A video with what to watch after it, as on YouTube: the player, the title and the channel, the Shorts about the hero
 * it names, and beside them (under them on a phone) the videos that go on from it. One that ends hands over to the
 * next unless the reader turns that off. Going on replaces the page in the history, so Back leaves the videos.
 */
export function VideoPage() {
  const { text } = useStreamLocale()
  const { id = "" } = useParams()
  const compact = usePageLayout() === "compact"
  const navigate = useNavigate()
  // Until the next video is read the one before stays, and with it the frame that is playing.
  const video = useQuery({ ...feedVideoQuery(id), placeholderData: keepPreviousData })
  const after = useQuery({ ...videosAfterQuery(id), placeholderData: keepPreviousData })
  // Two videos of a show name each other, so those watched on this visit wait at the end and never play by themselves.
  const [watched, setWatched] = useState([id])
  if (!watched.includes(id)) setWatched([...watched, id])
  const [autoplay, setAutoplay] = useAutoplay()
  // The sound of the page is the video's.
  useEffect(() => {
    watch.pause()
    music.yieldTo()
  }, [])
  const offered = after.data?.items ?? []
  const fresh = offered.filter((other) => !watched.includes(other.id))
  const next = [...fresh, ...offered.filter((other) => watched.includes(other.id) && other.id !== id)]
  const ended = () => {
    if (autoplay && fresh[0]) void navigate(videoPath(fresh[0]), { replace: true })
  }
  const list = next.length > 0 && (
    <section className="vp-next" aria-labelledby="vp-next">
      <div className="vp-next-head">
        <h2 id="vp-next">{text("Xem tiếp", "Up next")}</h2>
        <AutoplaySwitch on={autoplay} onChange={setAutoplay} />
      </div>
      <ul>
        {next.map((other) => (
          <li key={other.id}>
            <VideoLine video={other} replaces />
          </li>
        ))}
      </ul>
    </section>
  )
  return (
    <StreamShell bar={compact && <PageBar title={text(...EXPLORE_NAME)} />}>
      <div className="vp">
        {video.isLoadingError ? (
          <VideoGone id={id} error={video.error} onRetry={() => void video.refetch()} />
        ) : (
          <div className="vp-main">
            {video.data ? (
              <Stage video={video.data} onEnded={ended} />
            ) : (
              <div className="vp-frame" role="status" aria-label={text("Đang mở video", "Opening the video")} />
            )}
            {video.data && <About video={video.data} />}
          </div>
        )}
        {list}
      </div>
    </StreamShell>
  )
}

/** The player, one frame for every video of the visit. */
function Stage({ video, onEnded }: { video: FeedVideo; onEnded: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const player = useRef<YouTubePlayer | null>(null)
  const { failure } = useVideoFrame(host, { ...video, title: feedVideoTitle(video) }, player, onEnded)
  return (
    <div className="vp-frame">
      <div ref={host} className="vp-video" />
      {failure && <VideoFailure videoId={video.id} failure={failure} />}
    </div>
  )
}

function About({ video }: { video: FeedVideo }) {
  const { text } = useStreamLocale()
  const title = feedVideoTitle(video)
  const said = useVideoFacts(video)
  const live = useBroadcastFacts({
    startsAt: video.publishedAt,
    viewers: video.viewCount,
    due: video.broadcast === "UPCOMING",
  })
  const facts = (video.broadcast ? live : said).flatMap((fact) => (fact ? [fact.value] : [])).join(", ")
  const { pageId, name } = video.channel
  useSeenPage(pageId, video.publishedAt)
  return (
    <>
      <StreamHead title={`${title} — AOV Stream`} description={text(`Video của ${name}.`, `A video by ${name}.`)} />
      <h1 className="vp-title">{title}</h1>
      <div className="vp-by">
        <VideoBy video={video}>{facts}</VideoBy>
        <span className="vp-actions">
          {pageId && <PageFollowButton id={pageId} name={name} worded />}
          <VideoShare video={video} />
        </span>
      </div>
      {video.subjects[0] && <Same subject={video.subjects[0]} />}
    </>
  )
}

/** The Shorts about the hero a video names, which lead to everything about it. */
function Same({ subject }: { subject: string }) {
  const { text, languageTag } = useStreamLocale()
  const [entity] = useSubjectReferences([subject])
  const shorts = useInfiniteQuery(feedVideosQuery("SHORT", { about: subject })).data?.pages[0]?.items
  if (!entity || !shorts?.length) return null
  const name = subjectName(entity, languageTag)
  return (
    <FeedPart
      className="vp-same"
      mark={<SubjectMark entity={entity} size={24} />}
      name={text(`Cùng nói về ${name}`, `Also about ${name}`)}
      more={{ to: postsAboutPath(subject), label: text("Xem hết", "See all") }}
    >
      <ShortsRow shorts={shorts} about={subject} />
    </FeedPart>
  )
}
