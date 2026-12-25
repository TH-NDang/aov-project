import { useMemo, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useVideoParam } from "../../components/videos/subject-videos"
import { subjectVideosQuery } from "../../components/videos/video-api"
import { purposeLabel, videoWatchUrl, type PublicVideo } from "../../components/videos/video-model"
import { canPlayHere, VideoThumbnail } from "../../components/videos/video-player"
import { VideoTheater } from "../../components/videos/video-theater"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { patchDayLabel } from "../../lib/patch-day-label"
import type { PatchMarketRelease } from "../../lib/updates-api"
import { releaseMoment, splitAtRelease, stageVideos } from "../../lib/patch-video-timeline"
import { PatchPanel } from "./patch-panel"
import { usePatchPlaces } from "./use-patch-place"
import "./patch-videos.css"

/** This many videos beside the large one are drawn as cards; more, as slim rows. */
const CARDS_BESIDE = 2

export function usePatchVideos(variantId: string) {
  return useQuery(subjectVideosQuery("PATCH", variantId))
}

/**
 * The videos of a patch, newest first, with its release as a gate between what was played after it and what was said
 * before (ADR-038). The one that tells the whole patch stands large at the top, the others of its side beside it. A
 * hero's video wears the hero's face. The theater plays them all, oldest first.
 */
export function PatchVideos({
  variantId,
  release,
  heroOf,
  heading: title,
}: {
  variantId: string
  release: PatchMarketRelease | undefined
  heroOf: (heroId: string) => { name: string; image?: string } | undefined
  /** The videos' name, when they are not of a released update. */
  heading?: string
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const videoParam = useVideoParam()
  const query = usePatchVideos(variantId)
  const releaseAt = releaseMoment(release)
  const { ordered, firstAfter } = useMemo(() => splitAtRelease(query.data ?? [], releaseAt), [query.data, releaseAt])
  const playable = useMemo(() => ordered.filter(canPlayHere), [ordered])
  const stage = useMemo(() => stageVideos(ordered, firstAfter), [ordered, firstAfter])
  const playing = playable.find((video) => video.id === videoParam.id) ?? null
  const heading = title ?? text("Video về bản cập nhật", "Videos about this update")
  if (!stage) return null

  // Every day here is one of the market's calendar, so the videos and the gate between them agree.
  const zone = release?.timeZone ?? "Asia/Ho_Chi_Minh"
  const releaseDay = release?.effectiveAt ?? release?.effectiveOn
  // A release still to come is the day the market expects it.
  const coming = releaseAt !== null && releaseAt > Date.now()
  const gate = releaseAt !== null && releaseDay && (
    <p className="wiki-patch-video-gate" data-coming={coming || undefined}>
      <span>{coming ? text("Dự kiến ra mắt", "Expected") : text("Ra mắt", "Released")}</span>
      <time dateTime={releaseDay}>{patchDayLabel(releaseDay, zone)}</time>
      {!coming && (
        <small>{text("Bên dưới là video quay trước ngày này", "The videos below came before that day")}</small>
      )}
    </p>
  )

  const card = (video: PublicVideo, large = false): ReactNode => {
    const posted = video.publishedAt ?? video.publishedOn
    const hero = video.subjectKind === "HERO" ? heroOf(video.subjectId) : undefined
    const content = (
      <>
        <span className="wiki-patch-video-frame">
          <VideoThumbnail video={video} large={large} />
          {hero?.image && (
            <span className="wiki-patch-video-hero" aria-hidden="true">
              <WikiImage frameWidth={64} src={hero.image} alt="" />
            </span>
          )}
        </span>
        <span className="wiki-patch-video-words">
          <span className="wiki-patch-video-about" data-faced={hero?.image ? "" : undefined}>
            {hero?.name ?? purposeLabel(video.purpose, locale)}
          </span>
          <span className="wiki-video-title" data-weight={large ? "lead" : "quiet"}>
            {video.title}
          </span>
          <span className="wiki-video-meta">
            {posted && <time dateTime={posted}>{patchDayLabel(posted, zone)}</time>}
            {video.channelName && <span>{video.channelName}</span>}
          </span>
        </span>
      </>
    )
    const look = { className: "wiki-patch-video", "data-large": large ? "" : undefined }
    return canPlayHere(video) ? (
      <button
        type="button"
        {...look}
        data-video-card={video.id}
        aria-label={`${text("Phát", "Play")}: ${video.title}`}
        onClick={() => videoParam.open(video)}
      >
        {content}
      </button>
    ) : (
      <a {...look} href={videoWatchUrl(video)} target="_blank" rel="noreferrer">
        {content}
      </a>
    )
  }
  const cards = (videos: readonly PublicVideo[]) => videos.map((video) => <li key={video.id}>{card(video)}</li>)

  return (
    <PatchPanel part="video" title={heading}>
      {stage.gate === "above" && gate}
      <div className="wiki-patch-video-stage" data-alone={!stage.beside.length || undefined}>
        {card(stage.lead, true)}
        {stage.beside.length > 0 && (
          <ul data-look={stage.beside.length > CARDS_BESIDE ? "rows" : "cards"}>{cards(stage.beside)}</ul>
        )}
      </div>
      {stage.rest.length > 0 && <ul className="wiki-patch-video-shelf">{cards(stage.rest)}</ul>}
      {stage.gate === "between" && gate}
      {stage.before.length > 0 && <ul className="wiki-patch-video-shelf">{cards(stage.before)}</ul>}
      <VideoTheater
        video={playing}
        playlist={playable}
        heading={heading}
        onSelect={videoParam.select}
        onClose={videoParam.close}
      />
    </PatchPanel>
  )
}

/**
 * A hero's videos of this patch, from its change card: plays the first, the rest follow in the theater. When none of
 * them plays here, it opens the tab of the videos.
 */
export function HeroPatchVideoButton({ variantId, heroId }: { variantId: string; heroId: string | undefined }) {
  const text = useWikiText()
  const navigate = useNavigate()
  const { stepTo } = usePatchPlaces()
  const videoParam = useVideoParam()
  const query = usePatchVideos(variantId)
  const own = (query.data ?? []).filter((video) => video.subjectKind === "HERO" && video.subjectId === heroId)
  const first = own.find(canPlayHere)
  if (!heroId || !own.length) return null
  return (
    <button
      type="button"
      className="wiki-patch-hero-video"
      onClick={() => {
        if (first) return videoParam.open(first)
        const { to, ...step } = stepTo({ part: "video" })
        void navigate(to, step)
      }}
    >
      <WikiIcon name="play" size={12} />
      {text("Video", "Video")}
      {own.length > 1 && <b>{own.length}</b>}
    </button>
  )
}
