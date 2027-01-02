import type { MatchTitle } from "./match-titles"
import type { PersonRole } from "./pages"
import type { CompetitiveRegion } from "./qualification"

export * from "./pages"
export * from "./channels"
export * from "./feed"
export * from "./competition"
export * from "./forecasts"
export * from "./qualification"
export * from "./match-titles"
export * from "./stage-legs"
export * from "./match-steps"
export * from "./format-templates"
export * from "./references"
export * from "./translation"
export * from "./live-chat"
export * from "./broadcast-follow"
export * from "./post-subjects"
export * from "./source-corrections"
export * from "./tier-points"
export type Selection = { id?: string | null; name?: string | null }
/** `PARTIAL`: the source showed part of a loadout, so entries may be incomplete or lack an exact name. */
export type ObservationStatus = "UNKNOWN" | "NOT_SHOWN" | "PARTIAL" | "KNOWN"
export type Lane = "TOP" | "JUNGLE" | "MID" | "DRAGON" | "SUPPORT"
export type Side = "BLUE" | "RED"
/** Who a tournament is for: men, women, or both ("open"). */
export type Division = "MEN" | "WOMEN" | "OPEN"
/** Who plays in a team: one of the two, never both. */
export type TeamDivision = Exclude<Division, "OPEN">
export type TeamContent = {
  code: string
  name: string
  shortName?: string
  country?: string
  logoUrl?: string
  /** The logo drawn for a dark background; without it logoUrl serves both themes. */
  logoDarkUrl?: string | null
  aliases?: string[]
  /** The region whose league the team plays in now, which it represents at international events (ADR-051). */
  region?: CompetitiveRegion | null
  /** Absent while no one has said (ADR-097). */
  division?: TeamDivision | null
  /** The logos the team used before, oldest first. A publication's copy of the team leaves them out. */
  formerLogos?: FormerLogo[]
}
/**
 * A logo a team used before. The dates are as exact as the source is: `2018`, `2018-10` or `2018-10-03`. `label` is the
 * name the team went by under it, or what the logo was for, as the source writes it.
 */
export type FormerLogo = {
  url: string
  label?: string | null
  usedFrom?: string | null
  usedUntil?: string | null
  /** Where the logo and its dates come from. */
  sourceUrl?: string | null
}
export type CareerStatus = "ACTIVE" | "INACTIVE" | "RETIRED" | "UNKNOWN"
export type PlayerContent = {
  code: string
  nickname: string
  /** Admin only: published competitions and games carry no real name. */
  fullName?: string | null
  country?: string
  photoUrl?: string
  aliases?: string[]
  /** Admin only, like the real name. */
  birthDate?: string | null
  /** Usual position; a position in one tournament stays on its roster entry. */
  lane?: Lane | null
  careerStatus?: CareerStatus
  signatureHeroes?: string[]
}
export type RosterStatus = "ACTIVE" | "SUBSTITUTE" | "INACTIVE" | "UNKNOWN"
export type DirectoryTeamRef = {
  id: string
  name: string
  shortName?: string | null
  logoUrl?: string | null
  logoDarkUrl?: string | null
}
export type DirectoryTournamentRef = {
  id: string
  name: string
  logoUrl?: string | null
  logoDarkUrl?: string | null
  tier?: TournamentTier
  year?: number | null
  startsOn?: string | null
  endsOn?: string | null
}
export type DirectoryLineupMember = {
  playerId: string
  name: string
  photoUrl?: string | null
  lane?: Lane | null
  status: RosterStatus
}
/** A team with figures derived from its tournaments, series and most recent roster. */
export type TeamDirectoryEntry = {
  id: string
  code: string
  name: string
  shortName?: string | null
  country?: string | null
  logoUrl?: string | null
  logoDarkUrl?: string | null
  tournaments: number
  matches: number
  wins: number
  losses: number
  titles: number
  prizeUsd?: number | null
  latestTournament?: DirectoryTournamentRef | null
  lineup: DirectoryLineupMember[]
  lineupTournament?: DirectoryTournamentRef | null
  lastActiveOn?: string | null
}
/** `latestTeam` is the team of the most recent roster line, not a claim about today's contract. */
export type PlayerDirectoryEntry = {
  id: string
  code: string
  nickname: string
  fullName?: string | null
  country?: string | null
  photoUrl?: string | null
  birthDate?: string | null
  lane?: Lane | null
  careerStatus: CareerStatus
  signatureHeroes: string[]
  tournaments: number
  titles: number
  latestTeam?: DirectoryTeamRef | null
  latestTournament?: DirectoryTournamentRef | null
  lastActiveOn?: string | null
}
/** Tournaments gathered under an organizer's or a circuit's page. */
export type CompetitionPageEntry = {
  pageId: string
  tournaments: number
  firstYear?: number | null
  lastYear?: number | null
  tiers: TournamentTier[]
  latestTournament?: DirectoryTournamentRef | null
}
export type RosterMembershipContent = {
  tournamentId: string
  teamId: string
  playerId: string
  lane?: Lane | null
  jerseyNumber?: string | null
  status?: RosterStatus
  startsOn?: string | null
  endsOn?: string | null
  sourceUrl?: string | null
  verification?: ResultVerification
  note?: string | null
  /** The team's captain in this tournament; absent means no. */
  captain?: boolean | null
  /**
   * The name the player went by in this tournament where it is not their nickname: the tournament and its games show
   * it, the player's own page keeps the nickname.
   */
  shownName?: string | null
}
export type TournamentTier = "S" | "A" | "B" | "C" | "D" | "UNKNOWN"
export type CompetitionType = "LEAGUE" | "CUP" | "QUALIFIER" | "SHOWMATCH" | "SOLO" | "OTHER" | "UNKNOWN"
export type VenueMode = "ONLINE" | "OFFLINE" | "HYBRID" | "UNKNOWN"
/** `CANCELLED` is an event called off, before its start or on its way: its results stay, and nobody won it. */
export type TournamentStatus = "UPCOMING" | "ONGOING" | "FINISHED" | "CANCELLED" | "ANNOUNCED" | "UNKNOWN"
/** A tier an editor holds against the points, with the reason readers are told (ADR-078). */
export type TierPin = { tier: Exclude<TournamentTier, "UNKNOWN">; reason: string }
export type ResultVerification =
  "PRIMARY" | "SECONDARY_CORROBORATED" | "SECONDARY_CAPTURE" | "SECONDARY_PRESS_ONLY" | "UNVERIFIED"
export type TournamentResult = {
  winnerName: string
  runnerUpName: string
  winnerScore?: number | null
  runnerUpScore?: number | null
  sourceUrl: string
  verification: ResultVerification
  verifiedOn?: string | null
}
/** One line of a final table; `place` is text because a line can be shared ("5-8"). */
export type TournamentPlacement = {
  place: string
  teamId?: string | null
  teamName: string
  prizeUsd?: number | null
  prizeLocal?: number | null
  lastOpponent?: string | null
  lastScore?: string | null
}
/** `playerId` and `teamId` link the registered player and team; the names stay readable either way. */
export type TournamentAward = {
  title: string
  playerId?: string | null
  recipientName: string
  teamId?: string | null
  teamName?: string | null
  prizeUsd?: number | null
  prizeLocal?: number | null
}
/** What a person did on the broadcast of a tournament or a match (spec 04, ADR-032). */
export type BroadcastRole = Extract<PersonRole, "HOST" | "CASTER" | "INTERVIEWER" | "GUEST_ANALYST">
export const broadcastRoles: BroadcastRole[] = ["HOST", "CASTER", "INTERVIEWER", "GUEST_ANALYST"]
/** What a person did for a team at one tournament. */
export type StaffRole = Extract<PersonRole, "COACH" | "TEAM_ANALYST">
export const staffRoles: StaffRole[] = ["COACH", "TEAM_ANALYST"]
/** A person of the broadcast, named by their PERSON or PLAYER profile page. */
export type CrewMember = { pageId: string; role: BroadcastRole }
/** A member of a team's staff at one tournament; `title` is the wording shown as written, such as an assistant coach's title. */
export type StaffMember = { teamId: string; pageId: string; role: StaffRole; title?: string | null }
export type TournamentLink = { label: string; url: string }
export type TournamentStats = { tournamentId: string; teams: number; matches: number; played: number }
/** The parts a tournament's recording is measured by. */
export type RecordedPart = "result" | "picks" | "players" | "mvp" | "spells" | "enchantments" | "arcana" | "items"
/**
 * How much of a tournament's games is recorded: the games there are and those a score tells of that have no record.
 * Each part sums how much of it every game holds, from 0 to 1 (nine players of ten count 0.9); `due` says of how many
 * games it is counted, since a game whose broadcast is gone is not asked for what only a video shows. `changed` games
 * were edited since they were published.
 */
export type TournamentRecording = {
  tournamentId: string
  games: number
  missing: number
  published: number
  changed: number
  due: Record<RecordedPart, number>
} & Record<RecordedPart, number>
export type TournamentContent = {
  code: string
  name: string
  region: string
  year?: number
  startsOn?: string
  endsOn?: string
  /** The months (`2027-02`) an announced tournament is due in, kept only until its first day is known (`eventSpan`). */
  expectedFrom?: string | null
  expectedUntil?: string | null
  /** Who it is for, absent while no one has said (ADR-097). */
  division?: Division | null
  sourceUrl?: string
  note?: string
  logoUrl?: string
  /** The logo drawn for a dark background; without it logoUrl serves both themes. */
  logoDarkUrl?: string | null
  /** The wide picture at the top of its page, such as the event's key art; without it the circuit's cover stands in. */
  coverUrl?: string | null
  /** Worked out from the points of the event once it has begun (`CompetitionView.tierAssessment`), unless pinned. */
  tier?: TournamentTier
  tierPin?: TierPin | null
  competitionType?: CompetitionType
  venueMode?: VenueMode
  status?: TournamentStatus
  result?: TournamentResult | null
  localCurrency?: string | null
  placements?: TournamentPlacement[]
  awards?: TournamentAward[]
  links?: TournamentLink[]
  /** The main event this tournament is a part of: its qualifier, wildcard, weekly stop or show match. */
  parentTournamentId?: string | null
  /** The broadcast crew of the whole tournament. */
  broadcast?: CrewMember[]
  /** The staff of each team at this tournament. */
  staff?: StaffMember[]
  /**
   * The broadcasts are no longer online, hidden or deleted by the channel that streamed them: what only a video shows
   * of a game without a video of its own stays unknown and is not asked for. Only `true` is kept.
   */
  videosLost?: boolean | null
}
/** A part of a main event as a tab or a list line shows it; opening the part reads its full record. */
export type TournamentPart = {
  id: string
  parentId: string
  name: string
  logoUrl?: string | null
  logoDarkUrl?: string | null
  competitionType?: CompetitionType
  status?: TournamentStatus
  tier?: TournamentTier
  region?: string
  startsOn?: string | null
  endsOn?: string | null
  expectedFrom?: string | null
  expectedUntil?: string | null
  division?: Division | null
}
/** `name` is a name an editor typed; a series made from a generated match carries its `title` instead. */
export type SeriesContent = {
  code: string
  tournamentId: string
  name?: string | null
  title?: MatchTitle | null
  stage?: string
  teamAId: string
  teamBId: string
  bestOf: number
  scheduledAt?: string
  sourceUrl?: string
  note?: string
  result?: SeriesResult | null
  /** The match was played without the rule against re-picking a hero in later games. */
  repeatPicksAllowed?: boolean
  /** The people who worked this match's broadcast, besides the tournament's crew. */
  broadcast?: CrewMember[]
  mvpPlayerId?: string | null
  /** Videos of the match besides `sourceUrl`, such as a re-stream with other commentators. */
  otherVideos?: VideoLink[]
  /**
   * No video of the match is left, as its channel hid or deleted it: nothing only a video shows is asked of its games.
   * It says nothing once the match has a video again.
   */
  videoLost?: boolean | null
}
/**
 * Another video of a match or a game than its `sourceUrl`, such as a re-stream by commentators of another language.
 * `sourceUrl` stays the video of the organizer's own channel: every video second recorded for a game is a second of it.
 */
export type VideoLink = { url: string; label?: string | null }
/** `TEAMS_SWAPPED`: the heroes of the two teams stand under each other's name. `OTHER` is told by the note. */
/** Both teams picked at once without seeing each other's heroes, or both had to field the same five. Nobody banned. */
export type PickMode = "BLIND" | "SAME_HEROES"
export type SourceFault = "TEAMS_SWAPPED" | "PICK" | "BAN" | "OTHER"
/**
 * A point on which a page the game was taken from, such as its Liquipedia page, is wrong; the game itself holds what is
 * right. For a pick or a ban of `teamId`, `written` is the hero the source names, absent when it leaves the turn out,
 * and `correct` the one of the game, absent when nobody knows it. `evidenceUrl` is the video that shows it.
 * `unsettled` marks a pick or a ban that breaks the rules of the match while no video is left to tell what is right: the
 * game keeps it as the source writes it, the note says why, and no statistic counts it.
 */
export type SourceCorrection = {
  sourceUrl: string
  fault: SourceFault
  teamId?: string | null
  written?: Selection | null
  correct?: Selection | null
  evidenceUrl?: string | null
  evidenceSecond?: number | null
  /** yyyy-mm-dd: the day somebody compared the source with the game. */
  checkedOn?: string | null
  note?: string | null
  unsettled?: boolean | null
}
export type SeriesResult = {
  scoreA: number
  scoreB: number
  sourceUrl: string
  verification: ResultVerification
  verifiedOn?: string | null
}
export type ArcanaAllocation = { selection: Selection; count: number; color?: "RED" | "PURPLE" | "GREEN" }
export type EnchantmentAllocation = { selection: Selection; primary: boolean; tier: number; branchCode?: string }
/** `observedAtSeconds` is the game second the source showed the loadout. */
export type Loadout<T> = { status: ObservationStatus; entries: T[]; note?: string; observedAtSeconds?: number | null }
export type InventorySlot = { slot: number; known: boolean; item?: Selection | null }
export type EquipmentSnapshot = { atSeconds: number; slots: InventorySlot[]; note?: string }
export type EquipmentEvent = {
  atSeconds: number
  type: "BUY" | "SELL" | "UPGRADE" | "SWAP"
  item?: Selection
  replacedItem?: Selection
  fromSlot?: number
  toSlot?: number
  note?: string
}
/**
 * Where the first lists put an item (25/11/2026). The service reads it into `role` and `sold` and never answers it, so a
 * client only ever writes the current shape.
 */
export type BuildPlace = "KEPT" | "REPLACED" | "SITUATIONAL"
/**
 * What an item was bought for: the build itself, or protection, such as a revive or an item that saves its holder for
 * a moment. An active effect says nothing of it.
 */
export type BuildRole = "CORE" | "PROTECTIVE"
/**
 * An item of tier 2 or 3 a player built, in the order it was built; buying it again is no second step. `from` are the
 * items that went into it, `replaces` the earlier steps sold for it, `sold` that it was sold for nothing recorded, and
 * `atSeconds` the game second it was held, where one is known. What became of each item is read from the later steps.
 */
export type BuildStep = {
  item: Selection
  from?: Selection[]
  replaces?: Selection[]
  role: BuildRole
  sold?: boolean
  atSeconds?: number | null
}
/** The role last recorded for each item by its id, for the hero first and else for any hero. */
export type BuildRoles = { items: Record<string, BuildRole> }
/**
 * Where the suggestions of a part come from, the first that has any (ADR-043): the recorded games of the hero itself,
 * those of the heroes most like it, those of any hero of its class or lane, or nothing.
 */
export type SuggestionBasis = "HERO" | "RELATED" | "NATURE" | "NONE"
/**
 * A spell, emblem, stone or item and how many players took it. An emblem names the slot it was taken in; a stone its
 * colour and how many stones most pages hold of it.
 */
export type SuggestedPick = {
  id: string
  games: number
  primary?: boolean
  tier?: number
  color?: string
  count?: number
}
/** A whole set of emblems or a whole arcana page, and how many players took exactly it. */
export type SuggestedCombo = { picks: SuggestedPick[]; games: number }
/**
 * The suggestions of one part, the most taken first: `games` players of the `basis` showed it, playing `heroes` (the
 * closest first, none for NATURE).
 */
export type SuggestedPart = {
  basis: SuggestionBasis
  games: number
  heroes: string[]
  picks: SuggestedPick[]
  combos?: SuggestedCombo[]
}
/** What a hero is likely to take, from the games recorded so far; `roles` are its classes on the Wiki. */
export type BuildSuggestion = {
  heroId: string
  lane?: Lane | null
  roles: string[]
  spells: SuggestedPart
  enchantments: SuggestedPart
  arcana: SuggestedPart
  items: SuggestedPart
}
/** The catalogue lists a thing found in a picture comes from, and the game's teams and players (ADR-045). */
export type PictureKind = "HERO" | "ITEM" | "ENCHANTMENT" | "SPELL" | "ARCANA" | "TEAM" | "PLAYER"
/**
 * One thing of the game's catalogue, or one of its teams or players, found in a picture, at a box in the picture's
 * pixels. `sure` when it scored high and far above anything else; `alternatives` are things drawn the same, closest
 * first. A name read from the picture's text (`source` TEXT) carries its line and, when the line gives one, a count.
 * `grey` when a hero is drawn in grey, as a screen draws a ban; a player carries the lane of the mark beside the name.
 */
export type PictureFind = {
  kind: PictureKind
  id: string
  box: { x: number; y: number; width: number; height: number }
  score: number
  sure: boolean
  alternatives: { kind: PictureKind; id: string }[]
  source: "ICON" | "TEXT"
  text?: string
  count?: number
  grey?: boolean
  lane?: Lane
}
/** What the image reader found in a picture; `missingIcons` counts icons of the catalogue it could not load. */
export type PictureReading = { width: number; height: number; found: PictureFind[]; missingIcons: number }
/**
 * A player's numbers when the game ended, as the broadcast's stats screen showed them (ADR-061). Gold and damage are the
 * screen's rounded figures (43.3k is 43300); a number is null where the screen did not show it or it was not read.
 */
export type PlayerStats = {
  kills?: number | null
  deaths?: number | null
  assists?: number | null
  gold?: number | null
  damageDealt?: number | null
  damageTaken?: number | null
}
/** A team's numbers when the game ended; the screens call the objectives DRAGON, SLAYER and BOSS (ADR-061). */
export type SideStats = {
  kills?: number | null
  deaths?: number | null
  assists?: number | null
  gold?: number | null
  towers?: number | null
  dragons?: number | null
  slayers?: number | null
  bosses?: number | null
}
export type Participant = {
  playerId?: string | null
  lane: Lane
  hero: Selection
  spell?: Selection | null
  arcana: Loadout<ArcanaAllocation>
  enchantments: Loadout<EnchantmentAllocation>
  equipmentSnapshots: EquipmentSnapshot[]
  equipmentEvents: EquipmentEvent[]
  note?: string
  /** Game second the source showed the spell. */
  spellObservedAtSeconds?: number | null
  /** The items the player built; empty while nobody wrote them down, so the last snapshot is read instead. */
  build?: BuildStep[]
  /** The player's end-of-game numbers; absent until a stats screen was read. */
  stats?: PlayerStats | null
}
export type GameSide = {
  side: Side
  teamId: string
  bans: Selection[]
  participants: Participant[]
  /** The team's end-of-game numbers; absent until a stats screen was read. */
  stats?: SideStats | null
}
/** A participant position inside one game, independent of the player who filled it. */
export type Seat = { side: Side; lane: Lane }
/**
 * Broadcast stoppage: the game clock holds at `atSeconds` for `durationSeconds` of video. `side` is the team that called
 * it; none where nobody recorded who did, as in games before AIC 2026.
 */
export type VodPause = { atSeconds: number; durationSeconds: number; side?: Side | null }
export type TimelineKind = "KILL" | "OBJECTIVE" | "NOTE"
export type ObjectiveKind = "DARK_SLAYER" | "ABYSSAL_DRAGON" | "TURRET" | "BASE" | "OTHER"
/** Kills use killer/victim/assists, objectives side/objective/by, notes title and optional side. */
export type TimelineEvent = {
  id: string
  atSeconds: number
  kind: TimelineKind
  killer?: Seat | null
  victim?: Seat | null
  assists?: Seat[]
  side?: Side | null
  objective?: ObjectiveKind | null
  by?: Seat | null
  title?: string | null
  note?: string | null
}
/**
 * A teamfight: the span of game clock it took, the team that came out ahead (none for an even trade), where on the
 * battlefield map it happened (an area or lane code), the lives each team took when seen, whether it is a highlight and
 * the YouTube Short of it from the tournament's own channel.
 */
export type Fight = {
  id: string
  fromSeconds: number
  toSeconds: number
  favoured?: Side | null
  place?: string | null
  /** Lives each team took in the fight; null when nobody counted. */
  blueKills?: number | null
  redKills?: number | null
  /** Team kills on the broadcast's scoreboard when the fight ended. */
  blueScore?: number | null
  redScore?: number | null
  highlight: boolean
  videoId?: string | null
  note?: string | null
}
export type GameTimeline = { pauses: VodPause[]; events: TimelineEvent[]; fights?: Fight[] }
export type DraftKind = "BAN" | "PICK"
/**
 * One ban/pick turn in the order it was taken. `atSecond`, a position in the game video, is no longer written or read:
 * only the start of a draft and its lock are marked on the video. Older games may still hold it.
 */
export type DraftTurn = {
  order: number
  kind: DraftKind
  side: Side
  hero?: Selection | null
  atSecond?: number | null
}
/**
 * Ban/pick phase in the game video: its start, the turns in order and the lock after teammates swap heroes.
 * Times are video seconds of `sourceUrl`, like `sourceTimestampSeconds`; the turns themselves are not timed.
 */
export type GameDraft = { startSecond?: number | null; lockedSecond?: number | null; turns: DraftTurn[] }
export type GameContent = {
  seriesId: string
  number: number
  region: string
  locale: string
  seasonId?: string | null
  patchVariantId?: string | null
  startedAt?: string
  durationSeconds?: number | null
  winner?: Side | null
  sourceUrl?: string
  sourceTimestampSeconds?: number
  note?: string
  sides: GameSide[]
  includeUnscoped?: boolean
  /** Kill, objective and note moments plus broadcast pauses; equipment changes stay on participants. */
  timeline?: GameTimeline
  draft?: GameDraft
  mvpPlayerId?: string | null
  /** Videos of the game besides `sourceUrl`; no time of the game refers to them. */
  otherVideos?: VideoLink[]
  /** The points on which a page the game was taken from is wrong. */
  sourceCorrections?: SourceCorrection[]
  /** How the teams got their heroes when they did not draft them; absent for a game that was drafted. */
  pickMode?: PickMode | null
}
export type DocumentView<T> = {
  id: string
  version: number
  createdAt: string
  updatedAt: string
  content: T
  missingFields: string[]
  publishedAt?: string | null
  deletedAt?: string | null
  /** The day of the last activity of a team or player, in a list ordered by recency. */
  lastActiveOn?: string | null
  /** How the row relates to what its picker was opened in; absent when it does not. */
  context?: RankContext
}
export type RankContext = "TEAM_IN_TOURNAMENT" | "TEAM" | "TOURNAMENT" | "PARTICIPANT"
/**
 * How many tournaments each value of a filter leaves beside the search and the other filters; a value that leaves none
 * is missing. `total` counts every tournament of the level.
 */
export type TournamentFacets = {
  total: number
  statuses: Record<string, number>
  tiers: Record<string, number>
  regions: Record<string, number>
  years: Record<string, number>
}
/** What the team directory can be narrowed by, counted like `TournamentFacets`. */
export type TeamFacets = { countries: Record<string, number> }
/** What the player directory can be narrowed by, counted like `TournamentFacets`. */
export type PlayerFacets = {
  countries: Record<string, number>
  lanes: Record<string, number>
  statuses: Record<string, number>
}
export type RegistryRecordState = "ACTIVE" | "DELETED" | "ALL"
export type DeletionUsage = { type: string; count: number; adminPath: string }
export type RecordDeletionImpact = {
  id: string
  version: number
  deletedAt: string | null
  canDelete: boolean
  usages: DeletionUsage[]
}
export type RecordLifecycleState = { id: string; version: number; deletedAt: string | null }
export type PageSlice<T> = { items: T[]; totalElements: number; page: number; size: number }
/** A place where text names someone that no link names yet; see spec 04, links to review. */
export type LinkMentionKind = "GAME_MVP" | "SERIES_MVP" | "SERIES_BROADCAST" | "AWARD_PLAYER" | "AWARD_TEAM"
/**
 * `recordId` is the game, series or tournament to open; `label` is the match ("Team A vs Team B") or the award title;
 * `text` is the name as the text writes it.
 */
export type LinkMention = {
  kind: LinkMentionKind
  recordId: string
  tournamentId: string
  tournamentName: string
  seriesId?: string | null
  gameNumber?: number | null
  label?: string | null
  text: string
}
export type LinkMentionCount = { kind: LinkMentionKind; count: number }
export type Reference = {
  id: string
  code: string
  name: string
  iconUrl?: string | null
  tier?: number | null
  color?: string | null
  branchCode?: string | null
  revisionId?: string | null
  /** The items an item is made of, where the wiki has verified its recipe. */
  components?: string[]
  /** The wiki gives the item an effect its holder activates. */
  active?: boolean
  /**
   * How an emblem works in a game: a button a broadcast shows (ACTIVE), a changed spell (TALENT_UPGRADE) or nothing
   * on screen (PASSIVE); UNKNOWN while the wiki has not said. Absent for everything but emblems.
   */
  activation?: "PASSIVE" | "ACTIVE" | "TALENT_UPGRADE" | "UNKNOWN" | null
  /** Where the game's shop lists an item; absent for everything else and in a published game's snapshot. */
  shop?: ShopPlace | null
  /**
   * The stats an arcana gives, by the wiki's stat codes, so arcana that look alike can sit together; absent for
   * everything else and in snapshots kept before they were recorded.
   */
  statKeys?: string[]
  /**
   * The hero that holds a hero as one of its forms (ADR-024): a team fields one form of a hero at most in a game.
   * Absent for every other entry.
   */
  formOf?: string | null
  /**
   * What one arcana gives of each stat, so a screen can add up an arcana page as the game does; absent for everything
   * else and in snapshots kept before 11/12/2026.
   */
  stats?: ReferenceStat[]
  /**
   * The code of the patch that took an item, arcana, emblem or spell out of the game (ADR-065). Only a game without a
   * patch is offered such an entry; absent for everything still in the game.
   */
  removedInPatch?: string | null
}
/** What one arcana gives of a stat: the wiki's stat code, the figure, and its unit where the wiki gives one. */
export type ReferenceStat = { key: string; value: number; unit?: string | null }
/**
 * An item's group in the game's shop (an item category code of the wiki, such as `cong`) and its cell there while the
 * wiki knows it. `variant` names the set of the group the item belongs to where the group has more than one.
 */
export type ShopPlace = { category: string; row: number | null; column: number | null; variant?: string | null }
/** A group of the game's shop, in the catalog's language. */
export type ItemCategory = { code: string; name: string; iconUrl?: string | null }
export type ResolvedContext = {
  region: string
  locale: string
  rulesetId?: string | null
  seasonId?: string | null
  seasonName?: string | null
  patchVariantId?: string | null
  patchCode?: string | null
  patchTitle?: string | null
  unknown: boolean
  includeUnscoped: boolean
  /** Lists the patch holds nothing of, read from a later patch of the same season instead. */
  borrowed?: BorrowedList[]
}
/** A reference list of a catalog read from another patch than the game's, because the game's patch holds none. */
export type BorrowedList = {
  kind: "heroes" | "items" | "arcana" | "enchantments" | "spells"
  patchVariantId: string
  patchCode?: string | null
  patchTitle?: string | null
}
export type Catalog = {
  heroes: Reference[]
  items: Reference[]
  arcana: Reference[]
  enchantments: Reference[]
  spells: Reference[]
  resolvedContext?: ResolvedContext
  /** The groups of the game's shop in the wiki's order; absent in a published game's snapshot. */
  itemCategories?: ItemCategory[]
}
export type PublishedGame = {
  id: string
  publishedAt: string
  content: GameContent
  teams: Record<string, TeamContent>
  players: Record<string, PlayerContent>
  catalog: Catalog
  series: SeriesContent
  tournament: TournamentContent
  resolvedContext: ResolvedContext
  /**
   * Published while its match was being played and its draft was under way: heroes still to be picked are empty. Only
   * the games of its match list it; other lists and the statistics wait for the last pick.
   */
  drafting?: boolean
  /** The names players went by in the tournament, by player id, where those are not their nicknames. */
  shownNames?: Record<string, string>
}
