import { useId } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { FeedPost, PostKind } from "@aov/community-contracts"
import { LocalTime } from "@aov/ui/components/local-time"
import { readVideoLink, videoThumbnail } from "@aov/ui/lib/video-playback"
import { timeAgo } from "./community-ui"
import { PageMark } from "./page-mark"
import { StreamIcon, type StreamIconName } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import { communityApi } from "../lib/community-api"
import { communityKeys } from "../lib/community-keys"
import { firstLine } from "../lib/reference-model"
import { postsAboutPath } from "../lib/posts-about"
import "./post-spotlight.css"

/** Posts the section shows: the newest in the light, the next ones beside it. */
const SHOWN = 4

const kindNames: Record<PostKind, [string, string, StreamIconName]> = {
  TEXT: ["Bài viết", "Post", "message"],
  NEWS: ["Tin tức", "News", "news"],
  VIDEO: ["Video", "Video", "play"],
}

/** The picture a post leads with: its first image, else the still of its video. */
function pictureOf({ post }: FeedPost) {
  const video = post.videoUrl ? readVideoLink(post.videoUrl) : null
  return post.imageUrls?.[0] ?? (video && videoThumbnail(video, "hq")) ?? null
}

/** What a post is called in a list: its title, else the first line of its words without markup. */
const headlineOf = ({ post }: FeedPost) => post.title?.trim() || firstLine(post.body) || ""

/** The page a post speaks for, or its writer. */
const voiceOf = ({ post, page }: FeedPost) => (post.asPage && page ? page.name : post.authorName)

/** The picture of who speaks: the page's own, or a member's initials. */
function VoiceMark({ item, size }: { item: FeedPost; size: number }) {
  const { post, page } = item
  return post.asPage && page ? (
    <PageMark kind={page.kind} code={page.code} name={page.name} url={page.avatarUrl} size={size} />
  ) : (
    <PageMark kind="PERSON" name={post.authorName} size={size} />
  )
}

/**
 * What others wrote about one subject (`kind:id`) on that subject's page, newest first: one in the light with its
 * picture, three beside it as a list, and a way to all of them in the feed. Every post carries its writer up front,
 * since none is the page's own; those stay in the page's posts tab. `name` is how the heading calls the subject. Nothing
 * shows while there are none, so a page without posts keeps its sections as they were.
 */
export function PostSpotlight({ about, name }: { about: string; name: string }) {
  const { text } = useStreamLocale()
  const id = useId()
  const posts = useQuery({
    queryKey: communityKeys.postsAbout(about, SHOWN),
    queryFn: () => communityApi.posts({ about, size: String(SHOWN) }),
    staleTime: 60_000,
  })
  const items = posts.data?.items ?? []
  if (!items.length) return null
  const [lead, ...rest] = items
  const total = posts.data!.totalElements
  return (
    <section className="ps-spot" aria-labelledby={id}>
      <div className="tn-heading">
        <h2 id={id}>
          {/* A no-break space keeps the count with the last word when the heading wraps. */}
          {text(`Mọi người nói về ${name}`, `What people say about ${name}`)}&nbsp;<small>{total}</small>
        </h2>
        <Link to={postsAboutPath(about)}>
          {text("Xem tất cả", "See all")}
          <StreamIcon name="arrow" size={15} />
        </Link>
      </div>
      <div className="ps-spot-grid" data-single={rest.length ? undefined : ""}>
        <LeadPost item={lead!} />
        {rest.length > 0 && (
          <ul className="ps-spot-list">
            {rest.map((item) => (
              <li key={item.post.id}>
                <ListPost item={item} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

/** The kind of a post as a small word with its mark. */
function Kind({ kind = "TEXT" }: { kind?: PostKind }) {
  const { text } = useStreamLocale()
  const [vi, en, icon] = kindNames[kind]
  return (
    <span className="ps-spot-kind">
      <StreamIcon name={icon} size={12} />
      {text(vi, en)}
    </span>
  )
}

/** Who speaks and when, the time read as "2 hours ago" with the full moment on hover. */
function Byline({ item, mark }: { item: FeedPost; mark: number }) {
  const { languageTag } = useStreamLocale()
  return (
    <span className="ps-spot-by">
      <span className="ps-spot-voice">
        <VoiceMark item={item} size={mark} />
        {voiceOf(item)}
      </span>
      <LocalTime
        value={item.post.createdAt}
        locale={languageTag}
        label={(zone) => timeAgo(item.post.createdAt, Date.now(), zone, languageTag)}
      />
    </span>
  )
}

function LeadPost({ item }: { item: FeedPost }) {
  const picture = pictureOf(item)
  const headline = headlineOf(item)
  const words = item.post.title ? firstLine(item.post.body) : null
  return (
    <Link className="ps-spot-lead" to={`/posts/${item.post.id}`} data-picture={picture ? "" : undefined}>
      {picture ? (
        <img src={picture} alt="" loading="lazy" decoding="async" />
      ) : (
        <span className="ps-spot-quote" aria-hidden="true">
          “
        </span>
      )}
      <span className="ps-spot-lead-text">
        <Kind kind={item.post.kind} />
        <strong>{headline}</strong>
        {words && words !== headline && <span className="ps-spot-words">{words}</span>}
        <Byline item={item} mark={24} />
      </span>
    </Link>
  )
}

function ListPost({ item }: { item: FeedPost }) {
  const picture = pictureOf(item)
  return (
    <Link className="ps-spot-row" to={`/posts/${item.post.id}`}>
      <span className="ps-spot-thumb" aria-hidden="true">
        {picture ? <img src={picture} alt="" loading="lazy" decoding="async" /> : <span>“</span>}
        {item.post.kind === "VIDEO" && (
          <span className="ps-spot-play">
            <StreamIcon name="play" size={14} />
          </span>
        )}
      </span>
      <span className="ps-spot-row-text">
        <Kind kind={item.post.kind} />
        <strong>{headlineOf(item)}</strong>
        <Byline item={item} mark={18} />
      </span>
    </Link>
  )
}
