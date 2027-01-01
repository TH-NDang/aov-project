import type { FormatTemplateRef } from "./format-templates"
import type {
  Lane,
  PlayerContent,
  PlayerStats,
  RosterMembershipContent,
  RosterStatus,
  SeriesContent,
  Side,
  SideStats,
  SourceCorrection,
  StaffRole,
  TeamContent,
  TeamDivision,
  TournamentContent,
} from "./index"
import type { PersonRole } from "./pages"
import type { CompetitiveRegion } from "./qualification.ts"
import { matchName, type MatchTitle, type TitleText } from "./match-titles.ts"
import type { TierAssessment } from "./tier-points.ts"

export type CompetitionSlot = {
  type: "TEAM" | "SEED" | "WINNER" | "LOSER" | "TBD"
  teamId?: string | null
  seed?: number | null
  matchKey?: string | null
  label?: string | null
}
/**
 * A match of a competition plan. `title` says what it is in its stage, worded by `matchName`; `label` is a name an
 * editor typed, shown instead when set. Matches saved before titles carry only their `label`.
 */
export type PlannedMatch = {
  key: string
  stageCode: string
  round: number
  label?: string | null
  title?: MatchTitle | null
  bestOf: number
  scheduledAt?: string | null
  a: CompetitionSlot
  b: CompetitionSlot
  seriesId?: string | null
  /** yyyy-mm-dd: the day it is played on while its hour is not known. */
  day?: string | null
}
export type CompetitionStage = {
  code: string
  name: string
  format: string
  bestOf: number
  legs: number
  winPoints: number
  lossPoints: number
  advance: number
  tieBreakers: string[]
  sourceUrl: string
  /** How heroes may be picked again within a series; absent or null when the sources do not say. */
  draftRule?: DraftRule | null
  sideSelection?: SideSelection | null
  rulesNote?: string | null
  /** Game updates used during the stage, in time order. Absent in plans saved before 23/11/2026. */
  patches?: StagePatch[]
  /** The entrants that play this stage, such as one group; absent or empty when all of them do. */
  teamIds?: string[]
}
export const DRAFT_RULES = ["GLOBAL", "STANDARD"] as const
export type DraftRule = (typeof DRAFT_RULES)[number]
export const SIDE_SELECTIONS = ["HOME_FIRST_THEN_LOSER", "OTHER"] as const
export type SideSelection = (typeof SIDE_SELECTIONS)[number]
/**
 * A game update used during a stage. `patchId` and `seasonId` point to the Wiki when it has them; until then the
 * publisher's patch notes (`sourceUrl`) and the release day stand for the update. `seasonName` lets readers show the
 * season without asking the Wiki.
 */
export type StagePatch = {
  label?: string | null
  /** yyyy-mm-dd */
  releasedOn?: string | null
  name?: string | null
  patchId?: string | null
  seasonId?: string | null
  seasonName?: string | null
  sourceUrl?: string | null
  note?: string | null
}
export type CompetitionPlan = {
  circuit: string
  circuitPageId?: string | null
  organizer: string
  organizerPageId?: string | null
  timezone: string
  prizePool: string
  currency: string
  sourceUrl: string
  notes: string
  venues: CompetitionVenue[]
  entrants: CompetitionEntrant[]
  stages: CompetitionStage[]
  playoffSeeds: Record<number, string>
  matches: PlannedMatch[]
  /** The shared format the stages were copied from (spec 04, shared formats); absent when they were set by hand. */
  formatTemplate?: FormatTemplateRef | null
  /** Absent in plans saved before 05/12/2026. */
  draws?: CompetitionDraw[]
  /** The prize money as the organizer announced it; absent in plans saved before 05/12/2026. */
  prizes?: PrizeLine[]
  /** Places of other competitions that send teams here (ADR-051); absent in plans saved before 06/12/2026. */
  berths?: CompetitionBerth[]
}
/**
 * Places `place` to `placeTo` of another competition, whose teams start this one in stage `stageCode` (from the
 * beginning when absent). `placeTo` is absent for a single place; `label` is an editor's word for the berth.
 */
export type CompetitionBerth = {
  tournamentId: string
  place: number
  placeTo?: number | null
  stageCode?: string | null
  label?: string | null
}
/** The competition and place a team earned its entry with; `placeTo` ends a shared place such as 5-6. */
export type EntrySource = { tournamentId: string; place: number; placeTo?: number | null }
/**
 * Where matches are played: a stage's, or the days from `startsOn` to `endsOn` when a stage moves between cities.
 * `country` is the country's two-letter code, such as VN or TH.
 */
export type CompetitionVenue = {
  name: string
  city: string
  stageCode: string
  country?: string | null
  startsOn?: string | null
  endsOn?: string | null
}
/**
 * A team of the competition. `pool` is the draw pot it was put in, such as 1 for the stronger teams; `via` is the
 * league or round it came through, such as AOG or Wildcard, as a short word to group by; `source` names the
 * competition and place it came through when that competition is recorded.
 */
export type CompetitionEntrant = {
  teamId: string
  seed?: number | null
  status: string
  note: string
  pool?: number | null
  via?: string | null
  source?: EntrySource | null
}
/**
 * A draw the organizer held, live or recorded: its video or page, the stage it drew, the round of that stage it paired
 * (from 1; absent when it drew the whole stage or in plans saved before 05/12/2026) and the day (yyyy-mm-dd). A video's
 * link may carry where the draw starts in it, as YouTube's `t` does.
 */
export type CompetitionDraw = {
  url: string
  stageCode?: string | null
  label?: string | null
  heldOn?: string | null
  round?: number | null
}
export const PRIZE_SHARES = ["ROLE", "PLAYER"] as const
export type PrizeShare = (typeof PRIZE_SHARES)[number]
/**
 * A line of the announced prize money: for a `place` or a range of places such as "5-6", for an `award` such as the
 * final's MVP, or for a `score` a team ends a match of the stage `stageCode` with, such as "3-1" (games won, then lost),
 * paid each time a match of the stage ends so, in its `leg` (from 1) or, without one, in every leg that has no lines of
 * its own. The amount is in the plan's currency; `each` says an award is paid to every role or player it names.
 */
export type PrizeLine = {
  place?: string | null
  award?: string | null
  amount: number
  each?: PrizeShare | null
  stageCode?: string | null
  leg?: number | null
  score?: string | null
}
/** The circuit of a competition; its short name and introduction are what its page says now. */
export type CompetitionCircuit = {
  id: string
  code: string
  name: string
  logoUrl?: string | null
  published: boolean
  shortName?: string | null
  introduction?: string | null
  /** The circuit page's cover, shown at the top of a season that has none of its own. */
  coverUrl?: string | null
  /** The region whose league the circuit is, from its page's country; absent for an international circuit. */
  region?: CompetitiveRegion | null
}
/**
 * A team, player or person of published competitions, named as the newest of them names it. A player carries the team
 * of that competition's roster, a person the team they worked for and what they did. People carry no picture; the id of
 * a person is the one of their profile page.
 */
export type CompetitionParticipant = {
  id: string
  kind: "TEAM" | "PLAYER" | "PERSON"
  /** What a person did in that competition; empty for teams and players. */
  roles: PersonRole[]
  name: string
  shortName?: string | null
  country?: string | null
  imageUrl?: string | null
  imageDarkUrl?: string | null
  competitions: number
  competitionId: string
  competitionName: string
  team?: {
    id: string
    name: string
    shortName?: string | null
    logoUrl?: string | null
    logoDarkUrl?: string | null
  } | null
  /** Only a team has one. */
  division?: TeamDivision | null
}
export type ResolvedMatch = {
  key: string
  teamAId?: string | null
  teamBId?: string | null
  scoreA?: number | null
  scoreB?: number | null
  seriesId?: string | null
  consistent: boolean
}
export type CompetitionStanding = {
  rank: number
  teamId: string
  played: number
  won: number
  lost: number
  gameWins: number
  gameLosses: number
  points: number
  tied: boolean
  qualified: boolean
}
/**
 * A profile page a competition names for its broadcast or staff, as the snapshot read it. A page that was not
 * published has no `code` or picture, and readers do not link to it.
 */
export type CompetitionPerson = {
  id: string
  code?: string | null
  name: string
  avatarUrl?: string | null
  published: boolean
}
export type CompetitionSnapshot = {
  circuit?: CompetitionCircuit | null
  organizer?: { id: string; code: string; name: string; logoUrl?: string | null; published: boolean } | null
  tournament: TournamentContent
  plan: CompetitionPlan
  teams: Record<string, TeamContent>
  players: Record<string, PlayerContent>
  series: Record<string, SeriesContent>
  rosters: RosterMembershipContent[]
  resolved: ResolvedMatch[]
  standings: { stageCode: string; complete: boolean; rows: CompetitionStanding[] }[]
  /** Absent in snapshots taken before ADR-032. */
  people?: Record<string, CompetitionPerson>
}
/**
 * A competition a qualification link names. Readers link to it only when it is `published`; `circuit` is there while
 * its circuit page is published.
 */
export type QualificationCompetition = {
  id: string
  name: string
  startsOn?: string | null
  endsOn?: string | null
  published: boolean
  circuit?: CompetitionCircuit | null
}
/** A team a later competition took, and the place of this one it came with. */
export type QualificationSeat = { teamId: string; place: number; placeTo?: number | null }
/**
 * A later competition that takes teams from this one's places: its berths for them, the names of its stages they
 * start in by code, and the teams it took.
 */
export type QualificationOnward = {
  competition: QualificationCompetition
  berths: CompetitionBerth[]
  stages: Record<string, string>
  teams: QualificationSeat[]
}
/**
 * How a competition is tied to others by places, read with the competition: `sources` by id are the competitions its
 * berths and entrants came from; `onward` the competitions that take teams from its places, the earliest first.
 */
export type QualificationLinks = { sources: Record<string, QualificationCompetition>; onward: QualificationOnward[] }
/**
 * `qualification` comes with the read of one competition, never in lists. `entrantCount` comes with the short list of
 * all of them, whose content may leave the teams that entered out.
 */
export type CompetitionView = {
  id: string
  version: number
  publishedAt?: string | null
  entrantCount?: number
  content: CompetitionSnapshot
  qualification?: QualificationLinks | null
  /** What its tier comes from; only the read of one competition carries it, once it has begun. */
  tierAssessment?: TierAssessment | null
}
/** A player of a team as a competition registered them. */
export type SceneMember = {
  id: string
  name: string
  lane?: Lane | null
  status: RosterStatus
  captain: boolean
}
/** One of a team's staff; `title` is the wording an editor gave their role. */
export type SceneCoach = { id: string; name: string; role: StaffRole; title?: string | null }
/**
 * A team that plays these days. `competitionId` is the newest competition it entered and `place` its line in that
 * one's final table, such as "5-6". `players`, the starters first, and `staff` are those of `rosterOf`, the newest
 * competition that lists them, which may be an earlier one; absent while none does.
 */
export type SceneTeam = {
  id: string
  name: string
  shortName?: string | null
  country?: string | null
  region?: CompetitiveRegion | null
  division?: TeamDivision | null
  logoUrl?: string | null
  logoDarkUrl?: string | null
  competitionId: string
  place?: string | null
  rosterOf?: string | null
  players: SceneMember[]
  staff: SceneCoach[]
}
/**
 * Someone heard or seen on the broadcasts, what they do there, and the newest competition they did. `region` is that of
 * the newest one of a region's own circuit, not of the host of an international event; absent while they did none.
 */
export type SceneVoice = {
  id: string
  name: string
  region?: CompetitiveRegion | null
  roles: PersonRole[]
  competitionId: string
}
/**
 * Who plays now: the teams of the competitions since the day `since` and the voices of their broadcasts, the latest
 * seen first. `resting` teams of older competitions are not among them, the first seen in `firstYear`.
 */
export type CompetitionScene = {
  since: string
  teams: SceneTeam[]
  voices: SceneVoice[]
  resting: number
  firstYear?: number | null
}
/**
 * A hero over the published games of a competition; one without an id was recorded by its name only. `wins` are the
 * picks of the side that won.
 */
export type HeroCount = {
  id?: string | null
  code?: string | null
  name: string
  iconUrl?: string | null
  picks: number
  wins: number
  bans: number
  bluePicks: number
}
/**
 * What the published games of a competition add up to; the lengths are absent while no game has one. `withBans` are the
 * games that show who was banned, which the bans of a hero are out of.
 */
export type CompetitionStatistics = {
  games: number
  decided: number
  blueWins: number
  withBans: number
  averageSeconds?: number | null
  longest?: { id: string; seconds: number } | null
  shortest?: { id: string; seconds: number } | null
  heroes: HeroCount[]
  mvps: { playerId: string; games: number }[]
  /** The games whose source is wrong, their heroes named as the game shows them; absent in older answers. */
  sourceCorrections?: CorrectedGame[]
}
export type CorrectedGame = { id: string; seriesId: string; number?: number | null; corrections: SourceCorrection[] }
/** A hero the games of a competition name; one without an id was recorded by its name only. */
export type LineupHero = { id?: string | null; code?: string | null; name: string; iconUrl?: string | null }
/** A player the games of a competition name; `name` is the nickname in the newest of them that knew one. */
export type LineupPlayer = { id: string; name?: string | null }
/**
 * `hero` and `player` are places in the lists of the answer; `turn` counts all turns of a draft whose order is known.
 * `stats` are the player's numbers at the end, where a stats screen was read; a number nobody read is absent.
 */
export type LineupPick = {
  hero: number
  lane?: Lane | null
  player?: number | null
  turn?: number | null
  stats?: PlayerStats | null
}
export type LineupBan = { hero: number; turn?: number | null }
/**
 * A game whose two sides list no ban is one whose bans nobody wrote down. `stats` are the team's numbers at the end,
 * where a stats screen was read.
 */
export type LineupTeam = { teamId?: string | null; picks: LineupPick[]; bans: LineupBan[]; stats?: SideStats | null }
export type LineupGame = {
  id: string
  seriesId: string
  number?: number | null
  winner?: Side | null
  seconds?: number | null
  mvp?: number | null
  blue?: LineupTeam | null
  red?: LineupTeam | null
}
/** Every published game of a competition in short: who picked and banned what, and how it ended. */
export type CompetitionLineups = { heroes: LineupHero[]; players: LineupPlayer[]; games: LineupGame[] }
/**
 * What some published games of a player add up to. Their end-of-game numbers count only where a stats screen was read:
 * `scored` games know kills, deaths and assists, `dealtGames` and `takenGames` the damage dealt or taken.
 */
export type PlayerNumbers = {
  games: number
  wins: number
  scored: number
  kills: number
  deaths: number
  assists: number
  dealtGames: number
  damageDealt: number
  takenGames: number
  damageTaken: number
}
/** How many of the peers have a lower and a higher number than the player, and the number in the middle of all. */
export type PlayerStanding = { below: number; above: number; middle: number }
/** Where a player stands among the `players` who play mostly the same `lane`, one of whom they are. */
export type PlayerPeers = {
  lane: Lane
  players: number
  kills: PlayerStanding
  deaths: PlayerStanding
  assists: PlayerStanding
  kda: PlayerStanding
}
/** Under which id a player is read: the asked id itself, or the one that stays after two profiles were merged. */
export type PlayerAddress = { playerId: string }

/**
 * What the published games a player sat in add up to: in all, by hero (most played first), by competition (last first).
 * `peers` is absent while too few games of the player, or too few players of their lane, were read.
 */
export type PlayerStatistics = {
  total: PlayerNumbers
  heroes: { id?: string | null; code?: string | null; name: string; iconUrl?: string | null; numbers: PlayerNumbers }[]
  competitions: { id: string; name?: string | null; numbers: PlayerNumbers }[]
  peers?: PlayerPeers | null
}
export type BuildPart = { id?: string | null; name: string; iconUrl?: string | null; tier?: number | null }
/**
 * Parts are places in the lists of the answer. `items` were built for the build itself and `protective` for
 * protection, each held to the end or sold but none that went into another; `sold` are those of either kind sold
 * before the end. The other two lists may be absent.
 */
export type HeroBuild = {
  gameId: string
  spell?: number | null
  enchantment?: number | null
  items: number[]
  protective?: number[]
  sold?: number[]
}
/** What a hero was played with in the published games of a competition. */
export type HeroBuilds = { spells: BuildPart[]; enchantments: BuildPart[]; items: BuildPart[]; builds: HeroBuild[] }
/** One entry of a plan's history, without the plan itself. */
export type CompetitionRevision = {
  id: string
  action: "SAVE" | "MATERIALIZE" | "PUBLISH" | "WITHDRAW"
  createdAt: string
  entrants: number
  stages: number
  matches: number
}
/**
 * A person's own check of one version of one part of a competition (spec 04, tournament data verification): `INFO`,
 * `TEAM:<team id>`, `FORMAT`, `SCHEDULE:<stage code>` or `FINAL`. The token names the version Admin showed. Only Admin
 * reads these; neither Stream nor a published snapshot carries them.
 */
export type ContentVerification = {
  id: string
  part: string
  contentToken: string
  label?: string | null
  note?: string | null
  verifiedAt: string
  verifiedByName?: string | null
}
/** How far the checks of one competition go: parts with a check of any version, and the newest check. */
export type ContentVerificationSummary = { tournamentId: string; parts: number; lastVerifiedAt: string }
/**
 * How a bracket is drawn: the seeds it holds, whether the losing semifinalists play for third place, and the seed that
 * seed one chose to meet in the AOG playoffs (a double elimination of six).
 */
export type BracketOptions = { teams?: number | null; thirdPlace?: boolean; opponent: number }
export type CompetitionSummary = {
  id: string
  entrants: number
  matches: number
  publishedAt?: string | null
  tournament: TournamentContent
}
export function aogStages(sourceUrl = ""): CompetitionStage[] {
  return [
    {
      code: "GROUP",
      name: "Vòng bảng",
      format: "ROUND_ROBIN",
      bestOf: 5,
      legs: 2,
      winPoints: 1,
      lossPoints: 0,
      advance: 6,
      tieBreakers: ["GAME_DIFF", "GAME_WINS"],
      sourceUrl,
      patches: [],
    },
    {
      code: "PLAYOFF",
      name: "Playoffs",
      format: "DOUBLE_ELIMINATION",
      bestOf: 7,
      legs: 1,
      winPoints: 1,
      lossPoints: 0,
      advance: 1,
      tieBreakers: [],
      sourceUrl,
      patches: [],
    },
  ]
}
/**
 * How one side of a planned match reads before its team is known, in the language `text` picks: the seeded team or
 * the seed, the match it comes from, or the editor's description of an open slot.
 */
export function slotLabel(
  slot: CompetitionSlot,
  plan: Pick<CompetitionPlan, "matches" | "playoffSeeds">,
  teams: Record<string, TeamContent>,
  text: TitleText,
): string {
  if (slot.type === "TEAM")
    return teams[slot.teamId || ""]?.name || text("Đội chưa có thông tin", "No team information yet")
  if (slot.type === "SEED") {
    const seeded = plan.playoffSeeds[slot.seed ?? 0]
    return (seeded && teams[seeded]?.name) || text(`Hạt giống ${slot.seed}`, `Seed ${slot.seed}`)
  }
  if (slot.type === "WINNER" || slot.type === "LOSER") {
    const source = plan.matches.find((match) => match.key === slot.matchKey)
    const name = (source && matchName(source, text)) || slot.matchKey || ""
    return slot.type === "WINNER"
      ? text(`Thắng ${name}`, `Winner of ${name}`)
      : text(`Thua ${name}`, `Loser of ${name}`)
  }
  return slot.label?.trim() || text("Chưa xác định", "TBD")
}
