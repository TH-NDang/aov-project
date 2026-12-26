import type { PublicVideo } from "../components/videos/video-model"
import type { PatchMarketRelease } from "./updates-api"

/** When a video went up; a row with only its day counts from noon in Vietnam, where the channel posts. */
export function videoMoment(video: Pick<PublicVideo, "publishedAt" | "publishedOn">) {
  if (video.publishedAt) return Date.parse(video.publishedAt)
  return video.publishedOn ? Date.parse(`${video.publishedOn}T12:00:00+07:00`) : null
}

/** When the patch reached the market whose videos these are: its exact moment, or the start of its day there. */
export function releaseMoment(release: PatchMarketRelease | undefined) {
  if (!release) return null
  if (release.effectiveAt) return Date.parse(release.effectiveAt)
  if (!release.effectiveOn) return null
  const noon = Date.parse(`${release.effectiveOn}T12:00:00Z`)
  const offset = new Intl.DateTimeFormat("en-US", { timeZone: release.timeZone, timeZoneName: "longOffset" })
    .formatToParts(noon)
    .find((part) => part.type === "timeZoneName")
    ?.value.match(/GMT([+-]\d{2}):(\d{2})/)
  const minutes = offset ? Number(offset[1]) * 60 + Math.sign(Number(offset[1])) * Number(offset[2]) : 0
  return Date.parse(`${release.effectiveOn}T00:00:00Z`) - minutes * 60_000
}

/** The patch's videos oldest first, and where the release falls among them. */
export function splitAtRelease<T extends Pick<PublicVideo, "publishedAt" | "publishedOn">>(
  videos: readonly T[],
  releaseAt: number | null,
) {
  const ordered = [...videos].sort(
    (a, b) => (videoMoment(a) ?? Number.POSITIVE_INFINITY) - (videoMoment(b) ?? Number.POSITIVE_INFINITY),
  )
  if (releaseAt === null) return { ordered, firstAfter: -1 }
  const firstAfter = ordered.findIndex((video) => (videoMoment(video) ?? Number.POSITIVE_INFINITY) >= releaseAt)
  return { ordered, firstAfter: firstAfter === -1 ? ordered.length : firstAfter }
}

/** The videos as their tab lays them out: one large, a few beside it, the rest under them, then those before the release. */
export interface VideoStage<T> {
  lead: T
  beside: T[]
  rest: T[]
  /** Where the release stands: over everything, when nothing is from after it; between the two sides; or nowhere. */
  gate: "above" | "between" | null
  before: T[]
}

/** The videos about the whole patch that lead first: one that looks back on it tells more than one that looks ahead. */
const LEADING = ["PATCH_REVIEW", "PATCH_OVERVIEW", "PATCH_PREVIEW"]
/** How many videos stand beside the large one. */
const BESIDE = 4

/**
 * Splits a patch's videos, given oldest first, into what stands where, newest first. The large one is about the whole
 * patch when there is such a video on the newer side of the release.
 */
export function stageVideos<T extends Pick<PublicVideo, "subjectKind" | "purpose">>(
  ordered: readonly T[],
  firstAfter: number,
): VideoStage<T> | null {
  if (!ordered.length) return null
  const split = firstAfter === -1 ? 0 : firstAfter
  const newer = ordered.slice(split).reverse()
  const older = ordered.slice(0, split).reverse()
  const side = newer.length ? newer : older
  const rank = (video: T) => {
    if (video.subjectKind !== "PATCH") return LEADING.length + 1
    const place = LEADING.indexOf(video.purpose)
    return place === -1 ? LEADING.length : place
  }
  const lead = side.reduce((best, video) => (rank(video) < rank(best) ? video : best))
  const others = side.filter((video) => video !== lead)
  return {
    lead,
    beside: others.slice(0, BESIDE),
    rest: others.slice(BESIDE),
    gate: firstAfter === -1 || !older.length ? null : newer.length ? "between" : "above",
    before: newer.length ? older : [],
  }
}
