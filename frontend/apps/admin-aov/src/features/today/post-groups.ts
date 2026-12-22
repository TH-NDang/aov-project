import type { PublicationOverview, Variant } from "@/features/publishing/api/publication-overview"
import type { PatchNotePost } from "@/features/patch-watch/patch-watch-api"
import { postTitle, type PatchNoteRegion } from "@/features/patch-watch/patch-watch-model"
import { normalize } from "@/lib/text"
import { dayKeyInZone } from "@aov/ui/lib/time-zone"

/** The markets write one patch in posts of their own; Vietnam's comes first because the Wiki follows it. */
const REGION_ORDER: PatchNoteRegion[] = ["VN", "TH", "TW", "ID", "OTHER"]
const GAME_ZONE = "Asia/Ho_Chi_Minh"

const MONTHS: Record<string, number> = {}
const month = (number: number, ...names: string[]) => names.forEach((name) => (MONTHS[name] = number))
month(1, "january", "januari", "jan", "ม.ค.", "มกราคม")
month(2, "february", "februari", "feb", "ก.พ.", "กุมภาพันธ์")
month(3, "march", "maret", "mar", "มี.ค.", "มีนาคม")
month(4, "april", "apr", "เม.ย.", "เมษายน")
month(5, "may", "mei", "พ.ค.", "พฤษภาคม")
month(6, "june", "juni", "jun", "มิ.ย.", "มิถุนายน")
month(7, "july", "juli", "jul", "ก.ค.", "กรกฎาคม")
month(8, "august", "agustus", "aug", "agu", "ส.ค.", "สิงหาคม")
month(9, "september", "sep", "ก.ย.", "กันยายน")
month(10, "october", "oktober", "oct", "okt", "ต.ค.", "ตุลาคม")
month(11, "november", "nov", "พ.ย.", "พฤศจิกายน")
month(12, "december", "desember", "dec", "des", "ธ.ค.", "ธันวาคม")
const MONTH_NAME = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .map((name) => name.replaceAll(".", "\\."))
  .join("|")
const NAMED_DAY = new RegExp(`(\\d{1,2})\\s*(${MONTH_NAME})(?![a-z])\\s*(\\d{4})?`, "iu")
const NUMBERED_DAY = /(?<![\d.])(\d{1,2})\s*[./-]\s*(\d{1,2})(?:\s*[./-]\s*(\d{4}))?(?![\d.]*\d)/gu

const pad = (value: number) => String(value).padStart(2, "0")

/** Thai pages may count years from the Buddha: 2569 is 2026. */
const commonYear = (year: number) => (year > 2400 ? year - 543 : year)

/** The year that brings a day written without one closest to when the post went up. */
function nearestYear(monthDay: string, near: string) {
  const at = Date.parse(near)
  const year = Number(near.slice(0, 4))
  const distance = (candidate: number) => Math.abs(Date.parse(`${candidate}-${monthDay}`) - at)
  return [year - 1, year, year + 1].reduce((best, candidate) =>
    distance(candidate) < distance(best) ? candidate : best,
  )
}

/** The day a title names, as yyyy-mm-dd: the day the patch goes live, whichever day its post went up. */
export function titleDay(title: string, region: PatchNoteRegion, near: string) {
  const named = NAMED_DAY.exec(title)
  // A version number such as 1.58 can stand before the day, which is the one written with its year.
  const numbered = [...title.matchAll(NUMBERED_DAY)]
  const match = named ?? numbered.find((found) => found[3]) ?? numbered[0]
  if (!match) return null
  const [, first, second, written] = match
  // Taiwan writes the month first.
  const monthFirst = !named && region === "TW"
  const day = Number(monthFirst ? second : first)
  const monthNumber = named ? MONTHS[second!.toLowerCase()]! : Number(monthFirst ? first : second)
  if (day < 1 || day > 31 || monthNumber < 1 || monthNumber > 12) return null
  const monthDay = `${pad(monthNumber)}-${pad(day)}`
  return `${written ? commonYear(Number(written)) : nearestYear(monthDay, near)}-${monthDay}`
}

/** Posts of the update page that change nothing in the game; they never belong to a patch. */
const NOTICE = /xu phat|gia han|su kien/

/** What posts read together are about: a patch, a build of the test server, or a notice on its own. */
export type PostGroupKind = "PATCH" | "TEST" | "NOTICE"

export interface PostGroup {
  key: string
  kind: PostGroupKind
  /** The day the posts name; none for a notice, or when a title names no day. */
  day: string | null
  posts: PatchNotePost[]
}

const postedAt = (post: PatchNotePost) => post.publishedAt ?? post.firstSeenAt

/** Posts about one patch as one entry, in the order the newest of each came in. */
export function groupPosts(posts: readonly PatchNotePost[]): PostGroup[] {
  const groups = new Map<string, PostGroup>()
  for (const post of posts) {
    const title = postTitle(post)
    const day = titleDay(title, post.region, postedAt(post))
    const test = post.channel === "EXPERIMENTAL"
    const kind: PostGroupKind = test ? "TEST" : day && !NOTICE.test(normalize(title)) ? "PATCH" : "NOTICE"
    const key = kind !== "NOTICE" && day ? `${kind}:${day}` : post.id
    const group = groups.get(key)
    if (group) group.posts.push(post)
    else groups.set(key, { key, kind, day: kind === "NOTICE" ? null : day, posts: [post] })
  }
  for (const group of groups.values())
    group.posts.sort((a, b) => REGION_ORDER.indexOf(a.region) - REGION_ORDER.indexOf(b.region))
  return [...groups.values()]
}

/** The markets that wrote about it, each once. */
export const groupRegions = (group: PostGroup) => [...new Set(group.posts.map((post) => post.region))]

/** When the first post of the group went up. */
export const groupPostedAt = (group: PostGroup) => group.posts.map(postedAt).reduce((a, b) => (a < b ? a : b))

type Overview = Pick<PublicationOverview, "variants" | "releases">

/** The days a patch goes live, over every market that plans it. */
function releaseDays(variant: Pick<Variant, "id">, releases: Overview["releases"]) {
  return releases
    .filter((release) => release.variantId === variant.id && release.status !== "CANCELLED")
    .map((release) => release.effectiveOn ?? dayKeyInZone(release.effectiveAt, GAME_ZONE))
}

/** The patches of the overview, the newest first. */
export const newestPatches = (overview: Overview) =>
  [...overview.variants].sort((a, b) => b.rulesetOrdinal - a.rulesetOrdinal)

/** The recorded patch the posts are about: the one going live that day, or the build the test server had by then. */
export function patchOfGroup(group: PostGroup, overview: Overview): Variant | undefined {
  if (group.kind === "PATCH")
    return overview.variants.find((variant) => releaseDays(variant, overview.releases).includes(group.day!))
  if (group.kind !== "TEST") return undefined
  const day = group.day ?? groupPostedAt(group).slice(0, 10)
  return overview.variants
    .filter((variant) => variant.testOpenedOn && variant.testOpenedOn <= day)
    .filter((variant) => releaseDays(variant, overview.releases).every((released) => released > day))
    .sort((a, b) => b.testOpenedOn!.localeCompare(a.testOpenedOn!))[0]
}
