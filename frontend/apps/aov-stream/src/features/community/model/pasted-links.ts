import { videoEmbed } from "../../../lib/post-media-model.ts"

/**
 * A link somebody pasted, and what it most likely is. `sure` is false for an address that says neither. `key` is the same
 * for two addresses of one video, such as `youtu.be/…` and `youtube.com/watch?v=…`.
 */
export type PastedLink = { url: string; key: string; kind: "VIDEO" | "IMAGE"; sure: boolean }

const PLATFORMS = new Set(["YouTube", "Facebook", "TikTok", "Twitch"])
/** Sites that hold nothing but videos, beside the platforms the site knows by name. */
const VIDEO_SITE = /^(?:[\w-]+\.)*(?:fb\.watch|vimeo\.com|dailymotion\.com|dai\.ly)$/i
const VIDEO_FILE = /\.(?:mp4|webm|mov|m3u8)$/i
const IMAGE_FILE = /\.(?:jpe?g|png|gif|webp|avif|bmp|svg)$/i

/** Addresses told from other words though they came without `https://`: a known platform, `www.`, or a file. */
const PLATFORM = String.raw`(?:(?:www|m|vt|vm)\.)?(?:youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com|twitch\.tv)\/`
const BARE = new RegExp(
  String.raw`^(?:\/\/|${PLATFORM}|www\.[\w-]+\.|(?:[\w-]+\.)+[a-z]{2,}\/\S*\.(?:jpe?g|png|gif|webp|avif|mp4|webm)(?:[?#]|$))`,
  "i",
)
/** Any address a field may hold alone, where nothing but a link is asked for. */
const ADDRESS = /^(?:[\w-]+\.)+[a-z]{2,}\/\S+$/i

/** Where one link ends and the next begins with nothing but a mark between them, or nothing at all. */
const JOINT = new RegExp(String.raw`[,;|]+(?=https?:\/\/|${PLATFORM}|www\.)|(?<=[^\s/=?&:#%])(?=https?:\/\/)`, "gi")
/** What no link holds: spaces, quotes, brackets of a tag, and the marks of lists. */
const APART = /[\s<>"“”‘’`|\\{}^，；、•]+/

/**
 * The links in a pasted text, each once and in order, however they were set apart: by lines, spaces, commas, semicolons or
 * bars, as a numbered or dotted list, as Markdown or HTML, or run together. Words around them are left out, and a known
 * address without `https://` gets it.
 */
export function pastedLinks(text: string): PastedLink[] {
  const seen = new Set<string>()
  return text
    .replace(/&amp;/g, "&")
    .replace(JOINT, " ")
    .split(APART)
    .flatMap((word) => {
      const link = linkIn(word)
      if (!link || seen.has(link.key)) return []
      seen.add(link.key)
      return [link]
    })
}

/** The one link a field holds, where an address without `https://` is taken at its word. */
export function linkOf(value: string): PastedLink | null {
  const address = value.trim()
  return pastedLinks(address)[0] ?? (ADDRESS.test(address) ? known(`https://${address}`) : null)
}

function linkIn(word: string) {
  // What stands before the scheme belongs to a list or to Markdown: `1.https://…`, `[name](https://…)`.
  const scheme = word.search(/https?:\/\//i)
  if (scheme >= 0) return known(ended(word.slice(scheme)))
  const bare = ended(word.replace(/^(?:[-*+(['(]|\d+[.)]|.*\]\()+/, ""))
  return BARE.test(bare) ? known(`https://${bare.replace(/^\/\//, "")}`) : null
}

/** A link without the marks of the sentence after it; a closing bracket stays where the link opened one. */
function ended(link: string): string {
  const shorter = link.replace(/[.,;:!?'*]+$/, "")
  const last = shorter.at(-1)
  const opening = last === ")" ? "(" : last === "]" ? "[" : null
  if (opening && shorter.split(opening).length < shorter.split(last!).length) return ended(shorter.slice(0, -1))
  return shorter
}

function known(address: string): PastedLink | null {
  const url = address.replace(/^https?/i, (scheme) => scheme.toLowerCase())
  const embed = videoEmbed(url)
  if (!embed) return null
  const { hostname, pathname, search, searchParams } = new URL(url)
  // The front page of a site is neither a video nor a picture.
  if (!hostname.includes(".") || (pathname === "/" && !search)) return null
  if (embed.kind === "youtube")
    return { url, key: `${embed.src}#${searchParams.get("t") ?? ""}`, kind: "VIDEO", sure: true }
  const video = PLATFORMS.has(embed.platform) || VIDEO_SITE.test(hostname) || VIDEO_FILE.test(pathname)
  return { url, key: url, kind: video ? "VIDEO" : "IMAGE", sure: video || IMAGE_FILE.test(pathname) }
}

/** A field for one link. What the member says of it goes with the link: another kind than the guessed one, a note. */
export type LinkBox = {
  id: number
  value: string
  kind?: PastedLink["kind"]
  caption?: string
  /** The address that did not open as a picture. */
  broken?: string
}

let boxes = 0
export const linkBox = (value = ""): LinkBox => ({ id: ++boxes, value })

/**
 * The fields once `links` were pasted into the one of `at`: an empty field takes the first, a filled one keeps its own and
 * the rest follow in fields of their own. Those that stand in another field already are left out and counted.
 */
export function spread(rows: readonly LinkBox[], at: number, links: readonly PastedLink[]) {
  const index = rows.findIndex(({ id }) => id === at)
  const held = new Set(rows.map(({ value }) => linkOf(value)?.key))
  const fresh = links.filter(({ key }) => !held.has(key))
  if (!fresh.length) return { rows: [...rows], put: 0, twice: links.length }
  const filled = ({ value }: LinkBox) => !!value.trim()
  const next = fresh.map(({ url }) => linkBox(url))
  const here = rows[index]
  // The field pasted into stays the same one, so that the reader's place is not lost.
  if (here && !filled(here) && next[0]) next[0] = { ...here, value: next[0].value }
  const before = rows.slice(0, index + 1).filter(filled)
  return {
    rows: [...before, ...next, ...rows.slice(index + 1).filter(filled)],
    put: fresh.length,
    twice: links.length - fresh.length,
  }
}
