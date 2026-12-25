import { changeKindRank } from "@aov/ui/lib/change-kinds"
import { HERO_ROLES, type HeroPosition, type HeroRole } from "./hero-classifications.ts"

/** Where a change stands among the others of its patch. */
export interface ChangeStanding {
  /** What the patch did to it. */
  kind?: string | null
  /** The place of its group among the groups: a hero's role, an item's shop group, an enchantment's branch. */
  group?: number
  /** How high it is in the game: an item's or an enchantment's tier. */
  tier?: number | null
  /** Its place among those of its group and tier, such as its row in the shop. */
  place?: number | null
}

/** From this many entries of one kind on, they stand in groups under the groups' names; fewer only keep their order. */
export const GROUPED_FROM = 6

const last = Number.MAX_SAFE_INTEGER

/**
 * The changes of a patch in the order readers look for them: by what the patch did, what came out first and what left
 * the game last; then by group; then from the highest tier down. What is not known of an entry puts it after those it
 * is known of, and entries that stand level keep the order they were recorded in.
 */
export function inPatchOrder<T>(entries: readonly T[], standingOf: (entry: T) => ChangeStanding): T[] {
  return entries
    .map((entry) => ({ entry, at: standingOf(entry) }))
    .sort(
      ({ at: a }, { at: b }) =>
        changeKindRank(a.kind ?? "UPDATED") - changeKindRank(b.kind ?? "UPDATED") ||
        (a.group ?? last) - (b.group ?? last) ||
        (b.tier ?? 0) - (a.tier ?? 0) ||
        (a.place ?? last) - (b.place ?? last),
    )
    .map(({ entry }) => entry)
}

/** The place of a group among the groups of its part, by their codes in order; undefined for one that is not there. */
export function groupStanding(code: string | null | undefined, order: readonly string[]) {
  const at = code ? order.indexOf(code) : -1
  return at < 0 ? undefined : at
}

const ROLES = HERO_ROLES.map(({ value }) => value)

/** The roles each lane asks for, the one it asks for most first; the lanes stand in the order they speak for a hero. */
const LANE_ROLES: readonly (readonly [HeroPosition, readonly HeroRole[]])[] = [
  ["TOP", ["WARRIOR", "TANK"]],
  ["JUNGLE", ["ASSASSIN", "WARRIOR"]],
  ["MID", ["MAGE", "ASSASSIN"]],
  ["DRAGON", ["MARKSMAN"]],
  ["SUPPORT", ["TANK", "SUPPORT"]],
]

/**
 * Heroes whose lanes speak for the wrong one of their two roles: played in the top lane or the middle at times, but
 * with the health and armour of the other role.
 */
const LEAD_ROLES: Readonly<Record<string, HeroRole>> = { gildur: "SUPPORT", roxie: "TANK", wiro: "TANK" }

/** What a hero list or a hero's page says of the parts it plays. */
export interface PlayedHero {
  code?: string
  roles?: readonly HeroRole[]
  positions?: readonly HeroPosition[]
}

/**
 * The role a hero is grouped under. The game data lists two roles side by side without saying which one leads, so the
 * lanes a hero is played in decide: a warrior and assassin of the jungle is an assassin first, one of the top lane a
 * warrior. Without lanes it is the first of its roles in the order of the hero library.
 */
export function leadRole(hero: PlayedHero | undefined): HeroRole | undefined {
  const held = ROLES.filter((role) => hero?.roles?.includes(role))
  if (held.length < 2) return held[0]
  const known = LEAD_ROLES[hero?.code ?? ""]
  if (known && held.includes(known)) return known
  const asked = LANE_ROLES.filter(([lane]) => hero?.positions?.includes(lane)).flatMap(([, roles]) => roles)
  return asked.find((role) => held.includes(role)) ?? held[0]
}

/** The place of a role among the roles. */
export const roleStanding = (role: HeroRole | undefined) => groupStanding(role, ROLES)

/** Entries in the order of a patch as runs of one group or tier: each value `partOf` gives, with its entries. */
export function inRuns<T, P>(entries: readonly T[], partOf: (entry: T) => P) {
  const runs = new Map<P, T[]>()
  for (const entry of entries) {
    const part = partOf(entry)
    runs.set(part, [...(runs.get(part) ?? []), entry])
  }
  return [...runs].map(([part, held]) => ({ part, entries: held }))
}
