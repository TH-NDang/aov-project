import type {
  CommunityProfile,
  CompetitionScene,
  CompetitionView,
  CompetitiveRegion,
  PersonRole,
  SceneMember,
  SceneVoice,
  SceneTeam,
} from "@aov/community-contracts"
import { COMPETITIVE_REGIONS, regionOfCountry } from "@aov/community-contracts/qualification"
import { competitionStatus, isOver } from "./competition-model.ts"
import type { CompetitionMatch } from "./match-model.ts"
import { scheduleParts } from "./match-schedule.ts"
import { teamMatches, teamPlace } from "./participant-model.ts"
import { teamEnds, type TeamEnd } from "./podium.ts"

/**
 * A team of the scene and where it stands: `playing` in a competition that is on or announced, with the match it plays
 * next where one is known; put `out` of one that is still on, where `end` says; or `done` with the last it entered,
 * where it took `place`. `view` is that competition; null while the list of competitions does not hold it.
 */
export type SceneRow = {
  team: SceneTeam
  view: CompetitionView | null
  state: "playing" | "out" | "done"
  next: CompetitionMatch | null
  end: TeamEnd | null
  place: string | null
}

/** The teams of a region, and the competition under way that most of them are in with how many are. */
export type SceneRegion = {
  region: CompetitiveRegion | null
  event: CompetitionView | null
  inEvent: number
  rows: SceneRow[]
}

/** Teams a region shows at first where no competition under way says which matter most. */
const FEW = 4

/** What the scene knows about each competition once, however many teams ask. */
type Known = { on: { view: CompetitionView; ends: Map<string, TeamEnd> }[]; views: Map<string, CompetitionView> }

function rowOf(team: SceneTeam, { on, views }: Known, now: number): SceneRow {
  const under = on.filter(({ view }) => view.content.teams[team.id])
  // Still in one of them before put out of another, whichever of the two is newer.
  const current = under.find(({ ends }) => ends.get(team.id)?.ends !== "out") ?? under[0]
  if (current) {
    const { view, ends } = current
    const end = ends.get(team.id) ?? null
    if (end?.ends === "out") return { team, view, state: "out", next: null, end, place: null }
    return { team, view, state: "playing", next: nextMatch(view, team.id, now), end: null, place: null }
  }
  const view = views.get(team.competitionId) ?? null
  const ahead = view && !isOver(competitionStatus(view.content, now))
  if (ahead) return { team, view, state: "playing", next: nextMatch(view, team.id, now), end: null, place: null }
  const place = team.place ?? (view && teamPlace(view, team.id))
  return { team, view, state: "done", next: null, end: null, place }
}

const nextMatch = (view: CompetitionView, teamId: string, now: number) =>
  scheduleParts(teamMatches(view, teamId), now).upcoming[0] ?? null

const startOf = (row: SceneRow) => Date.parse(row.next?.match.scheduledAt || "") || Infinity
const STATES = ["playing", "out", "done"]

/** Those who play soonest first, then those put out, then the others as they were last seen; empty rosters last. */
const nearestFirst = (a: SceneRow, b: SceneRow) =>
  STATES.indexOf(a.state) - STATES.indexOf(b.state) ||
  Number(!a.team.players.length) - Number(!b.team.players.length) ||
  (startOf(a) === startOf(b) ? 0 : startOf(a) - startOf(b))

/** The competition most of these teams are in now, a team put out of it included. */
function eventOf(rows: SceneRow[]) {
  const counts = new Map<CompetitionView, number>()
  for (const { view, state } of rows) if (view && state !== "done") counts.set(view, (counts.get(view) ?? 0) + 1)
  const [most] = [...counts].sort((a, b) => b[1] - a[1])
  return { event: most?.[0] ?? null, inEvent: most?.[1] ?? 0 }
}

/** Who plays now by region, in the order the regions are named everywhere; teams of no known region come last. */
export function sceneRegions(scene: CompetitionScene, competitions: readonly CompetitionView[], now = Date.now()) {
  const known: Known = {
    on: competitions
      .filter((view) => competitionStatus(view.content, now) === "ONGOING")
      .map((view) => ({ view, ends: teamEnds(view, now) })),
    views: new Map(competitions.map((view) => [view.id, view])),
  }
  const rows = scene.teams.map((team) => rowOf(team, known, now))
  return [...COMPETITIVE_REGIONS, null].flatMap((region): SceneRegion[] => {
    const own = rows.filter((row) => (row.team.region ?? null) === region).sort(nearestFirst)
    return own.length ? [{ region, ...eventOf(own), rows: own }] : []
  })
}

/** The teams a region shows among all the others: those in its competition under way, or its first few. */
export const leadingRows = ({ rows, event }: SceneRegion) => {
  const here = rows.filter((row) => row.view === event && row.state !== "done")
  return here.length >= FEW ? here : rows.slice(0, FEW)
}

/** The people a competition lists for a team, the way the scene tells those of a team that plays now. */
export function rosterAt({ content }: CompetitionView, teamId: string): Pick<SceneTeam, "players" | "staff"> {
  return {
    players: content.rosters.flatMap(({ teamId: of, playerId, shownName, lane, status = "UNKNOWN", captain }) => {
      const name = shownName || content.players[playerId]?.nickname
      return of === teamId && status !== "INACTIVE" && name
        ? [{ id: playerId, name, lane, status, captain: captain === true }]
        : []
    }),
    staff: (content.tournament.staff ?? []).flatMap(({ teamId: of, pageId, role, title }) => {
      const person = of === teamId ? content.people?.[pageId] : undefined
      return person ? [{ id: person.id, name: person.name, role, title }] : []
    }),
  }
}

/** What someone does on the broadcasts, the first of these being what they are named by; a guest is no voice of theirs. */
const VOICE_ROLES = ["HOST", "CASTER", "INTERVIEWER"] as const
export type ShownVoice = Pick<SceneVoice, "id" | "name" | "region"> & { role: (typeof VOICE_ROLES)[number] }

const mostly = (roles: readonly PersonRole[]) => VOICE_ROLES.find((one) => roles.includes(one))

/** The voices of the broadcasts with what each mostly does, without those who only came as guests. */
export const sceneVoices = (voices: readonly SceneVoice[]) =>
  voices.flatMap(({ id, name, region, roles }): ShownVoice[] => {
    const role = mostly(roles)
    return role ? [{ id, name, region, role }] : []
  })

/** A voice no recent broadcast lists, as their own page tells of them; null for a page of someone else. */
export function pageVoice({ id, content }: Pick<CommunityProfile, "id" | "content">): ShownVoice | null {
  const role = mostly(content?.personRoles ?? [])
  return content && role ? { id, name: content.name, region: regionOfCountry(content.country), role } : null
}

/** Voices in the order the regions are named everywhere, as they came within one; those of no known region last. */
export const voicesByRegion = (voices: readonly ShownVoice[]) =>
  [...COMPETITIVE_REGIONS, null].flatMap((region) => voices.filter((voice) => (voice.region ?? null) === region))

const LANES = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"] as const

/**
 * A roster as its card shows it: those who start by lane, more than one where the record names more, then everyone
 * else. Nothing in `lanes` where the record tells no lane at all.
 */
export function sceneLineup(players: readonly SceneMember[]) {
  const starts = (player: SceneMember) => player.status !== "SUBSTITUTE" && !!player.lane
  const starters = players.filter(starts)
  return {
    lanes: starters.length
      ? LANES.map((lane) => ({ lane, players: starters.filter((player) => player.lane === lane) }))
      : [],
    others: players.filter((player) => !starts(player)),
  }
}
export type SceneLineup = ReturnType<typeof sceneLineup>
