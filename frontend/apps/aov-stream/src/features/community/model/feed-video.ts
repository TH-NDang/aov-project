import { libraryTitle } from "@aov/ui/lib/video-library"
import { withoutLiveWord } from "../../../lib/live-model.ts"

type Titled = { title: string; channel: { name: string } }

/** A video's title without the emoji around it and the channel's name at its end, which stands beside it. */
export const feedVideoTitle = ({ title, channel }: Titled) => libraryTitle({ title, channel: { title: channel.name } })

/** The title of a broadcast, also without the word for live, which the mark on its picture says. */
export const liveTitle = (video: Titled) => withoutLiveWord(feedVideoTitle(video))
