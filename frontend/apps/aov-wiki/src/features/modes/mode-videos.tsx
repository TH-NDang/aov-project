import { useQuery } from "@tanstack/react-query"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiText } from "../../context/wiki-context"
import { ArtVideoCard } from "../../components/videos/art-video-card"
import { useVideoParam, VideoGallery } from "../../components/videos/subject-videos"
import { subjectVideosQuery } from "../../components/videos/video-api"
import { canPlayHere } from "../../components/videos/video-player"
import { videoThumbnail, type PublicVideo } from "../../components/videos/video-model"
import { ModeHeading } from "./mode-ui"

const NO_VIDEOS: PublicVideo[] = []
const SECTION_ID = "mode-videos"

/** The mode's videos in the editors' order; none while the mode's id is not known. */
export function useModeVideos(modeId: string | undefined) {
  const query = useQuery({ ...subjectVideosQuery("GAME_MODE", modeId ?? ""), enabled: !!modeId })
  return query.data ?? NO_VIDEOS
}

/** The video that shows the mode best: the first introduction, else the first video that plays on the page. */
export function featuredModeVideo(videos: readonly PublicVideo[]) {
  const playable = videos.filter(canPlayHere)
  return playable.find((video) => video.purpose === "INTRO") ?? playable[0] ?? null
}

function goToVideos() {
  const section = document.getElementById(SECTION_ID)
  section?.scrollIntoView({ block: "start" })
  section?.focus({ preventScroll: true })
}

/**
 * The featured video on the mode's banner: a framed still that plays it in the theater where the reader is, and under
 * it the count of the mode's videos, which leads to the video section.
 */
export function ModeSpotlight({ videos }: { videos: readonly PublicVideo[] }) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const videoParam = useVideoParam()
  const featured = featuredModeVideo(videos)
  if (!featured) return null
  return (
    <ArtVideoCard
      className="wiki-mode-spotlight"
      still={videoThumbnail(featured, "mq")}
      label={featured.purpose === "INTRO" ? text("Giới thiệu", "Introduction") : text("Cách chơi", "How it plays")}
      title={featured.title}
      onPlay={() => videoParam.open(featured, "ALL")}
      more={
        !compact && videos.length > 1
          ? { label: text(`${videos.length} video`, `${videos.length} videos`), onClick: goToVideos }
          : undefined
      }
      small={compact}
    />
  )
}

/** Every video of the mode, whose theater also plays the banner's featured video. */
export function ModeVideos({ videos }: { videos: readonly PublicVideo[] }) {
  const text = useWikiText()
  if (!videos.length) return null
  return (
    <section
      id={SECTION_ID}
      className="wiki-mode-section wiki-mode-videos"
      aria-labelledby="mode-videos-title"
      tabIndex={-1}
    >
      <ModeHeading id="mode-videos-title" title={text("Video", "Videos")} count={videos.length} />
      <VideoGallery videos={videos} heading={text("Video", "Videos")} headless limit={6} />
    </section>
  )
}
