import { useMemo } from "react"
import { Link } from "react-router"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import { ShortsReel } from "@aov/ui/components/shorts-reel"
import { asVersion, playerViewTitle } from "@aov/ui/lib/player-view"
import { compactViews, libraryWatchUrl, publishedAgo, type LibraryVideo } from "@aov/ui/lib/video-library"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../wiki-icon"
import { ChannelVersions } from "./channel-versions"
import { facesOf, type HeroFace } from "./use-hero-faces"
import "./shorts-player.css"

function ShortChannel({ video }: { video: LibraryVideo }) {
  return (
    <span className="wiki-shorts-channel">
      {video.channel.avatarUrl && <img src={video.channel.avatarUrl} alt="" loading="lazy" />}
      <a href={video.channel.url} target="_blank" rel="noreferrer">
        {video.channel.title}
      </a>
    </span>
  )
}

/**
 * What a Short is: its title, when it went up, its views and the heroes it names. One that follows a player through a
 * match is named by both over the channel's title, with the other channels that have it.
 */
function ShortCaption({
  video,
  faces,
  onSelect,
}: {
  video: LibraryVideo
  faces: HeroFace[]
  onSelect: (id: string) => void
}) {
  const { locale, href } = useWikiContext()
  const text = useWikiText()
  const views = compactViews(video.viewCount, locale)
  const named = playerViewTitle(video, locale)
  return (
    <div className="wiki-shorts-caption">
      {named && <strong className="wiki-shorts-named">{named}</strong>}
      <p className="wiki-shorts-title" data-under={named ? "" : undefined} lang={video.channel.locale || undefined}>
        {video.title}
      </p>
      <span className="wiki-shorts-meta">
        {views && <span>{views}</span>}
        <span>{publishedAgo(video.publishedAt, locale)}</span>
        <a href={libraryWatchUrl(video)} target="_blank" rel="noreferrer">
          YouTube <WikiIcon name="external" size={12} />
        </a>
      </span>
      {faces.length > 0 && (
        <span className="wiki-shorts-heroes" aria-label={text("Tướng trong video", "Heroes in this video")}>
          {faces.map((face) => (
            <Link key={face.id} to={href(`/hero/${face.code}`)}>
              {face.head && <img src={face.head} alt="" />}
              {face.name}
            </Link>
          ))}
        </span>
      )}
      <ChannelVersions video={video} onSelect={onSelect} />
    </div>
  )
}

/**
 * The Shorts of a page over the page, one screen each (`ShortsReel`), with the channel and the heroes each one names.
 * Closed while `openId` names none of them. Near the end of what is loaded `onMore` asks for the next part.
 */
export function ShortsPlayer({
  shorts: listed,
  openId,
  faces,
  hasMore,
  onMore,
  onSelect,
  onClose,
}: {
  shorts: readonly LibraryVideo[]
  openId: string | null
  faces: Map<string, HeroFace>
  hasMore: boolean
  onMore: () => void
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const text = useWikiText()
  // A channel's version of a Short plays in its place.
  const shorts = useMemo(() => listed.map((video) => asVersion(video, openId)), [listed, openId])
  const current = shorts.find((video) => video.id === openId)
  return (
    <Dialog open={!!current} mobileDrawer={false} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="wiki-shorts" showCloseButton={false}>
        <DialogTitle className="sr-only">{current?.title ?? "Shorts"}</DialogTitle>
        <DialogDescription className="sr-only">
          {text("Vuốt lên hoặc xuống để xem Shorts khác.", "Swipe up or down for other Shorts.")}
        </DialogDescription>
        {current && (
          <ShortsReel
            shorts={shorts}
            openId={current.id}
            hasMore={hasMore}
            onMore={onMore}
            onSelect={onSelect}
            onLeave={onClose}
            who={(video) => <ShortChannel video={video} />}
            about={(video) => <ShortCaption video={video} faces={facesOf(faces, video.heroIds)} onSelect={onSelect} />}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
