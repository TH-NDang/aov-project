import type { YouTubeVideo, YouTubeVideoPage } from "@aov/community-contracts"

/** A length as a player shows it: `4:05`, `1:02:03`. */
export function videoLength(seconds: number) {
  const whole = Math.max(0, Math.round(seconds))
  const [hours, minutes, rest] = [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60]
  const pad = (value: number) => String(value).padStart(2, "0")
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`
}

const compactFormats = new Map<string, Intl.NumberFormat>()

/** A count in the reader's locale, shortened the way YouTube shortens it: 1,5 Tr, 52 N, 1.5M, 52K. */
export function compactCount(value: number, locale: string) {
  let format = compactFormats.get(locale)
  if (!format)
    compactFormats.set(
      locale,
      (format = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 })),
    )
  return format.format(value)
}

/** The newest uploads, then each older part, without the videos a later part repeats. */
export function channelVideos(latest: YouTubeVideo[], older: YouTubeVideoPage[]) {
  const seen = new Set<string>()
  return [...latest, ...older.flatMap((page) => page.videos)].filter((video) => {
    if (seen.has(video.id)) return false
    seen.add(video.id)
    return true
  })
}

/** Shorts go to their own row; every other upload is a video. */
export function splitShorts(videos: YouTubeVideo[]) {
  return {
    videos: videos.filter((video) => !video.shortForm),
    shorts: videos.filter((video) => video.shortForm),
  }
}

/** The pictures YouTube keeps of a video: 1280×720 where it was uploaded in HD, 320×180 for every video. */
export function videoPicture(videoId: string, size: "hq720" | "mqdefault") {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/${size}.jpg`
}

/** YouTube's own page that asks the reader to subscribe; subscribing is only possible there. */
export const subscribeUrl = (channelId: string) =>
  `https://www.youtube.com/channel/${encodeURIComponent(channelId)}?sub_confirmation=1`

export const watchUrl = (videoId: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`

/** The privacy-enhanced player on its own, for a window of its own: it plays at once from the second it was at. */
export const floatUrl = (videoId: string, second: number) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&playsinline=1${
    second >= 1 ? `&start=${Math.floor(second)}` : ""
  }`
