import { isCalendarDate } from "@aov/ui/lib/time-zone"
import type { HeroPosition } from "../../../lib/hero-classifications"
import type {
  AbilityDigits,
  HeroRow,
  ItemRow,
  KitReason,
  LaneRow,
  MatchupFile,
  MatchupMarket,
  MatchupRow,
  TierStep,
} from "./matchup-file"

/** Which figures the page reads: all of them together, or one source alone. */
export const MATCHUP_SOURCES = ["all", "ranked", "events", "players"] as const
export type MatchupSource = (typeof MATCHUP_SOURCES)[number]

/**
 * The last day a source's figures tell of, the version they have been brought up to, and the version of today where that
 * is a newer one.
 */
export function figureDays(counted: MatchupFile["counted"], source: MatchupSource, today?: { code: string }) {
  const until = { all: counted.until, events: counted.until, ranked: counted.rankedWeek[1], players: counted.listed }
  const { adjusted } = counted
  // A version is named by the day it came out.
  const missing = today && isCalendarDate(today.code) && today.code > adjusted ? today.code : undefined
  return { until: until[source], adjusted, missing }
}

/** A hero's two sides: those who beat it, and those it beats. */
export type MatchupSide = "beatenBy" | "beats"
export const MATCHUP_SIDES: readonly MatchupSide[] = ["beatenBy", "beats"]

/** How a hero stands in one lane. */
export interface LaneStanding {
  lane: HeroPosition
  step: TierStep
  score: number
  ranked: TierStep
  events: TierStep
  players: TierStep
  /** Where the players' list had it before the patches since. */
  playersListed: TierStep
}

/** Picks and bans of one pair, each beside what is usual for the hero. */
export interface DraftsSeen {
  picked: number
  pickedUsual: number
  banned: number
  bannedUsual: number
}

export interface KitAnswer {
  reason: KitReason
  /** The abilities of the one who answers, and those it answers. */
  over: AbilityDigits
  under: AbilityDigits
}

/** One hero that beats another, and what says so. */
export interface Matchup {
  key: string
  over: string
  under: string
  /** 1 to 3 marks by all sources together, 0 a guess, -1 told by one source or by the abilities alone. */
  level: number
  score: number
  drafts: number
  /** How many times as often as usual the drafts answer the one with the other. */
  times: number
  starsListed: number
  /** The players' marks as they count today: half where a patch has changed one of the two since. */
  stars: number
  lanes: readonly HeroPosition[]
  year?: DraftsSeen
  latest?: DraftsSeen
  boards: readonly MatchupMarket[]
  /** What a guess rests on: heroes alike to the one who beats (`over`) or to the one beaten (`under`). */
  guess?: { alike: "over" | "under"; heroes: readonly string[] }
  kit?: { strength: number; answers: readonly KitAnswer[] }
}

export interface MatchupHero extends Omit<HeroRow, "lanes"> {
  /** The lanes it can take, the one it stands highest in first. */
  lanes: readonly LaneStanding[]
  beatenBy: readonly Matchup[]
  beats: readonly Matchup[]
}

export interface MatchupModel {
  heroes: ReadonlyMap<string, MatchupHero>
  items: ReadonlyMap<string, ItemRow>
  matchups: ReadonlyMap<string, Matchup>
  partners: MatchupFile["partners"]
  counted: MatchupFile["counted"]
}

const pairKey = (over: string, under: string) => `${over}>${under}`

const standing = ([lane, step, score, ranked, events, players, playersListed]: LaneRow): LaneStanding => ({
  lane,
  step,
  score,
  ranked,
  events,
  players,
  playersListed,
})

const seenOf = ([picked, pickedUsual, banned, bannedUsual]: readonly number[]): DraftsSeen | undefined =>
  picked === undefined ? undefined : { picked, pickedUsual: pickedUsual!, banned: banned!, bannedUsual: bannedUsual! }

function matchupOf(row: MatchupRow): Matchup {
  const [over, under, level, score, drafts, times, starsListed, stars, lanes = [], seen = [], boards = [], guess = []] =
    row
  const [side, ...like] = guess
  return {
    key: pairKey(over, under),
    over,
    under,
    level,
    score,
    drafts,
    times,
    starsListed,
    stars,
    lanes,
    year: seenOf(seen.slice(0, 4)),
    latest: seenOf(seen.slice(4)),
    boards,
    guess: side === undefined ? undefined : { alike: side ? "over" : "under", heroes: like },
  }
}

/** The file as the page reads it: every hero with its two sides, without the heroes the catalog does not have. */
export function matchupModel(file: MatchupFile, known: (hero: string) => boolean): MatchupModel {
  const matchups = new Map<string, Matchup>()
  const listed = ({ over, under }: Pick<Matchup, "over" | "under">) => known(over) && known(under)
  for (const row of file.matchups) {
    const matchup = matchupOf(row)
    if (listed(matchup)) matchups.set(matchup.key, matchup)
  }
  // A reason in the abilities joins the pair's figures; a pair without any becomes one of its own.
  for (const [over, under, strength, ...reasons] of file.kits) {
    if (!listed({ over, under })) continue
    const key = pairKey(over, under)
    const kit = { strength, answers: reasons.map(([reason, mine, theirs]) => ({ reason, over: mine, under: theirs })) }
    matchups.set(key, { ...(matchups.get(key) ?? matchupOf([over, under, -1, 0, 0, 1, 0, 0])), kit })
  }
  const beatenBy = new Map<string, Matchup[]>()
  const beats = new Map<string, Matchup[]>()
  for (const matchup of matchups.values()) {
    beatenBy.set(matchup.under, [...(beatenBy.get(matchup.under) ?? []), matchup])
    beats.set(matchup.over, [...(beats.get(matchup.over) ?? []), matchup])
  }
  const heroes = file.heroes
    .filter((hero) => known(hero.code))
    .map((hero): [string, MatchupHero] => [
      hero.code,
      {
        ...hero,
        lanes: hero.lanes.map(standing),
        beatenBy: beatenBy.get(hero.code) ?? [],
        beats: beats.get(hero.code) ?? [],
      },
    ])
  return {
    heroes: new Map(heroes),
    items: new Map(file.items.map((item) => [item.code, item])),
    matchups,
    partners: file.partners.filter(([first, second]) => known(first) && known(second)),
    counted: file.counted,
  }
}

/** The hero on the other end of a pair, as one of the two sides lists it. */
export const otherHero = (matchup: Matchup, side: MatchupSide) => (side === "beatenBy" ? matchup.over : matchup.under)

/** The marks one source, or all together, give a pair: 1 to 3, 0 a guess of all together, less where it is silent. */
export function marksOf(matchup: Matchup, source: MatchupSource) {
  if (source === "all") return matchup.level
  if (source === "ranked") return matchup.boards.length
  return source === "events" ? matchup.drafts : matchup.stars
}

/** One side of a hero by one source, the clearest first. */
export function sideOf(hero: MatchupHero, side: MatchupSide, source: MatchupSource = "all") {
  const least = source === "all" ? 0 : 1
  return hero[side]
    .filter((matchup) => marksOf(matchup, source) >= least)
    .sort(
      (a, b) =>
        marksOf(b, source) - marksOf(a, source) || (source === "events" ? b.times - a.times : 0) || b.score - a.score,
    )
}

/** Those of a side the abilities themselves speak for, the strongest reason first. */
export const kitSideOf = (hero: MatchupHero, side: MatchupSide) =>
  hero[side].filter((matchup) => matchup.kit).sort((a, b) => b.kit!.strength - a.kit!.strength)

/** How many of a side stand large with their names; the others follow small. */
export const mainCount = (side: readonly Matchup[], source: MatchupSource) =>
  Math.max(4, Math.min(6, side.filter((matchup) => marksOf(matchup, source) > 1).length))

/** The most a side of a card shows. */
const CARD_SIDE = 5

/**
 * The few that stand for a side in a card. `without` is the hero the card was opened from, who is not told again; only
 * what the figures show is listed beside it, where there is any.
 */
export function cardSide(hero: MatchupHero, side: MatchupSide, without?: string) {
  const listed = sideOf(hero, side).filter((matchup) => otherHero(matchup, side) !== without)
  const sure = listed.filter((matchup) => matchup.level > 0)
  const kits = kitSideOf(hero, side).filter((matchup) => matchup.level < 0 && otherHero(matchup, side) !== without)
  const told = without === undefined || !sure.length ? listed : sure
  // A guess gives way to a reason that can be read in the abilities.
  return [...told.filter((matchup) => matchup.level > 0 || !kits.length), ...kits].slice(0, CARD_SIDE)
}

/** Whether the figures say the opposite of a pair the abilities speak for. */
export const isContested = (model: MatchupModel, { over, under }: Matchup) =>
  (model.matchups.get(pairKey(under, over))?.level ?? -1) > 0

/** The heroes most often picked with one, the clearest first. */
export const partnersOf = (model: MatchupModel, code: string, most = 6) =>
  model.partners
    .filter(([first, second]) => first === code || second === code)
    .slice(0, most)
    .map(([first, second, games, usual]) => ({ hero: first === code ? second : first, games, usual }))
