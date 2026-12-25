import type { SkinRankKey } from "@aov/ui/components/skin-tier-marks"
import type { SkinAcquisitionMethod, SkinEntry, SkinGroup } from "./skin-api"

/** The ranks of the tier filter, highest first. */
export const SKIN_RANKS: readonly SkinRankKey[] = ["sss-plus", "sss", "ss-plus", "ss", "s-plus", "s", "a"]

/** The rank a skin label names at the start of its code (`s-plus-huu-han-vn-1` is S+), or null for a theme label. */
export function skinRankOf(code: string | undefined): SkinRankKey | null {
  const rank = /^(?:bac-)?(sss|ss|s|a)(-plus)?(?:-|$)/.exec(code ?? "")
  return rank ? ((rank[1] + (rank[2] ?? "")) as SkinRankKey) : null
}

/** Themes in the order the filter lists them; a group an editor adds later follows them by name. */
const THEME_ORDER = [
  "theme-thuong-hang",
  "theme-so-su-menh",
  "theme-hop-tac",
  "theme-giai-dau",
  "theme-aov-day",
  "theme-tan-xuan",
  "theme-sinh-nhat",
  "theme-le-hoi",
  "theme-series",
]

/** A choice of the tier filter: a rank, or a theme group of skin labels. */
export type TierOption =
  { value: string; kind: "rank"; rank: SkinRankKey } | { value: string; kind: "theme"; group: string; name: string }

/** A theme's value in the address: its group code without the prefix every theme shares. */
const themeValue = (group: string) => group.replace(/^theme-/, "")

/** What the tier of a skin is read from: its label's code and the group the label is filed under. */
export interface SkinTierFacts {
  rarityCode?: string
  badge?: { code?: string; group?: string | null }
}

/**
 * The tier filter's choices for these skins: every rank that some label names, then every theme group that holds a
 * label in use. A label that names both (S+ AOV Day) is found under each.
 */
export function tierOptions(
  skins: readonly SkinTierFacts[],
  groups: readonly SkinGroup[],
  locale: string,
): TierOption[] {
  const ranks = new Set<SkinRankKey>()
  const themes = new Set<string>()
  for (const skin of skins) {
    const rank = skinRankOf(skin.rarityCode ?? skin.badge?.code)
    if (rank) ranks.add(rank)
    if (skin.badge?.group) themes.add(skin.badge.group)
  }
  const { compare } = new Intl.Collator(locale, { sensitivity: "base" })
  const order = (code: string) => (THEME_ORDER.includes(code) ? THEME_ORDER.indexOf(code) : THEME_ORDER.length)
  const themeGroups = groups
    .filter((group) => group.kind === "THEME" && themes.has(group.code))
    .sort((a, b) => order(a.code) - order(b.code) || compare(a.name, b.name))
  return [
    ...SKIN_RANKS.filter((rank) => ranks.has(rank)).map((rank) => ({ value: rank, kind: "rank" as const, rank })),
    ...themeGroups.map((group) => ({
      value: themeValue(group.code),
      kind: "theme" as const,
      group: group.code,
      name: group.name,
    })),
  ]
}

/** Whether a skin is one of the tier filter's choice; an empty value keeps every skin. */
export function matchesTier(skin: SkinEntry, value: string) {
  if (!value) return true
  if ((SKIN_RANKS as readonly string[]).includes(value))
    return skinRankOf(skin.rarityCode ?? skin.badge?.code) === value
  return !!skin.badge?.group && themeValue(skin.badge.group) === value
}

/**
 * The tier choice that stands for an exact label from an older address (`?rarity=s-plus-huu-han-vn-3`): its rank,
 * or the theme its group belongs to.
 */
export function tierForLabel(code: string, skins: readonly SkinEntry[], groups: readonly SkinGroup[]) {
  const rank = skinRankOf(code)
  if (rank) return rank
  const group = skins.find((skin) => (skin.rarityCode ?? skin.badge?.code) === code)?.badge?.group
  return group && groups.some((entry) => entry.code === group && entry.kind === "THEME") ? themeValue(group) : ""
}

/** The ways a skin can be obtained, in the order the filter lists them. */
export const OBTAIN_WAYS = ["voucher", "event", "battle-pass", "rank-reward", "not-open", "other"] as const
export type ObtainWay = (typeof OBTAIN_WAYS)[number]

/** A skin the market never got has no way there; the region filter finds it instead. */
const SHOP_WAYS: Record<Exclude<SkinAcquisitionMethod, "NOT_RELEASED">, ObtainWay> = {
  VOUCHER: "voucher",
  EVENT: "event",
  NOT_OPEN: "not-open",
  OTHER: "other",
}

/**
 * How a skin is obtained: what the shop says today, and the battle pass or the season reward its label comes from.
 * A skin can be found under more than one way, such as an old battle pass skin now sold for vouchers. The shop's
 * "another way" is left out when the label already says which way.
 */
export function obtainWays(skin: SkinEntry): ObtainWay[] {
  const ways: ObtainWay[] = []
  if (skin.badge?.group === "theme-so-su-menh") ways.push("battle-pass")
  if (skin.badge?.group === "theme-thuong-hang") ways.push("rank-reward")
  const method = skin.acquisition?.method
  const shop = method && method !== "NOT_RELEASED" ? SHOP_WAYS[method] : undefined
  if (shop && !(shop === "other" && ways.length)) ways.push(shop)
  return ways
}

/** The ways some of these skins are obtained, in the filter's order. */
export function obtainOptions(skins: readonly SkinEntry[]): ObtainWay[] {
  const found = new Set(skins.flatMap(obtainWays))
  return OBTAIN_WAYS.filter((way) => found.has(way))
}

export function isObtainWay(value: string): value is ObtainWay {
  return (OBTAIN_WAYS as readonly string[]).includes(value)
}
