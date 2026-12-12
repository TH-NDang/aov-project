/**
 * How list cards show a look that goes through states (ADR-056): each state holds, then the next one is wiped in along
 * the diagonal. Moving on sweeps from the top right to the bottom left; coming back to the first state sweeps the other
 * way, so two states read as going there and back.
 */

/** How long a state stays before the next one comes in. */
export const ART_STATE_HOLD_MS = 4300
/** How long the wipe to the next state takes. */
export const ART_STATE_TURN_MS = 1400

export type ArtStateWay = "on" | "back"

interface ArtLookLike {
  heroId: string
  skinKey: string | null
  states: readonly unknown[]
}

/** The key a look is found by: the hero's id alone for its own look, with the skin's key for a skin's. */
export function artLookKey(heroId: string, skinKey?: string | null) {
  return skinKey ? `${heroId}\u0000${skinKey}` : heroId
}

/**
 * The looks by key, each with its place in the list. One state has nothing to switch to, so such a look is left out.
 * Neighbouring looks turn half a cycle apart, so two cards side by side never switch at the same moment.
 */
export function indexArtLooks<T extends ArtLookLike>(looks: readonly T[]) {
  const index = new Map<string, { look: T; offset: number }>()
  for (const look of looks) {
    if (look.states.length < 2) continue
    index.set(artLookKey(look.heroId, look.skinKey), { look, offset: artStateOffset(index.size) })
  }
  return index
}

/** How far into its first hold a look starts, in milliseconds, after its place among the looks. */
export function artStateOffset(place: number) {
  const cycle = ART_STATE_HOLD_MS + ART_STATE_TURN_MS
  return Math.round(((place * cycle) / 2) % cycle) % ART_STATE_HOLD_MS
}

/** The state after `shown`, and which way the wipe runs to reach it. */
export function nextArtState(shown: number, count: number): { index: number; way: ArtStateWay } {
  const index = count > 0 ? (shown + 1) % count : 0
  return { index, way: index === 0 ? "back" : "on" }
}
