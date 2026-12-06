/** The colours of an arcana page, in the order the game fills and shows them. */
export const ARCANA_WHEEL_COLORS = ["RED", "PURPLE", "GREEN"] as const
export type ArcanaWheelColor = (typeof ARCANA_WHEEL_COLORS)[number]

/** The slots of one colour on a page. */
export const ARCANA_WHEEL_SLOTS = 10

/**
 * Where the slots stand, as the game draws its arcana screen: two rings, each colour a third of them, red at the top,
 * purple at the lower right and green at the lower left. A third holds six slots on the outer ring, then four on the
 * inner one, each run going clockwise. Angles are degrees from the right, clockwise; radii are shares of the circle.
 */
const SECTOR_CENTERS: Record<ArcanaWheelColor, number> = { RED: -90, PURPLE: 30, GREEN: 150 }
const OUTER = { radius: 43, step: 20, count: 6 }
const INNER = { radius: 28, step: 26, count: 4 }

/** A place on the wheel, in percent of its width and height from its top left corner. */
export type WheelPlace = { x: number; y: number }

const placeAt = (degrees: number, radius: number): WheelPlace => {
  const angle = (degrees * Math.PI) / 180
  return { x: 50 + radius * Math.cos(angle), y: 50 + radius * Math.sin(angle) }
}

/** The place of a colour's slot, counted from 0 over its outer run and then its inner one. */
export function arcanaSlotPlace(color: ArcanaWheelColor, index: number): WheelPlace {
  const ring = index < OUTER.count ? OUTER : INNER
  const at = index < OUTER.count ? index : index - OUTER.count
  return placeAt(SECTOR_CENTERS[color] + (at - (ring.count - 1) / 2) * ring.step, ring.radius)
}

/** The middle of a colour's third, between its two rings. */
export const arcanaSectorCenter = (color: ArcanaWheelColor): WheelPlace =>
  placeAt(SECTOR_CENTERS[color], (OUTER.radius + INNER.radius) / 2)
