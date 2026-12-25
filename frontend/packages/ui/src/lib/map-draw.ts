// The big monster the game picks at random, picked once as in one real match: which of its kinds comes, and to which of
// the pits. No React and no DOM.

import {
  familyOf,
  heads,
  isRandom,
  type MapContent,
  type MapObject,
  type MapSpot,
  type Standing,
} from "./battle-map.ts"

/** One pick: a monster of a family, in one of its places. */
export interface Draw {
  head: MapObject
  form: MapObject
  spot: MapSpot
}

/** Everything the game can pick from, each as likely as the others; nothing on a map without such a family. */
export function outcomes(content: MapContent): Draw[] {
  const head = heads(content).find((object) => isRandom(content, object))
  if (!head) return []
  const forms = familyOf(content, head).filter((form) => form.firstSpawn?.seconds === head.firstSpawn?.seconds)
  return forms.flatMap((form) => head.positions.map((spot) => ({ head, form, spot })))
}

/** A new pick, never the one before it, so whoever asks for another sees that they got one. */
export function drawFrom(all: readonly Draw[], last: Draw | null, random = Math.random): Draw | null {
  const others = all.filter((draw) => draw.form !== last?.form || draw.spot !== last.spot)
  return others[Math.floor(random() * others.length)] ?? last
}

/**
 * The big monsters at a time of the match when the game has made this pick: one in its pit, and later the same one on its
 * way. Before it comes, everything is as it was.
 */
export const settled = (standings: readonly Standing[], { head, form, spot }: Draw, seconds: number): Standing[] =>
  standings.flatMap((standing): Standing[] => {
    if (standing.object.code !== head.code || seconds < (head.firstSpawn?.seconds ?? 0)) return [standing]
    const forms = standing.forms.includes(form) ? [form] : standing.forms
    if (standing.patrol) return [{ ...standing, forms }]
    return standing.spot.key === spot.key ? [{ ...standing, forms, certain: true }] : []
  })
