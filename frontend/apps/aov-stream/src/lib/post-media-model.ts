/** How a video link is shown: YouTube plays inline, other platforms open in a new tab. */
export type VideoEmbed = { kind: "youtube"; src: string } | { kind: "link"; platform: string; href: string }

const youtubeId = /^[\w-]{11}$/

/** The privacy-enhanced YouTube player for watch, short, live and youtu.be links; a link card otherwise. */
export function videoEmbed(url: string): VideoEmbed | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null
  const host = parsed.hostname.replace(/^(www|m)\./, "")
  let id: string | null = null
  if (host === "youtu.be") id = parsed.pathname.slice(1)
  else if (host === "youtube.com") {
    const [, section, value] = parsed.pathname.split("/")
    id =
      section === "watch" ? parsed.searchParams.get("v") : ["shorts", "live", "embed"].includes(section) ? value : null
  }
  if (id && youtubeId.test(id)) return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}` }
  const platform = host.endsWith("facebook.com")
    ? "Facebook"
    : host.endsWith("tiktok.com")
      ? "TikTok"
      : host.endsWith("twitch.tv")
        ? "Twitch"
        : host.endsWith("youtube.com")
          ? "YouTube"
          : host
  return { kind: "link", platform, href: parsed.toString() }
}

/**
 * The picture YouTube keeps for a video. `hqdefault` exists for every video; it is 4:3 with bars above and below a
 * 16:9 frame, which a 16:9 box with `object-fit: cover` crops away. `mqdefault` is smaller and 16:9 without bars,
 * for tiles of any shape. `hq720` is sharp at the width of a feed, and missing for a video that is not in HD.
 */
export function videoPoster(embed: VideoEmbed, size: "hqdefault" | "mqdefault" | "hq720" = "hqdefault") {
  return embed.kind === "youtube" ? `https://i.ytimg.com/vi/${embed.src.split("/").pop()}/${size}.jpg` : null
}

/** Pictures a post shows in its grid; the rest are counted on the last one and open in the viewer. */
export const SHOWN_IMAGES = 3

/** The pictures of a post's grid, and how many more it carries. */
export function imageGrid(urls: readonly string[]) {
  return { shown: urls.slice(0, SHOWN_IMAGES), more: Math.max(0, urls.length - SHOWN_IMAGES) }
}

/**
 * The address of a YouTube player that starts at once: with sound when the reader pressed play, without when it starts
 * by itself as the post comes on screen; inline on a phone either way.
 */
export function playerSource(embed: Extract<VideoEmbed, { kind: "youtube" }>, muted: boolean) {
  const query = new URLSearchParams({ autoplay: "1", playsinline: "1", ...(muted ? { mute: "1" } : {}) })
  return `${embed.src}?${query}`
}

/** The 16:9 picture YouTube keeps for a video link. Other platforms offer none without asking them. */
export function videoThumbnail(url?: string | null) {
  const embed = url ? videoEmbed(url) : null
  return embed ? videoPoster(embed, "mqdefault") : null
}
