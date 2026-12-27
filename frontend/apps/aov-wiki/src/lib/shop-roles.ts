import { HERO_ROLES, type HeroRole } from "./hero-classifications.ts"

/**
 * The role behind each list of the in-game shop, by the name a place records (`ShopPlace.variant`): some season items
 * come in one version a role, and a hero only finds the version of its main role.
 */
const LIST_ROLES: Readonly<Record<string, HeroRole>> = {
  tank: "TANK",
  fighter: "WARRIOR",
  assassin: "ASSASSIN",
  mage: "MAGE",
  marksman: "MARKSMAN",
  support: "SUPPORT",
}

/** The supports who play as mages have the list of their own; the ones who play as tanks see the tanks'. */
const SUPPORT_LIST = { label: "Trợ thủ phép", english: "Mage support" }

const ROLES = HERO_ROLES.map((role, order) => ({
  order,
  role: role.value,
  glyph: role.glyph,
  ...(role.value === "SUPPORT" ? SUPPORT_LIST : { label: role.label, english: role.english }),
}))

export type ShopRole = (typeof ROLES)[number]

/** The role that finds an item at a place, or undefined when every hero does. */
export function shopRole(variant: string | null | undefined): ShopRole | undefined {
  const value = variant && LIST_ROLES[variant]
  return value ? ROLES.find((role) => role.role === value) : undefined
}

/**
 * The name the versions of one item share: the words their names start with, such as "Light Badge" for "Light Badge
 * (assassin)" and "Light Badge (marksman)". Names with no word in common give the first one.
 */
export function sharedItemName(names: readonly string[]) {
  const [first = [], ...rest] = names.map((name) => name.trim().split(/\s+/))
  let length = first.length
  for (const words of rest) {
    let same = 0
    while (same < Math.min(length, words.length) && words[same].toLocaleLowerCase() === first[same].toLocaleLowerCase())
      same++
    length = same
  }
  return first.slice(0, length || first.length).join(" ")
}

/**
 * What a version did to each of an item's role versions, read together for the one card that holds them. When every
 * version changed alike (or none did) the card says it once with `shared`; when they changed apart, `apart` is set and
 * `counts` says how many versions took each kind, so the card can tell which way they went without picking one.
 */
export function roleVersionChanges<Kind extends string>(kindsOfVersions: readonly (readonly Kind[])[]) {
  const keys = new Set(kindsOfVersions.map((kinds) => [...kinds].sort().join()))
  const apart = keys.size > 1
  const shared = apart ? [] : [...(kindsOfVersions[0] ?? [])]
  const counts = new Map<Kind, number>()
  for (const kinds of kindsOfVersions) for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1)
  return { apart, shared, counts }
}

/** The role an item's own version is for, or undefined for an item every hero finds. */
export function itemRole(item: { content: { shopPositions?: readonly { variant?: string | null }[] | null } }) {
  const [role, ...others] = new Set((item.content.shopPositions ?? []).map(({ variant }) => shopRole(variant)))
  return others.length ? undefined : role
}
