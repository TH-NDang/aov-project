import assert from "node:assert/strict"
import { test } from "node:test"
import type {
  CommunityProfile,
  CompetitionScene,
  PersonRole,
  SceneMember,
  SceneTeam,
  SceneVoice,
} from "@aov/community-contracts"
import {
  leadingRows,
  pageVoice,
  rosterAt,
  sceneLineup,
  sceneRegions,
  sceneVoices,
  voicesByRegion,
  type ShownVoice,
} from "../src/lib/scene-model.ts"
import { competition, on } from "./fixtures/competition.ts"
import { tableThenBracket } from "./fixtures/table-then-bracket.ts"

const member = (id: string, extra: Partial<SceneMember> = {}): SceneMember => ({
  id,
  name: id.toUpperCase(),
  lane: "MID",
  status: "ACTIVE",
  captain: false,
  ...extra,
})
const team = (id: string, extra: Partial<SceneTeam> = {}): SceneTeam => ({
  id,
  name: id.toUpperCase(),
  region: "VN",
  competitionId: "competition",
  players: [member(`${id}1`)],
  staff: [],
  ...extra,
})
const scene = (...teams: SceneTeam[]): CompetitionScene => ({ since: "2025-12-24", teams, voices: [], resting: 0 })
const now = Date.parse(on(13)) - 3_600_000
/** The last two matches of the bracket are still to be played: B waits in the final, C and A meet for the other place. */
const running = tableThenBracket({ status: "ONGOING", open: ["lf", "gf"] })

test("a team still in the competition comes with its next match, one put out with where it went out", () => {
  const [region] = sceneRegions(scene(team("f"), team("b"), team("a")), [running], now)
  assert.deepEqual(
    region!.rows.map((row) => [row.team.id, row.state, row.next?.match.key ?? row.end?.out?.match.key]),
    [
      ["a", "playing", "lf"],
      ["b", "playing", "gf"],
      ["f", "out", "lsf"],
    ],
  )
  assert.equal(region!.event, running)
  assert.equal(region!.inEvent, 3)
})

test("a team done with its last competition carries the place the record or the podium gives it", () => {
  const over = tableThenBracket()
  const later = Date.parse("2026-12-01T00:00:00Z")
  const [region] = sceneRegions(scene(team("b"), team("c", { place: "2" }), team("h", { place: "7-8" })), [over], later)
  assert.deepEqual(
    region!.rows.map((row) => [row.team.id, row.state, row.place]),
    [
      ["b", "done", "1"],
      ["c", "done", "2"],
      ["h", "done", "7-8"],
    ],
  )
  assert.equal(region!.event, null)
})

test("a team in a competition under way stands there even when a later one already names it", () => {
  const ahead = competition([{ key: "m1", a: "a", b: "x", scheduledAt: "2027-01-10T09:00:00Z" }], {
    id: "ahead",
    tournament: { startsOn: "2027-01-10", endsOn: "2027-01-12", status: "UPCOMING" },
  })
  const teams = scene(team("a", { competitionId: "ahead" }), team("x", { competitionId: "ahead" }))
  const [region] = sceneRegions(teams, [ahead, running], now)
  assert.deepEqual(
    region!.rows.map((row) => [row.team.id, row.view!.id, row.state]),
    [
      ["a", "competition", "playing"],
      ["x", "ahead", "playing"],
    ],
  )
})

test("regions keep one order with teams of no known region last, and lead with the competition under way", () => {
  const rest = ["p", "q", "r", "s"].map((id) => team(id, { competitionId: "gone" }))
  const own = ["a", "b", "c", "d", "e"].map((id) => team(id))
  const regions = sceneRegions(
    scene(team("z", { region: null }), team("t", { region: "TH" }), ...rest, ...own),
    [running],
    now,
  )
  assert.deepEqual(
    regions.map(({ region }) => region),
    ["VN", "TH", null],
  )
  assert.deepEqual(
    leadingRows(regions[0]!)
      .map((row) => row.team.id)
      .sort(),
    ["a", "b", "c", "d", "e"],
  )
  assert.equal(regions[0]!.rows.length, 9)
})

test("a team with nobody on record follows those with a roster, and unknown competitions leave it without one", () => {
  const teams = scene(team("p", { competitionId: "gone", players: [] }), team("q", { competitionId: "gone" }))
  const [region] = sceneRegions(teams, [], now)
  assert.deepEqual(
    region!.rows.map((row) => [row.team.id, row.view, row.state]),
    [
      ["q", null, "done"],
      ["p", null, "done"],
    ],
  )
})

test("a roster is read lane by lane, the bench and players of no known lane after it", () => {
  const { lanes, others } = sceneLineup([
    member("top", { lane: "TOP" }),
    member("mid1"),
    member("mid2"),
    member("nolane", { lane: null }),
    member("bench", { status: "SUBSTITUTE", lane: "TOP" }),
  ])
  assert.deepEqual(
    lanes.map(({ lane, players }) => [lane, players.map(({ id }) => id)]),
    [
      ["TOP", ["top"]],
      ["JUNGLE", []],
      ["MID", ["mid1", "mid2"]],
      ["DRAGON", []],
      ["SUPPORT", []],
    ],
  )
  assert.deepEqual(
    others.map(({ id }) => id),
    ["nolane", "bench"],
  )
  assert.deepEqual(sceneLineup([member("a", { lane: null })]).lanes, [])
})

test("a competition tells who it lists for a team, without those it no longer counts or cannot name", () => {
  const view = competition([{ key: "m1", a: "a", b: "b" }], { id: "old" })
  view.content.players = { p1: { nickname: "One" }, p2: { nickname: "Two" }, p3: { nickname: "Three" } } as never
  view.content.rosters = [
    { teamId: "a", playerId: "p1", lane: "MID", status: "ACTIVE", captain: true },
    { teamId: "a", playerId: "p2", shownName: "Twoo" },
    { teamId: "a", playerId: "p3", status: "INACTIVE" },
    { teamId: "a", playerId: "unknown" },
    { teamId: "b", playerId: "p3" },
  ] as never
  view.content.tournament.staff = [
    { teamId: "a", pageId: "coach", role: "COACH" },
    { teamId: "a", pageId: "gone", role: "ANALYST" },
    { teamId: "b", pageId: "coach", role: "COACH" },
  ] as never
  view.content.people = { coach: { id: "coach", name: "Han" } } as never
  const { players, staff } = rosterAt(view, "a")
  assert.deepEqual(
    players.map(({ name, lane, status, captain }) => [name, lane, status, captain]),
    [
      ["One", "MID", "ACTIVE", true],
      ["Twoo", undefined, "UNKNOWN", false],
    ],
  )
  assert.deepEqual(
    staff.map(({ name, role }) => [name, role]),
    [["Han", "COACH"]],
  )
})

test("a voice keeps the region its flag is drawn from, and none where the scene tells none", () => {
  const voice = { id: "a", name: "A", roles: ["CASTER"], competitionId: "c" } satisfies SceneVoice
  const shown = sceneVoices([{ ...voice, region: "TW" }, voice])
  assert.deepEqual(
    shown.map(({ region }) => region),
    ["TW", undefined],
  )
})

test("a page tells of a voice no recent broadcast lists, but not of a coach", () => {
  const page = (personRoles: PersonRole[]) => ({ id: "g", content: { name: "GHot", country: "TW", personRoles } })
  assert.deepEqual(pageVoice(page(["COACH", "CASTER"]) as unknown as CommunityProfile), {
    id: "g",
    name: "GHot",
    region: "TW",
    role: "CASTER",
  })
  assert.equal(pageVoice(page(["COACH"]) as unknown as CommunityProfile), null)
  assert.equal(pageVoice({ id: "g", content: null }), null)
})

test("voices stand region by region, in the order they came within one", () => {
  const voice = (id: string, region: ShownVoice["region"]): ShownVoice => ({ id, name: id, region, role: "CASTER" })
  const voices = [
    voice("tw1", "TW"),
    voice("none", undefined),
    voice("vn", "VN"),
    voice("tw2", "TW"),
    voice("th", "TH"),
  ]
  assert.deepEqual(
    voicesByRegion(voices).map(({ id }) => id),
    ["vn", "th", "tw1", "tw2", "none"],
  )
})

test("a voice is named by what it mostly does, and one that only came as a guest is left out", () => {
  const voice = (id: string, ...roles: SceneVoice["roles"]) => ({ id, name: id, roles, competitionId: "c" })
  const shown = sceneVoices([
    voice("caster", "GUEST_ANALYST", "CASTER"),
    voice("guest", "GUEST_ANALYST"),
    voice("host", "INTERVIEWER", "HOST"),
    voice("interviewer", "INTERVIEWER"),
  ])
  assert.deepEqual(
    shown.map(({ id, role }) => [id, role]),
    [
      ["caster", "CASTER"],
      ["host", "HOST"],
      ["interviewer", "INTERVIEWER"],
    ],
  )
})
