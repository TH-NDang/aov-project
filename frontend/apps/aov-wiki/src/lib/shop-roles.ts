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
