import assert from "node:assert/strict"
import { test } from "node:test"
import type { ProfileHistory, ReferenceName, TeamContent } from "@aov/community-contracts"
import {
  careerStints,
  currentTeam,
  latestSteps,
  medalsOf,
  teamPath,
  teamReference,
} from "../src/features/community/model/career-model.ts"
import { achievementGroups, competitionLinks } from "../src/features/community/model/profile-records-model.ts"
import type { PlayerSeason } from "../src/lib/participant-model.ts"
import { competition } from "./fixtures/competition.ts"

const step = (
  title: string,
  startsOn: string,
  endsOn: string,
  extra: Partial<ProfileHistory> = {},
): ProfileHistory => ({
  title,
  startsOn,
  endsOn,
  ...extra,
})
const season = (id: string, name: string, days: [string, string], team: string, place: string | null) => {
  const view = competition([], { id, tournament: { name, startsOn: days[0], endsOn: days[1] } })
  const content = { name: team, shortName: team.slice(0, 2) } as TeamContent
  return { view, teamId: `id-${team}`, team: content, lane: null, place, awards: [], mvps: 0 } satisfies PlayerSeason
}
const stintsOf = (history: ProfileHistory[], seasons: PlayerSeason[] = [], player = true) =>
  careerStints({ history, seasons, links: competitionLinks(seasons.map(({ view }) => view)), player })
const told = (stints: ReturnType<typeof stintsOf>) =>
  stints.map(({ team, from, to, steps }) => [team?.name ?? null, from, to, steps.length])

test("the competitions of one team stand together, the latest team first", () => {
  const stints = stintsOf([
    step("Winter 2024 · Box", "2024-08-10", "2024-10-27"),
    step("Spring 2024 · One Star", "2024-03-02", "2024-05-19"),
    step("Winter 2023 · V Gaming", "2023-08-24", "2023-10-22"),
    step("Spring 2023 · V Gaming", "2023-02-16", "2023-05-14"),
  ])

  assert.deepEqual(told(stints), [
    ["Box", 2024, 2024, 1],
    ["One Star", 2024, 2024, 1],
    ["V Gaming", 2023, 2023, 2],
  ])
})

test("a week with the national team does not break a run, a season with another team does", () => {
  const stints = stintsOf([
    step("Spring 2025 · Box", "2025-02-22", "2025-05-11"),
    step("Asian Games · Vietnam", "2024-11-28", "2024-11-29"),
    step("Winter 2024 · Box", "2024-08-10", "2024-10-27"),
    step("Year 2023 · Flash", "2023-02-01", "2023-11-30"),
    step("Winter 2022 · Box", "2022-08-10", "2022-10-27"),
  ])

  assert.deepEqual(told(stints), [
    ["Box", 2024, 2025, 2],
    ["Vietnam", 2024, 2024, 1],
    ["Flash", 2023, 2023, 1],
    ["Box", 2022, 2022, 1],
  ])
})

test("a published competition completes the step that names it and adds the one the record lacks", () => {
  const stints = stintsOf(
    [step("Spring 2025 · Box", "2025-02-22", "2025-05-11")],
    [
      season("new", "Winter 2025", ["2025-08-14", "2025-11-02"], "Box", "2"),
      season("known", "Spring 2025", ["2025-02-22", "2025-05-11"], "Box", "3"),
    ],
  )

  assert.deepEqual(
    stints.map(({ team, steps }) => [team?.teamId, steps.map(({ competitionId, place }) => [competitionId, place])]),
    [
      [
        "id-Box",
        [
          ["new", "2"],
          ["known", "3"],
        ],
      ],
    ],
  )
})

test("a transfer within a competition gives its place to the team of the end alone", () => {
  const stints = stintsOf(
    [
      step("Winter 2020 · V Gaming", "2020-08-22", "2020-11-08", { tournamentId: "w" }),
      step("Winter 2020 · Evos", "2020-08-22", "2020-11-08", { tournamentId: "w" }),
    ],
    [season("w", "Winter 2020", ["2020-08-22", "2020-11-08"], "V Gaming", "5")],
  )

  assert.deepEqual(
    stints.map(({ team, steps }) => [team?.name, steps[0]!.place]),
    [
      ["V Gaming", "5"],
      ["Evos", null],
    ],
  )
})

test("the words beside a step name the team of a player and the job of anyone else", () => {
  const history = [step("Spring 2025", "2025-02-22", "2025-05-11", { role: "Box" })]
  const coach = [step("Spring 2025 · Box", "2025-02-22", "2025-05-11", { role: "Head coach" })]

  assert.equal(stintsOf(history)[0]!.team?.name, "Box")
  assert.equal(stintsOf(history, [], false)[0]!.team, null)
  assert.deepEqual(
    [stintsOf(coach, [], false)[0]!.team?.name, stintsOf(coach, [], false)[0]!.steps[0]!.role],
    ["Box", "Head coach"],
  )
})

test("the place comes from the achievements of the page where no published competition tells it", () => {
  const links = competitionLinks([])
  const groups = achievementGroups([{ title: "Spring 2019", placement: "Runner-up", date: "2019-05-01" }], links)
  const [stint] = careerStints({
    history: [step("Spring 2019 · Box", "2019-02-01", "2019-05-01")],
    links,
    groups,
    player: true,
  })

  assert.equal(stint!.steps[0]!.place, "2")
})

test("the team of the latest run is the current one for a year after its last competition", () => {
  const stints = stintsOf([step("Winter 2025 · Box", "2025-08-14", "2025-11-02")])

  assert.equal(currentTeam(stints, Date.parse("2026-06-01"))?.name, "Box")
  assert.equal(currentTeam(stints, Date.parse("2027-01-01")), null)
})

test("medals leave out qualifiers and shared places", () => {
  const steps = [
    { name: "Spring", place: "1" },
    { name: "Winter", place: "2" },
    { name: "Spring Qualifier", place: "1" },
    { name: "World Cup", place: "3-4" },
  ]

  assert.deepEqual(medalsOf(steps), [1, 1, 0])
})

test("the latest steps keep their runs", () => {
  const stints = stintsOf([
    step("C · Box", "2025-08-14", "2025-11-02"),
    step("B · Flash", "2024-08-14", "2024-11-02"),
    step("A · Flash", "2024-02-14", "2024-05-02"),
  ])

  assert.deepEqual(told(latestSteps(stints, 2)), [
    ["Box", 2025, 2025, 1],
    ["Flash", 2024, 2024, 1],
  ])
})

test("a team is found by its id, then its name, then a name it had before", () => {
  const names = [
    { id: "1", kind: "TEAM", name: "Saigon Phantom", aliases: ["Phoenix"], path: "/teams/1" },
    { id: "2", kind: "TEAM", name: "Phoenix", path: "/teams/2" },
    { id: "3", kind: "CIRCUIT", name: "Box", path: "/pages/3" },
  ] as ReferenceName[]

  assert.equal(teamReference(names, { name: "Phoenix", teamId: "1" })?.id, "1")
  assert.equal(teamReference(names, { name: "phoenix" })?.id, "2")
  assert.equal(teamReference(names, { name: "Box" }), undefined)
})

test("a step opens its team where the site has it, not the page nobody published", () => {
  const history = [
    step("Winter 2024", "2024-08-10", "2024-10-27", { role: "Phoenix", relatedPageId: "draft-page" }),
    step("Spring 2023", "2023-02-16", "2023-05-14", { role: "Old Club", relatedPageId: "other-page" }),
    step("Winter 2021", "2021-08-10", "2021-10-27", { role: "Garena", relatedPageId: "organization" }),
  ]
  const names = [
    { id: "9", kind: "TEAM", name: "Phoenix", path: "/teams/9" },
    { id: "7", kind: "TEAM", name: "Phoenix", path: "/teams/7" },
  ] as ReferenceName[]
  const stints = careerStints({
    history,
    teamsByPage: { "draft-page": "7", "other-page": "5" },
    links: competitionLinks([]),
    player: true,
  })

  assert.deepEqual(
    stints.map(({ team }) => teamPath(team!, teamReference(names, team!))),
    ["/teams/7", null, "/pages/organization"],
  )
})
