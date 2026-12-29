import type { FeedVideo, FeedVideoChannel, YouTubeUploadForm, YouTubeVideo } from "@aov/community-contracts"

/** Which of a channel's lists an upload stands in. */
export const uploadForm = ({
  shortForm,
  streamed,
  broadcast,
}: Pick<YouTubeVideo, "shortForm" | "streamed" | "broadcast">): YouTubeUploadForm =>
  shortForm ? "SHORT" : streamed || broadcast ? "LIVE" : "VIDEO"

/** An upload as the feed and the page that plays it know a video. The heroes it is about are read with that page. */
export const channelVideo = (video: YouTubeVideo, channel: FeedVideoChannel): FeedVideo => ({
  id: video.id,
  form: video.shortForm ? "SHORT" : "VIDEO",
  title: video.title,
  publishedAt: video.publishedAt,
  durationSeconds: video.durationSeconds,
  viewCount: video.viewCount,
  broadcast: video.broadcast,
  subjects: [],
  channel,
})
