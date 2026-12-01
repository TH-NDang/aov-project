import type { VideoLink, YouTubeOrigins } from "@aov/community-contracts"
import { youtubeVideoId } from "./vod"

/** Other videos a match or a game may carry beside its main one, as the service allows. */
export const MAX_OTHER_VIDEOS = 10
export const MAX_VIDEO_LABEL = 120

/** A YouTube link that names a channel, not one of its videos. */
export const isChannelLink = (url: string) =>
  /^https?:\/\/(www\.|m\.)?youtube\.com\//i.test(url.trim()) && !youtubeVideoId(url)

/** Two links of one video: the same YouTube video, or the same text where either is no YouTube video. */
export function sameVideo(a?: string | null, b?: string | null) {
  const left = (a ?? "").trim()
  const right = (b ?? "").trim()
  if (!left || !right) return false
  const [one, two] = [youtubeVideoId(left), youtubeVideoId(right)]
  return one && two ? one === two : left === right
}

type Videos = { sourceUrl?: string | null; otherVideos?: VideoLink[] | null }

/**
 * The other videos once `url` becomes the main one: `url` leaves them, and the main video it replaces joins them first
 * when `keep` says so, under `label`, such as the name of the channel that published it. Nothing is lost by changing the
 * main video: the old one stays a click away.
 */
export function othersAfterMain(content: Videos, url: string, keep: boolean, label?: string | null): VideoLink[] {
  const before = (content.sourceUrl ?? "").trim()
  const others = (content.otherVideos ?? []).filter((link) => !sameVideo(link.url, url))
  if (!keep || !before || sameVideo(before, url) || others.some((link) => sameVideo(link.url, before))) return others
  return [{ url: before, label: label?.trim() || null }, ...others].slice(0, MAX_OTHER_VIDEOS)
}

/**
 * The content with `url` as its main video. With `kept`, the main video it replaces stays among its other videos under
 * that label; the other videos are written only where they change.
 */
export function withMainVideo<T extends Videos>(content: T, url: string, kept: { label: string | null } | null): T {
  const others = othersAfterMain(content, url, !!kept, kept?.label)
  return sameLinks(others, content.otherVideos)
    ? { ...content, sourceUrl: url }
    : { ...content, sourceUrl: url, otherVideos: others }
}

/** Whether two lists name the same videos under the same labels, in the same order. */
export function sameLinks(a?: VideoLink[] | null, b?: VideoLink[] | null) {
  const left = a ?? []
  const right = b ?? []
  return (
    left.length === right.length &&
    left.every(
      (link, index) => link.url === right[index]!.url && (link.label ?? null) === (right[index]!.label ?? null),
    )
  )
}

/** What is wrong with a link typed as another video, in the words of the form; null when it can be kept. */
export function otherVideoProblem(url: string, label: string, main: string | null | undefined, others: VideoLink[]) {
  const typed = url.trim()
  if (!/^https?:\/\/\S+$/i.test(typed)) return "Link cần bắt đầu bằng https:// hoặc http://."
  if (label.trim().length > MAX_VIDEO_LABEL) return `Tên ngắn hơn ${MAX_VIDEO_LABEL} ký tự.`
  if (sameVideo(typed, main)) return "Đây là video chính."
  if (others.some((link) => sameVideo(link.url, typed))) return "Video này đã có trong danh sách."
  if (others.length >= MAX_OTHER_VIDEOS) return `Tối đa ${MAX_OTHER_VIDEOS} video khác.`
  return null
}

/**
 * Who published a video. `official` says whether that channel is one of the tournament's own, null where the tournament
 * links no channel to compare with.
 */
export type VideoOrigin = { channelId: string; channelTitle: string | null; official: boolean | null }

/** The origin of the video of a link, null while YouTube has not answered or does not know the video. */
export function videoOrigin(origins: YouTubeOrigins | null | undefined, url?: string | null): VideoOrigin | null {
  const id = youtubeVideoId(url)
  const video = id ? origins?.videos.find((row) => row.id === id) : undefined
  if (!origins || !video) return null
  const official = origins.channels.length ? origins.channels.some((row) => row.id === video.channelId) : null
  return { channelId: video.channelId, channelTitle: video.channelTitle, official }
}

/** The channel links among the links of a tournament, its main event and its organizer, each once. */
export function officialChannelLinks(...lists: (readonly { url: string }[] | null | undefined)[]) {
  return [...new Set(lists.flatMap((list) => (list ?? []).map((link) => link.url.trim()).filter(isChannelLink)))]
}
