// How strong the soldiers and the towers of a battlefield map are, read from the game's own target panel and from damage
// numbers and life bars in training mode, 25/12/2026. No React and no DOM.

import { CANNON, CROSSBOW, GRAND, MELEE, RANGED, SUPER, type LaneTower, type WaveLane } from "./map-waves.ts"

/** The seconds after which every soldier on the map gets stronger, those on their way included. */
const RISES = 30

interface Strength {
  /** The life at 0:00 and what each rise adds to it, before `RIPENS`. */
  life: number
  grows: number
  /** The attack at 0:00 and what each rise adds to it. */
  attack: number
  sharpens: number
  /** How far it strikes or shoots, in percent of the map. Who strikes stands a little farther off than in the game,
   *  where it is 1.1: the figures are drawn larger here and would stand in each other. */
  reach: number
}

/** Soldiers take more from each other than their attack says (life bars, blow by blow); heroes and towers do not. */
const AMONG = 2.25

const STRENGTH: Record<string, Strength> = {
  [MELEE]: { life: 1930, grows: 70, attack: 58.6, sharpens: 0.86, reach: 1.8 },
  [RANGED]: { life: 1592, grows: 57.7, attack: 117.1, sharpens: 1.71, reach: 4.6 },
  [CROSSBOW]: { life: 3183, grows: 115.6, attack: 186.4, sharpens: 2.86, reach: 6 },
  [CANNON]: { life: 3860, grows: 140, attack: 295, sharpens: 4.17, reach: 6 },
  [SUPER]: { life: 3755, grows: 249, attack: 494, sharpens: 6.83, reach: 2.1 },
  // The panel was never open on one of these; they look like super soldiers and stand about half as much again.
  [GRAND]: { life: 5600, grows: 370, attack: 620, sharpens: 8.5, reach: 2.3 },
}
const PLAIN = STRENGTH[MELEE]!
const GREAT: ReadonlySet<string> = new Set([SUPER, GRAND])

/** Late in the match life grows by more than the rises: from which second, and by how much. */
const RIPENS: readonly (readonly [from: number, times: number])[] = [
  [900, 1.24],
  [810, 1.06],
  [0, 1],
]
/** Until the waves change at 4:00, ordinary soldiers of the middle lane have less life than those of the side lanes. */
const EARLY = { until: 240, times: 0.8 }
/** What armour leaves of a blow: every soldier has 200 of it, and 400 from 15:00 on. */
const throughArmour = (seconds: number) => 600 / (600 + (seconds >= 900 ? 400 : 200))

/** The attack of a tower on a soldier, and what a cannon takes of it: 3 to 6 % of its life were seen, half of a full
 *  shot. */
const TOWER = 575
const SHRUGS: Record<string, number> = { [CANNON]: 0.5 }
/** The life of an outer tower. That of the others and of the base has not been read yet. */
const STONE = { TOWER: 6500, BASE: 9000 }
/** The object whose life was read. */
const READ = "tru-ngoai"
/** What the walls of a tower leave of a blow, and how much more those take who are made to break them. */
const THROUGH_WALLS = 0.7
const BREAKS: Record<string, number> = { [CROSSBOW]: 2, [CANNON]: 2 }
/** Until 4:00 the outer towers take less: a shot of 129 took 43 to 45 at 3:42. */
const SHELTERED = 0.48
/** What heroes who clear a lane take from each soldier in a second, in lives of a melee soldier. */
const HEROES = 0.18

const rises = (seconds: number) => Math.floor(Math.max(0, seconds) / RISES)
const of = (code: string) => STRENGTH[code] ?? PLAIN

export const reachOf = (code: string) => of(code).reach

/** The life of a kind of soldier at a time of the match. */
export function lifeOf(code: string, { middle }: Pick<WaveLane, "middle">, seconds: number) {
  const { life, grows } = of(code)
  const ripe = RIPENS.find(([from]) => seconds >= from)?.[1] ?? 1
  return (
    (life + grows * rises(seconds)) * ripe * (middle && seconds < EARLY.until && !GREAT.has(code) ? EARLY.times : 1)
  )
}

/** What a blow of one kind of soldier takes from another, as a share of a whole life. */
export function blowOf(by: string, on: string, lane: Pick<WaveLane, "middle">, seconds: number) {
  const { attack, sharpens } = of(by)
  return ((attack + sharpens * rises(seconds)) * throughArmour(seconds) * AMONG) / lifeOf(on, lane, seconds)
}

/** What a shot of a tower or a base takes from a soldier, as a share of a whole life. */
export const shotOn = (on: string, lane: Pick<WaveLane, "middle">, seconds: number) =>
  (TOWER * (SHRUGS[on] ?? 1) * throughArmour(seconds)) / lifeOf(on, lane, seconds)

/** What a blow of a soldier takes from a tower or a base, as a share of a whole life. */
export function wearOn(by: string, { object }: Pick<LaneTower, "object">, seconds: number) {
  const { attack, sharpens } = of(by)
  const blow = (attack + sharpens * rises(seconds)) * THROUGH_WALLS * (BREAKS[by] ?? 1)
  return (blow * (seconds < EARLY.until ? SHELTERED : 1)) / STONE[object.glyph === "BASE" ? "BASE" : "TOWER"]
}

/** The life of a building where it has been read in the game, for who wants to know it; null where it is a guess. */
export const lifeRead = ({ object }: Pick<LaneTower, "object">) => (object.code === READ ? STONE.TOWER : null)

/** What heroes who clear a lane take from a soldier in a second, as a share of a whole life: a wave falls in about 8. */
export const clearedOf = (on: string, lane: Pick<WaveLane, "middle">, seconds: number) =>
  (HEROES * lifeOf(MELEE, lane, seconds)) / lifeOf(on, lane, seconds)
