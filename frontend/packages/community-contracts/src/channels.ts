/**
 * The YouTube channel behind one of a page's links (03, ADR-034). Name, handle, pictures and counts come from the
 * YouTube Data API and are absent without it; `more` says whether older uploads can be asked for.
 */
export type YouTubeChannel = {
  id: string
  title: string
  handle: string | null
  description: string | null
  avatarUrl: string | null
  bannerUrl: string | null
  subscriberCount: number | null
  videoCount: number | null
  url: string
  videos: YouTubeVideo[]
  more: boolean
}
/**
 * The channel of one page in a list (03, ADR-034): `url` is the page's first link that names a YouTube channel, and
 * `channel` is null when it cannot be read now or YouTube does not know it.
 */
export type YouTubePageChannel = { pageId: string; url: string; channel: YouTubeChannel | null }
/** The channels of several pages in one answer; a page that is not published or links no channel is left out. */
export type YouTubePageChannels = { items: YouTubePageChannel[] }
/** A stream that is on, or one announced for later. */
export type YouTubeBroadcast = "LIVE" | "UPCOMING"
/** The lists YouTube keeps of a channel's uploads: long videos, Shorts, and broadcasts that are on or over. */
export type YouTubeUploadForm = "VIDEO" | "SHORT" | "LIVE"
/**
 * Length, views and broadcast come from the Data API, as does `streamed`, which marks a broadcast even once it is over;
 * `shortForm` comes from the channel's feed or its list of Shorts. `otherGame` marks a video whose title names another
 * game; an answer the browser kept from before has none.
 */
export type YouTubeVideo = {
  id: string
  title: string
  publishedAt: string
  durationSeconds: number | null
  viewCount: number | null
  broadcast: YouTubeBroadcast | null
  shortForm: boolean
  streamed: boolean
  otherGame?: boolean
}
/** Older uploads, newest first; `nextPageToken` asks for the ones after them. */
export type YouTubeVideoPage = { videos: YouTubeVideo[]; nextPageToken: string | null }
/**
 * Who published each video and which channel each channel link points to (04). Admin compares the two to tell a
 * broadcast of the tournament's own channels from a re-stream of it. A video or a link YouTube does not know is left out.
 */
export type YouTubeOrigins = { videos: YouTubeVideoOrigin[]; channels: YouTubeChannelOrigin[] }
export type YouTubeVideoOrigin = { id: string; title: string; channelId: string; channelTitle: string | null }
export type YouTubeChannelOrigin = { url: string; id: string; title: string | null }
