import type { GameContent, Selection, Side } from "@aov/community-contracts"
import { nameKey } from "./name-key"

/** Series lengths the community service accepts; an even one is played in full and may end in a draw. */
export const BEST_OF_CHOICES = [1, 2, 3, 4, 5, 7, 9] as const

export const isBestOf = (value: unknown): value is (typeof BEST_OF_CHOICES)[number] =>
  BEST_OF_CHOICES.includes(value as (typeof BEST_OF_CHOICES)[number])

/** A hero a team already played in an earlier game of the series. */
export type HeroUse = { gameNumber: number; hero: { id?: string | null; name: string } }
export type HeroLocks = { decider: boolean; byTeam: Map<string, HeroUse[]> }
export type Unavailable = { reason: string }

const fold = nameKey

/** Every key a hero can be matched by: its catalogue id and its folded name, so id-less observations still match. */
export function heroKeys(hero: Selection | null | undefined): string[] {
  const keys: string[] = []
  if (hero?.id) keys.push(`id:${hero.id}`)
  if (hero?.name?.trim()) keys.push(`name:${fold(hero.name)}`)
  return keys
}

const present = (hero: Selection | null | undefined): hero is Selection => heroKeys(hero).length > 0

/** The shortest series whose last game opens every hero again: a best-of-seven's game seven, never a BO3's or BO5's. */
const OPEN_LAST_GAME_FROM = 7

/** Whether a game is the last of a series long enough to open every hero again. */
export const opensEveryHero = (number: number, bestOf: number) => bestOf >= OPEN_LAST_GAME_FROM && number >= bestOf

/**
 * Series pick rule: a team cannot pick a hero it already played in an earlier game of the same series. Only a
 * best-of-seven opens every hero again in its last game; a BO3 or BO5 keeps them locked to the end. Bans only last for
 * their own game.
 */
export function seriesLocks(
  games: { content: GameContent }[],
  number: number,
  bestOf: number,
  repeatAllowed = false,
): HeroLocks {
  const decider = repeatAllowed || opensEveryHero(number, bestOf)
  const byTeam = new Map<string, HeroUse[]>()
  if (decider) return { decider, byTeam }
  const earlier = games
    .filter((game) => game.content.number < number)
    .sort((a, b) => a.content.number - b.content.number)
  for (const { content } of earlier)
    for (const side of content.sides) {
      if (!side.teamId) continue
      const used = byTeam.get(side.teamId) ?? []
      for (const participant of side.participants)
        if (present(participant.hero))
          used.push({
            gameNumber: content.number,
            hero: { id: participant.hero.id, name: participant.hero.name?.trim() || "Tướng chưa rõ tên" },
          })
      byTeam.set(side.teamId, used)
    }
  return { decider, byTeam }
}

/** A catalogue hero as the form rule reads it: `formOf` names the hero that holds it as a form (ADR-024). */
export type FormEntry = { id: string; name: string; formOf?: string | null }

/** The other forms of the hero a selection names; none for a hero without forms or one the catalogue does not know. */
export function otherForms<T extends FormEntry>(heroes: readonly T[], hero: Selection | null | undefined): T[] {
  const holder = hero?.id ? heroes.find((entry) => entry.id === hero.id)?.formOf : undefined
  return holder ? heroes.filter((entry) => entry.formOf === holder && entry.id !== hero!.id) : []
}

/** Why a team cannot take another form of a hero it already fields: one form of a hero for each team (ADR-024). */
export const formTakenReason = (team: string, hero: Selection) =>
  `${team} đã chọn ${hero.name?.trim() || "một dạng của tướng này"}, mỗi đội chỉ một dạng`

export type DraftSlot = { side: Side; kind: "ban" | "pick"; index: number }

/**
 * Heroes that cannot fill a slot of this game, with the reason: anything already banned or picked in the game by
 * either team, and for picks also what the picking team played earlier in the series.
 */
export function draftUnavailable(
  content: Pick<GameContent, "sides">,
  slot: DraftSlot,
  locks: HeroLocks,
  teamName: (teamId: string) => string,
  heroes: readonly FormEntry[] = [],
): Map<string, Unavailable> {
  const blocked = new Map<string, Unavailable>()
  const add = (hero: Selection | null | undefined, reason: string) => {
    for (const key of heroKeys(hero)) if (!blocked.has(key)) blocked.set(key, { reason })
  }
  for (const side of content.sides) {
    side.bans.forEach((ban, index) => {
      if (slot.kind === "ban" && slot.side === side.side && slot.index === index) return
      add(ban, "Đã bị cấm ở ván này")
    })
    side.participants.forEach((participant, index) => {
      if (slot.kind === "pick" && slot.side === side.side && slot.index === index) return
      add(participant.hero, `${teamName(side.teamId)} đã chọn ở ván này`)
    })
  }
  if (slot.kind === "pick") {
    const own = content.sides.find((side) => side.side === slot.side)
    const teamId = own?.teamId
    for (const use of (teamId && locks.byTeam.get(teamId)) || [])
      add(use.hero, `${teamName(teamId!)} đã dùng ở ván ${use.gameNumber}`)
    own?.participants.forEach((participant, index) => {
      if (index === slot.index || !participant.hero) return
      for (const form of otherForms(heroes, participant.hero))
        add(form, formTakenReason(teamId ? teamName(teamId) : "Đội", participant.hero))
    })
  }
  return blocked
}

export const unavailableReason = (blocked: Map<string, Unavailable>, hero: Selection | null | undefined) =>
  heroKeys(hero)
    .map((key) => blocked.get(key))
    .find(Boolean)?.reason ?? null

/** Catalogue entries a slot may still take; the slot's current value always stays listed. */
export function allowedOptions<T extends { id: string; name: string }>(
  options: T[],
  blocked: Map<string, Unavailable> | undefined,
  value?: Selection | null,
): T[] {
  if (!blocked) return options
  const own = new Set(heroKeys(value))
  return options.filter(
    (option) =>
      heroKeys(option).some((key) => own.has(key)) ||
      unavailableReason(blocked, { id: option.id, name: option.name }) === null,
  )
}
