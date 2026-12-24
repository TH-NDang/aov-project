import type { FeedVideo } from "@aov/community-contracts"

/** Where a video is watched: a long one with what follows it, a Short in the list that swipes. */
export const videoPath = (video: Pick<FeedVideo, "id" | "form">, about?: string) =>
  video.form === "SHORT"
    ? `/shorts/${encodeURIComponent(video.id)}${about ? `?${new URLSearchParams({ about })}` : ""}`
    : `/videos/${encodeURIComponent(video.id)}`
