import { useMemo } from "react"
import { gameOfHero, libraryCategoryName, type LibraryVideo } from "@aov/ui/lib/video-library"
import { useWikiContext } from "../../context/wiki-context"
import type { PublicVideo } from "../videos/video-model"
import { VideoTheater } from "../videos/video-theater"
import { useHeroFaces } from "./use-hero-faces"

const NO_HEROES: readonly string[] = []

/** A video of an official channel in the shape the Wiki's theater plays. */
function asPublicVideo(video: LibraryVideo, startSeconds: number): PublicVideo {
  return {
    id: video.id,
    subjectKind: "HERO",
    subjectId: "",
    subjectKey: null,
    purpose: "OTHER",
    title: video.title,
    note: null,
    url: `https://www.youtube.com/watch?v=${video.id}`,
    provider: "YOUTUBE",
    providerVideoId: video.id,
    startSeconds,
    durationSeconds: video.durationSeconds,
    channelName: video.channel.title,
    publishedOn: video.publishedAt.slice(0, 10),
    publishedAt: video.publishedAt,
    patchVariantId: null,
  }
}

/**
 * Long videos of official channels in the Wiki's theater, the list they were opened from beside the player. One that
 * follows a player through a match lists its games under the title, each with the hero played, as jumps.
 */
export function OfficialVideoTheater({
  videos,
  openId,
  heading,
  about = NO_HEROES,
  outdated,
  onSelect,
  onClose,
}: {
  videos: readonly LibraryVideo[]
  openId: string | null
  heading: string
  /** The heroes the list is about: a video of several games starts at the first one that plays them. */
  about?: readonly string[]
  /** Why a video shows its hero as it no longer is; null for one that still holds. */
  outdated?: (video: LibraryVideo) => string | null
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const { locale } = useWikiContext()
  const faces = useHeroFaces()
  const { playlist, categories, reasons } = useMemo(
    () => ({
      playlist: videos.map((video) => asPublicVideo(video, gameOfHero(video, about)?.seconds ?? 0)),
      categories: new Map(videos.map((video) => [video.id, libraryCategoryName(video.category, locale)])),
      reasons: new Map(videos.map((video) => [video.id, outdated?.(video) ?? null])),
    }),
    [videos, about, locale, outdated],
  )
  const games = useMemo(
    () =>
      new Map(
        videos.map((video) => [
          video.id,
          video.games.map(({ seconds, pick, heroId }) => {
            const face = heroId ? faces.get(heroId) : undefined
            return { seconds, name: face?.name ?? pick, face: face?.head ?? null }
          }),
        ]),
      ),
    [videos, faces],
  )
  const video = playlist.find((row) => row.id === openId) ?? null
  return (
    <VideoTheater
      video={video}
      playlist={playlist}
      heading={heading}
      label={(row) => categories.get(row.id) ?? ""}
      parts={(row) => games.get(row.id) ?? []}
      outdated={(row) => reasons.get(row.id) ?? null}
      onSelect={(row) => onSelect(row.id)}
      onClose={onClose}
    />
  )
}
