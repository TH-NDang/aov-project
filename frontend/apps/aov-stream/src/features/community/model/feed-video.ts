import type { FeedVideo } from "@aov/community-contracts"
import { libraryTitle } from "@aov/ui/lib/video-library"

/** A video's title without the emoji around it and the channel's name at its end, which stands beside it. */
export const feedVideoTitle = ({ title, channel }: Pick<FeedVideo, "title" | "channel">) =>
  libraryTitle({ title, channel: { title: channel.name } })
