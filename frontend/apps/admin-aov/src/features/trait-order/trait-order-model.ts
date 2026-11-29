import { normalize } from "@/lib/text"
import type { TraitOrderHero, TraitOrderSkill } from "./trait-order-api"

/** The saved order of a trait: the ids of the placed heroes, strongest first. */
export function savedOrder(heroes: readonly TraitOrderHero[]): string[] {
  return heroes
    .filter((hero) => hero.rank != null)
    .sort((a, b) => a.rank! - b.rank!)
    .map((hero) => hero.id)
}

/** The heroes without a place in `order`, in the order the board lists them, which is what their kits suggest. */
export function waiting(heroes: readonly TraitOrderHero[], order: readonly string[]): TraitOrderHero[] {
  const placed = new Set(order)
  return heroes.filter((hero) => !placed.has(hero.id))
}

/** Puts a hero, placed or waiting, at a place counted from 1; a place past the end puts it last. */
export function moveTo(order: readonly string[], id: string, place: number): string[] {
  const next = order.filter((entry) => entry !== id)
  const at = Math.min(Math.max(Math.trunc(place) - 1, 0), next.length)
  next.splice(at, 0, id)
  return next
}

/** Takes a hero out of the order; it waits again with the heroes that have no place. */
export function unplace(order: readonly string[], id: string): string[] {
  return order.filter((entry) => entry !== id)
}

/** Places every waiting hero after the placed ones, in the order their kits suggest. */
export function placeRest(order: readonly string[], heroes: readonly TraitOrderHero[]): string[] {
  return [...order, ...waiting(heroes, order).map((hero) => hero.id)]
}

export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index])
}

/** Where a skill sits in the kit, as the game names it: the passive, then the numbered abilities. */
export function skillPlace(skill: TraitOrderSkill): string {
  if (skill.passive || skill.slot === 0) return "Nội tại"
  return skill.slot != null && skill.slot > 0 ? `Chiêu ${skill.slot}` : "Kỹ năng"
}

/** The numbers the kit gives the trait, in Vietnamese: the longest control and the shortest cooldown. */
export function kitNumbers(hero: TraitOrderHero): string[] {
  const parts: string[] = []
  if (hero.control != null) parts.push(`khống ${hero.control} giây`)
  if (hero.cooldown != null) parts.push(`hồi ${hero.cooldown} giây`)
  return parts
}

/** A name as people type it: no accents, no case, no spaces or marks, so an accented name matches its plain spelling. */
export function nameKey(value: string): string {
  return normalize(value).replace(/[^a-z0-9]/g, "")
}

/**
 * Reads an order pasted as text, one hero per line or separated by commas, numbering such as "1." or "#2" ignored.
 * Each name matches a hero of the trait by its name or code; heroes named twice keep their first place.
 */
export function readPastedOrder(
  text: string,
  heroes: readonly TraitOrderHero[],
  nameOf: (hero: TraitOrderHero) => string,
): { order: string[]; unknown: string[] } {
  const byKey = new Map<string, string>()
  for (const hero of heroes) {
    byKey.set(nameKey(hero.code), hero.id)
    byKey.set(nameKey(nameOf(hero)), hero.id)
  }
  const order: string[] = []
  const unknown: string[] = []
  for (const part of text.split(/[\n,;]+/)) {
    const name = part.replace(/^\s*#?\d+(?:\s*[.):\-–]\s*|\s+)/, "").trim()
    if (!name) continue
    const id = byKey.get(nameKey(name))
    if (!id) unknown.push(name)
    else if (!order.includes(id)) order.push(id)
  }
  return { order, unknown }
}
