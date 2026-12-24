import type { Build, BuildHero, CaptureDetail, CaptureSummary, ReviewBuild } from "./builds-api"
import { normalize } from "@/lib/text"

/** The part of the "Chuan bi" screenshot that shows the build (items, enchantments, arcana, spell), in image pixels. */
export const PANEL = { x: 1410, y: 170, width: 855, height: 760, imageWidth: 2400, imageHeight: 1080 }

/** CSS that shows only {@link PANEL} of a full screenshot inside a box with the panel's aspect ratio. */
export function panelImageStyle() {
  return {
    width: `${(PANEL.imageWidth / PANEL.width) * 100}%`,
    left: `${(-PANEL.x / PANEL.width) * 100}%`,
    top: `${(-PANEL.y / PANEL.height) * 100}%`,
  }
}

/** The regions something is captured of, in the order the Wiki lists them; one it does not know yet comes last. */
const REGION_ORDER = ["VN", "TH", "TW", "ID"]

export function regionsOf(captures: CaptureSummary[]): string[] {
  const place = (code: string) => (REGION_ORDER.includes(code) ? REGION_ORDER.indexOf(code) : REGION_ORDER.length)
  return [...new Set(captures.map((capture) => capture.regionCode))].sort((a, b) => place(a) - place(b))
}

/** The newest capture of a region; the list holds the newest first. */
export const newestOf = (captures: CaptureSummary[], region: string | undefined) =>
  captures.find((capture) => capture.regionCode === region)

/** Why a hero of the capture has no builds. */
export const RESULT_LABELS: Record<BuildHero["result"], string> = {
  COLLECTED: "Không có bộ nào",
  NO_BUILDS: "Game không có bộ đề cử",
  FAILED: "Chụp lỗi",
}

/** The capture with every hero named as the Wiki names it; one the Wiki does not list keeps the name on the screen. */
export function namedLikeWiki(detail: CaptureDetail, names: ReadonlyMap<string, string> | undefined): CaptureDetail {
  if (!names) return detail
  const heroes = detail.heroes.map((hero) => ({ ...hero, wikiName: names.get(hero.heroCode ?? "") }))
  return { ...detail, heroes }
}

export const heroName = (hero: BuildHero) => hero.wikiName ?? hero.nameOnScreen

/** What the game calls the hero, where that is another name than the one shown. */
export const nameInGame = (hero: BuildHero) =>
  normalize(hero.nameOnScreen) === normalize(heroName(hero)) ? undefined : hero.nameOnScreen

export interface HeroView {
  query: string
  reviewOnly: boolean
}

export const openBuilds = (hero: BuildHero) => hero.builds.filter((build) => build.needsReview).length

/** Heroes in the order they were captured, narrowed by any of its names or code and, if asked, to those with builds in review. */
export function heroRows(detail: CaptureDetail, view: HeroView): BuildHero[] {
  const query = normalize(view.query.trim())
  return detail.heroes.filter(
    (hero) =>
      (!view.reviewOnly || openBuilds(hero) > 0) &&
      (!query || normalize(`${heroName(hero)} ${hero.nameOnScreen} ${hero.heroCode ?? ""}`).includes(query)),
  )
}

/** The builds of a hero that hold exactly the same, read and changed as one, as the Wiki lists them. */
export interface BuildSet {
  builds: Build[]
  /** The places these builds have on the game's screen, in order. */
  positions: number[]
}

export function buildSets(builds: Build[]): BuildSet[] {
  const sets: BuildSet[] = []
  const byContent = new Map<string, BuildSet>()
  for (const build of [...builds].sort((a, b) => a.position - b.position)) {
    // A build still in review is looked at on its own, whatever it holds.
    const key = build.needsReview ? null : build.contentKey
    const same = key ? byContent.get(key) : undefined
    if (same) {
      same.builds.push(build)
      same.positions.push(build.position)
      continue
    }
    const set = { builds: [build], positions: [build.position] }
    sets.push(set)
    if (key) byContent.set(key, set)
  }
  return sets
}

export const setName = ({ positions }: Pick<BuildSet, "positions">) => `Bộ ${positions.join(", ")}`

/** The next hero (after the given one, wrapping around) that still has a build waiting for review. */
export function nextHeroToReview(detail: CaptureDetail, heroId: string | null): BuildHero | null {
  const heroes = detail.heroes
  const start = heroes.findIndex((hero) => hero.heroId === heroId)
  for (let step = 1; step <= heroes.length; step++) {
    const hero = heroes[(start + step + heroes.length) % heroes.length]!
    if (openBuilds(hero) > 0 && hero.heroId !== heroId) return hero
  }
  return null
}

/** A draft of the build's content an editor changes before saving; slots are 1-based. */
export interface BuildDraft {
  items: (string | null)[]
  enchantments: (string | null)[]
  arcana: { arcanaId: string | null; quantity: number }[]
  spellId: string | null
  note: string
  needsReview: boolean
}

export function draftOf(build: Build): BuildDraft {
  const items = Array.from(
    { length: 6 },
    (_, index) => build.items.find((item) => item.slot === index + 1)?.itemId ?? null,
  )
  const enchantments = Array.from(
    { length: 5 },
    (_, index) => build.enchantments.find((entry) => entry.slot === index + 1)?.enchantmentId ?? null,
  )
  return {
    items,
    enchantments,
    arcana: build.arcana.map((entry) => ({ arcanaId: entry.arcanaId, quantity: entry.quantity })),
    spellId: build.spellId,
    note: build.note ?? "",
    needsReview: build.needsReview,
  }
}

/** Puts an item in a slot; one the build holds in another slot trades places with what stood here. */
export function withItem(draft: BuildDraft, slot: number, itemId: string | null): BuildDraft {
  const from = itemId ? draft.items.indexOf(itemId) : -1
  const items = draft.items.map((held, at) => (at === slot ? itemId : at === from ? draft.items[slot]! : held))
  return { ...draft, items }
}

/** Missing parts that keep a build from leaving review; the arcana page is optional. */
export function missingParts(draft: BuildDraft): string[] {
  const missing: string[] = []
  const items = draft.items.filter(Boolean).length
  const enchantments = draft.enchantments.filter(Boolean).length
  if (items < 6) missing.push(`${6 - items} ô trang bị`)
  if (enchantments < 5) missing.push(`${5 - enchantments} ô phù hiệu`)
  if (!draft.spellId) missing.push("phụ trợ")
  return missing
}

/** What is sent for a changed build; one that lacks a part stays in review, as the server asks. */
export function reviewBodyOf(build: Build, draft: BuildDraft): ReviewBuild {
  const note = draft.note.trim()
  return {
    expectedVersion: build.version,
    items: draft.items.flatMap((itemId, index) => (itemId ? [{ slot: index + 1, itemId }] : [])),
    enchantments: draft.enchantments.flatMap((enchantmentId, index) =>
      enchantmentId ? [{ slot: index + 1, enchantmentId }] : [],
    ),
    arcana: draft.arcana.flatMap((entry) =>
      entry.arcanaId ? [{ arcanaId: entry.arcanaId, quantity: entry.quantity }] : [],
    ),
    spellId: draft.spellId,
    playerName: build.playerName,
    playerPower: build.playerPower,
    playerWinRate: build.playerWinRate,
    needsReview: draft.needsReview || missingParts(draft).length > 0,
    note: note || null,
  }
}
