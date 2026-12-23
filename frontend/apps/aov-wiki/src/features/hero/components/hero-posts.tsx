import { useQuery } from "@tanstack/react-query"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { publishedAgo } from "@aov/ui/lib/video-library"
import { readVideoLink, videoThumbnail } from "@aov/ui/lib/video-playback"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import {
  streamPostPath,
  streamPostsAboutPath,
  streamPostsAboutQuery,
  type StreamPost,
} from "../../../lib/stream-posts-api"
import "./hero-posts.css"

const kindNames = {
  TEXT: ["Bài viết", "Post"],
  NEWS: ["Tin tức", "News"],
  VIDEO: ["Video", "Video"],
} as const

/** The first line of a text with its markup taken out, as a list names a post without a title. */
const plainLine = (text: string) =>
  text
    .replace(/<[^<>]*>/g, "")
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean) ?? ""

const headlineOf = ({ post }: StreamPost) => post.title?.trim() || plainLine(post.body)
const voiceOf = ({ post, page }: StreamPost) => (post.asPage && page ? page.name : post.authorName)

function pictureOf({ post }: StreamPost) {
  const video = post.videoUrl ? readVideoLink(post.videoUrl) : null
  return post.imageUrls?.[0] ?? (video && videoThumbnail(video, "hq")) ?? null
}

/**
 * What Stream's readers write about the hero, after its videos: the newest post in the light, the next three beside it,
 * each opening on Stream. Nothing shows while no post is about the hero.
 */
export function HeroPosts({ heroId }: { heroId: string }) {
  const text = useWikiText()
  const about = `hero:${heroId}`
  const posts = useQuery(streamPostsAboutQuery(about))
  const items = posts.data?.items ?? []
  if (!items.length) return null
  const [lead, ...rest] = items
  return (
    <section id="hero-posts" className="wiki-hero-posts" aria-labelledby="hero-posts-title" tabIndex={-1}>
      <header className="wiki-hero-section-head">
        <h2 id="hero-posts-title">
          {text("Bài viết", "Posts")} <small>{posts.data!.totalElements}</small>
        </h2>
        <a className="wiki-hero-posts-all" href={streamPostsAboutPath(about)} target="_blank" rel="noreferrer">
          {text("Xem trên AthaHub Live", "See on AthaHub Live")}
          <WikiIcon name="external" size={14} />
        </a>
      </header>
      <div className="wiki-hero-posts-grid" data-single={rest.length ? undefined : ""}>
        <LeadPost item={lead!} />
        {rest.length > 0 && (
          <ul className="wiki-hero-posts-list">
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

function Byline({ item }: { item: StreamPost }) {
  const { locale } = useWikiContext()
  return (
    <MetaFacts
      oneLine
      facts={[
        { key: "voice", value: voiceOf(item), icon: <WikiIcon name="user" size={14} /> },
        { key: "when", value: publishedAgo(item.post.createdAt, locale), icon: <WikiIcon name="clock" size={14} /> },
      ]}
    />
  )
}

function Kind({ item }: { item: StreamPost }) {
  const text = useWikiText()
  const [vi, en] = kindNames[item.post.kind ?? "TEXT"]
  return <span className="wiki-hero-posts-kind">{text(vi, en)}</span>
}

function LeadPost({ item }: { item: StreamPost }) {
  const text = useWikiText()
  const picture = pictureOf(item)
  return (
    <a
      className="wiki-hero-posts-lead"
      href={streamPostPath(item.post.id)}
      target="_blank"
      rel="noreferrer"
      data-picture={picture ? "" : undefined}
    >
      {picture && <img src={picture} alt="" loading="lazy" decoding="async" />}
      <span className="wiki-hero-posts-lead-text">
        <Kind item={item} />
        <strong>{headlineOf(item)}</strong>
        <span className="wiki-hero-posts-lead-foot">
          <Byline item={item} />
          <span className="wiki-hero-posts-read">
            {text("Đọc trên AthaHub Live", "Read on AthaHub Live")}
            <WikiIcon name="external" size={14} />
          </span>
        </span>
      </span>
    </a>
  )
}

function ListPost({ item }: { item: StreamPost }) {
  const picture = pictureOf(item)
  return (
    <a className="wiki-hero-posts-row" href={streamPostPath(item.post.id)} target="_blank" rel="noreferrer">
      <span className="wiki-hero-posts-thumb" aria-hidden="true">
        {picture ? <img src={picture} alt="" loading="lazy" decoding="async" /> : <WikiIcon name="detail" size={22} />}
      </span>
      <span className="wiki-hero-posts-row-text">
        <Kind item={item} />
        <strong>{headlineOf(item)}</strong>
        <Byline item={item} />
      </span>
    </a>
  )
}
