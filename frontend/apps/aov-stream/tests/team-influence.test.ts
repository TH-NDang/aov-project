import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionScene, CompetitionView } from "@aov/community-contracts"
import {
  knownTeams,
  landParts,
  landsAt,
  mapYears,
  playingAt,
  teamFeats,
  worthAt,
} from "../src/features/tournaments/team-map/model/team-influence.ts"
import { keptBook } from "../src/features/tournaments/team-map/model/plan-book.ts"
import { competition } from "./fixtures/competition.ts"

const now = Date.parse("2026-12-20T00:00:00Z")

/** A finished competition whose final table gives a place to each team, in order; every team is Vietnamese. */
function finished(
  id: string,
  places: Record<string, string>,
  tournament: object = {},
  countries: Record<string, string> = {},
): CompetitionView {
  const teams = Object.keys(places)
  const view = competition([{ key: "F", a: teams[0]!, b: teams[1] ?? "z" }], {
    id,
    tournament: {
      competitionType: "LEAGUE",
      tier: "A",
      status: "FINISHED",
      startsOn: "2026-11-01",
      endsOn: "2026-12-20",
      placements: Object.entries(places).map(([teamId, place]) => ({ teamId, teamName: teamId, place })),
      ...tournament,
    },
  })
  view.content.teams = Object.fromEntries(
    teams.map((team) => [team, { code: team, name: team, shortName: team, country: countries[team] ?? "VN" }]),
  ) as CompetitionView["content"]["teams"]
  return view
}

const divided = (views: CompetitionView[], at = now) => {
  const feats = teamFeats(views, at)
  return landsAt(feats, knownTeams(views), playingAt(feats, at), at)
}

const shares = (views: CompetitionView[], at = now) => {
  const lands = divided(views, at)
  return (code: "VN" | "TH") => (lands.get(code) ?? []).map(({ id, share }) => [id, Math.round(share * 100)])
}

test("the champion holds more of its country than the runner-up, and that one more than the third", () => {
  assert.deepEqual(shares([finished("c", { a: "1", b: "2", c: "3-4", d: "3-4" })])("VN"), [
    ["a", 50],
    ["b", 25],
    ["c", 13],
    ["d", 13],
  ])
})

test("a place in a greater tournament is worth more", () => {
  const views = [finished("great", { a: "1" }, { tier: "S" }), finished("small", { b: "1" }, { tier: "B" })]
  assert.deepEqual(shares(views)("VN"), [
    ["a", 86],
    ["b", 14],
  ])
})

test("a place loses half its worth every eight months and all of it after three years", () => {
  const [feat] = teamFeats([finished("c", { a: "1" }, { endsOn: "2023-12-20" })], now)
  const after = (years: number) => worthAt(feat!, feat!.endedAt + years * 365.25 * 86_400_000) / feat!.points
  assert.deepEqual(
    [0, 8 / 12, 16 / 12, 2, 3.01, -0.1].map((years) => Math.round(after(years) * 1000) / 1000),
    [1, 0.5, 0.25, 0.125, 0, 0],
  )
})

test("qualifiers, show matches, open competitions and places from the fifth on move no border", () => {
  const views = [
    finished("qualifier", { a: "1" }, { competitionType: "QUALIFIER" }),
    finished("show", { a: "1" }, { competitionType: "SHOWMATCH" }),
    finished("open", { a: "1" }, { status: "ONGOING", endsOn: "2026-12-30" }),
    finished("lowest", { a: "1" }, { tier: "D" }),
    finished("fifth", { a: "5-6" }),
  ]
  assert.deepEqual(teamFeats(views, now), [])
})

test("each country is divided among its own teams, and national sides own no land", () => {
  const views = [finished("c", { a: "1", b: "2", vietnam: "3" }, {}, { b: "TH" })]
  assert.deepEqual(shares(views)("VN"), [["a", 50]])
  assert.deepEqual(shares(views)("TH"), [["b", 25]])
})

test("one small title leaves most of a country to nobody", () => {
  assert.deepEqual(shares([finished("small", { a: "1" }, { tier: "B" })])("VN"), [["a", 21]])
})

test("many teams without a result take little from those with one", () => {
  const views = [finished("c", { a: "1", b: "2", c: "3-4", d: "3-4" })]
  const teams = new Map(knownTeams(views))
  const playing = new Set(["a", "b", "c", "d"])
  for (let index = 0; index < 100; index += 1) {
    teams.set(`new${index}`, { ...teams.get("a")!, code: `new${index}` })
    playing.add(`new${index}`)
  }
  const [first] = landsAt(teamFeats(views, now), teams, playing, now).get("VN")!
  assert.equal(first!.id, "a")
  assert.ok(first!.share >= 0.4, `${first!.share}`)
})

test("a small team keeps enough land for its logo", () => {
  const views = [
    ...["2024", "2025", "2026"].map((year) => finished(year, { a: "1" }, { tier: "S", endsOn: `${year}-12-01` })),
    finished("small", { b: "4" }, { tier: "C" }),
  ]
  const [, [team, share]] = shares(views)("VN") as [string, number][]
  assert.equal(team, "b")
  assert.ok(share! >= 1)
})

test("what each place gives adds up to the team's part, and titles of long ago are only counted", () => {
  const views = [
    finished("a1", { a: "1", b: "2" }, { tier: "S", endsOn: "2026-12-01" }),
    finished("a2", { a: "2", b: "1" }, { tier: "A", endsOn: "2026-06-01" }),
    finished("a3", { a: "4" }, { tier: "C", endsOn: "2024-06-01" }),
    ...["2019", "2020", "2021"].map((year) => finished(year, { b: "1" }, { tier: "S", endsOn: `${year}-12-01` })),
  ]
  const [a, b] = divided(views).get("VN")!
  const whole = Math.round(a!.share * 100)
  const parts = landParts(a!, whole)
  assert.equal(
    parts.reduce((sum, part) => sum + part, 0),
    whole,
  )
  assert.equal(parts.length, 3)
  assert.equal(parts[2], 0, "a small old place gives less than one in a hundred")
  assert.deepEqual([a!.id, a!.oldTitles, b!.id, b!.oldTitles], ["a", 0, "b", 3])
})

test("the map goes back to the first year with a place that counts", () => {
  const feats = teamFeats([finished("c", { a: "1" }, { endsOn: "2024-05-01" })], now)
  assert.deepEqual(mapYears(feats, now), [2024, 2025, 2026])
  assert.deepEqual(mapYears([], now), [2026])
})

test("the roster of now comes from the scene, that of a year gone by from the newest competition that counted then", () => {
  const views = [
    finished("old", { a: "1" }, { startsOn: "2024-05-01", endsOn: "2024-06-01" }),
    finished("older", { a: "1" }, { startsOn: "2023-05-01", endsOn: "2023-06-01" }),
    finished("new", { a: "2", b: "1" }),
  ]
  const own = { id: "a", name: "A", region: "VN", competitionId: "new", rosterOf: "new", staff: [] }
  const scene = {
    since: "2025-12-24",
    teams: [
      { ...own, players: [{ id: "p", name: "P", status: "ACTIVE", captain: false }] },
      { ...own, id: "b", name: "B", players: [] },
    ],
    voices: [],
    resting: 0,
  } as unknown as CompetitionScene
  const book = keptBook(views, scene, now)
  const at = (year: number, id: string) => {
    const roster = book.rosterOf(
      book
        .teams(year)
        .get("VN")!
        .find((team) => team.id === id)!,
      year,
    )
    return roster && [roster.view.id, roster.team?.id ?? null]
  }
  assert.deepEqual(at(2026, "a"), ["new", "a"])
  assert.equal(at(2026, "b"), null, "nobody is listed for it")
  assert.deepEqual(at(2024, "a"), ["old", null])
  assert.equal(keptBook(views, scene, now), book, "the same lists are not worked out again")
  assert.notEqual(keptBook([...views], scene, now), book)
})
