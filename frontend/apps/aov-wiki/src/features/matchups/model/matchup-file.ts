import type { HeroPosition, HeroRole } from "../../../lib/hero-classifications"

/** The markets whose ranked boards are read, in the order of a hero's `markets`. */
export const MATCHUP_MARKETS = ["VN", "TH", "TW", "ID"] as const
export type MatchupMarket = (typeof MATCHUP_MARKETS)[number]

/** A step of the tiers: 0 is T0+, 1 T0, 2 T0−, 3 T1+ and so on to 14, T4−; -1 where a source says nothing. */
export type TierStep = number

/** When in a game a hero is strong. */
export type Phase = "early" | "earlyMid" | "mid" | "midLate" | "late" | "all"

/** What of a hero an item can answer. */
export type IdeaKind =
  | "healing"
  | "magic"
  | "control"
  | "attacks"
  | "health"
  | "burst"
  | "tank"
  | "trueDamage"
  | "physical"
  | "poke"
  | "stealth"

/** Why one hero's abilities answer another's. */
export type KitReason =
  | "trueArmor"
  | "trueShield"
  | "maxHealth"
  | "healing"
  | "reveal"
  | "projectiles"
  | "physicalImmune"
  | "reflect"
  | "suppress"
  | "root"
  | "silence"
  | "untargetable"
  | "guard"

/** What an item does first, in a few words of its own text. */
export type ItemEffect =
  | "cutHealing"
  | "magicBlock"
  | "magicHeal"
  | "teamCleanse"
  | "lowCleanse"
  | "resistance"
  | "attackSpeed"
  | "attackSpeedSlow"
  | "teamShield"
  | "damageShield"
  | "bigShield"
  | "invulnerable"
  | "surviveDeath"
  | "revive"
  | "sight"
  | "abilityHealth"
  | "attackHealth"
  | "cutArmor"
  | "armorPierce"
  | "magicPierce"
  | "cutMagic"
  | "healTwo"
  | "steadyHeal"
  | "damageCut"

/** Abilities as digits: 0 the passive, 1 and 2 the first two, 3 the ultimate; "13" is the first and the ultimate. */
export type AbilityDigits = string

type Score = number
/** Picks, bans, wins of a hero and the games they are out of. */
type EventRow = [picks: number, bans: number, wins: number, games: number]
/** Picked after B, the usual; banned while holding B, the usual: of the year, then of the latest event alone. */
type SeenRow = [number, number, number, number, number, number, number, number]
export type LaneRow = [
  lane: HeroPosition,
  step: TierStep,
  score: Score,
  ranked: TierStep,
  events: TierStep,
  players: TierStep,
  playersListed: TierStep,
]
export type IdeaRow = [kind: IdeaKind, abilities: AbilityDigits, steals: 0 | 1, fit: number, items: string[]]

export interface HeroRow {
  code: string
  /** How hard the hero is to play, 1 to 4, by the players' list. */
  difficulty: number
  lanes: LaneRow[]
  markets: [step: TierStep, win: number, pick: number, ban: number][]
  events: [step: TierStep, year: EventRow, latest: EventRow]
  phase: [when: Phase | null, parts: [win: number, games: number][], sinceChange: number]
  /** Tournament games since 2024, which `phase` is read from. */
  games: number
  /** Tournament picks of the year in each lane, in the order of the lanes. */
  picks: number[]
  /** Items teams have clearly more often against the hero: how often, and how often otherwise. */
  counted?: [item: string, share: number, usual: number][]
  ideas?: IdeaRow[]
  /** How often the hero itself finishes each item that answers something, in percent of `seats` games. */
  builds?: Record<string, number>
  seats?: number
  /** Deals magic damage. */
  magic?: 1
  /** Only steals life ("hút máu"), which items against healing are not suggested for. */
  steals?: 1
  /** What the patches since the players' list did to the hero. */
  changes?: [day: string, kind: "BUFF" | "NERF" | "REWORK"][]
}

export interface ItemRow {
  code: string
  effect?: ItemEffect
  /** How often the role that builds it most has it, in percent. */
  hot?: number
  roles?: [role: HeroRole, share: number][]
  users?: [hero: string, share: number][]
  /** How often it is bought or swapped in as protection, by physical heroes and by magic ones, in percent. */
  guard?: [physical: number, magic: number]
}

/** `over` beats `under`; the lists at the end are left out where they are empty. */
export type MatchupRow = [
  over: string,
  under: string,
  level: number,
  score: Score,
  drafts: number,
  times: number,
  starsListed: number,
  stars: number,
  lanes?: HeroPosition[],
  seen?: SeenRow | [],
  boards?: MatchupMarket[],
  guess?: [side: 0 | 1, ...like: string[]] | [],
]
export type KitRow = [
  over: string,
  under: string,
  strength: number,
  ...reasons: [reason: KitReason, over: AbilityDigits, under: AbilityDigits][],
]

/**
 * The figures of the page as `matchups.json` keeps them (ADR-099). Heroes and items are named by their codes; what the
 * catalog knows of them is read from the catalog.
 */
export interface MatchupFile {
  /** What was counted, and the days of what was read. */
  counted: {
    since: string
    until: string
    /** Tournament games of the year and their events; those of the latest one alone. */
    games: number
    events: number
    latest: number
    latestEvent: string
    /** Games whose picks and bans are known in their order. */
    drafts: number
    /** Games since 2024 with their length. */
    timed: number
    /** Pairs of the ranked boards' own column: all of them, and those left without the noise. */
    faced: [all: number, kept: number]
    /** Games whose items are recorded. */
    itemGames: number
    rankedWeek: [first: string, last: string]
    /** The day of the players' list, and of the last patch it has been moved to. */
    listed: string
    adjusted: string
    abilities: string
    proBuilds: string
  }
  heroes: HeroRow[]
  items: ItemRow[]
  matchups: MatchupRow[]
  kits: KitRow[]
  /** Heroes picked together more often than usual, the clearest first. */
  partners: [first: string, second: string, games: number, usual: number][]
}
