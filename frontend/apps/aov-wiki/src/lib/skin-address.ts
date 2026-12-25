/**
 * The address of one skin: the skin library with that skin open over it (`/skins?skin=<key>`). The key is the skin's own
 * across every hero, so a link needs nothing else; a filter beside it only says which list the reader steps through.
 */
export const SKIN_PARAM = "skin"

/** The internal path and query that open a skin, among a hero's skins where `heroCode` names one. */
export function skinPath(skinKey: string, heroCode?: string) {
  const query = new URLSearchParams()
  if (heroCode) query.set("hero", heroCode)
  query.set(SKIN_PARAM, skinKey)
  return `/skins?${query}`
}
