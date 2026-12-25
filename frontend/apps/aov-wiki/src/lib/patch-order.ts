import { changeKindRank } from "@aov/ui/lib/change-kinds"
import { HERO_ROLES, type HeroRole } from "./hero-classifications.ts"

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

/**
 * The role a hero is grouped under: the first of its roles in the order the hero library lists them, since the game
 * data does not say which of two roles is a hero's main one.
 */
export const leadRole = (roles: readonly HeroRole[] | undefined) => ROLES.find((role) => roles?.includes(role))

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
