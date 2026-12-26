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

/** The role an item's own version is for, or undefined for an item every hero finds. */
export function itemRole(item: { content: { shopPositions?: readonly { variant?: string | null }[] | null } }) {
  const [role, ...others] = new Set((item.content.shopPositions ?? []).map(({ variant }) => shopRole(variant)))
  return others.length ? undefined : role
}
