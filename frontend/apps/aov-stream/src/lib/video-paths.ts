import type { FeedVideo } from "@aov/community-contracts"

/** What a Short goes on with: those about one subject (`kind:id`), or those of the channel with this page code. */
export type ShortsList = { about?: string; channel?: string }

/** Where a video is watched: a long one with what follows it, a Short in the list that swipes. */
export function videoPath(video: Pick<FeedVideo, "id" | "form">, list: ShortsList = {}) {
  if (video.form !== "SHORT") return `/videos/${encodeURIComponent(video.id)}`
  return `/shorts/${encodeURIComponent(video.id)}${shortsSearch(list)}`
}

export function shortsSearch({ about, channel }: ShortsList) {
  const search = new URLSearchParams({ ...(about ? { about } : {}), ...(channel ? { channel } : {}) }).toString()
  return search && `?${search}`
}
