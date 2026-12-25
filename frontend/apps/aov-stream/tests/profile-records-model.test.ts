import assert from "node:assert/strict"
import { test } from "node:test"
import type { ReferenceName } from "@aov/community-contracts"
import {
  achievementGroups,
  achievementYears,
  bestPlace,
  competitionLinks,
  honourTally,
  isTitle,
  withPublishedPlaces,
} from "../src/features/community/model/profile-records-model.ts"
import { competition } from "./fixtures/competition.ts"

const season = (id: string, name: string, endsOn: string, extra: object = {}) =>
  competition([{ key: "f", a: "a", b: "b" }], { id, tournament: { name, endsOn, status: "FINISHED", ...extra } })
const record = (title: string, placement: string, date: string) => ({ title, placement, date })
const groups = (...items: ReturnType<typeof record>[]) => achievementGroups(items, competitionLinks([]))
const word = (place: string) => `place ${place}`

test("a published result the record does not hold becomes an entry that opens its competition", () => {
  const [first] = withPublishedPlaces([], [{ view: season("s", "Spring 2026", "2026-05-10"), place: "2" }], word)

  assert.deepEqual(
    [first!.title, first!.competitionId, first!.date, first!.placements],
    ["Spring 2026", "s", "2026-05-10", ["place 2"]],
  )
})

test("the same words in another order are the same competition, which gives the entry its name and page", () => {
  const merged = withPublishedPlaces(
    groups(record("Garena Challenger Series Spring 2026", "Champion", "2026-05-09")),
    [{ view: season("s", "Garena Challenger Series 2026 Spring", "2026-05-10"), place: "1" }],
    word,
  )

  assert.deepEqual(
    merged.map(({ title, competitionId, placements }) => [title, competitionId, placements]),
    [["Garena Challenger Series 2026 Spring", "s", ["Champion"]]],
  )
})

test("the same place on the same day is the same result under another name", () => {
  const merged = withPublishedPlaces(
    groups(record("Arena of Glory Winter 2025", "Runner-up", "2025-11-02")),
    [{ view: season("s", "Đấu Trường Danh Vọng Mùa Đông 2025", "2025-11-02"), place: "2" }],
    word,
  )

  assert.equal(merged.length, 1)
  assert.equal(merged[0]!.competitionId, "s")
})

test("a result the record lists twice is one, kept in the form that names its competition", () => {
  const [only, ...rest] = achievementGroups(
    [
      record("Arena of Glory Spring 2021", "Champion", "2021-05-09"),
      { ...record("Đấu Trường Danh Vọng Mùa Xuân 2021", "Champion", "2021-05-09"), tournamentId: "s" },
    ],
    competitionLinks([]),
  )

  assert.deepEqual([only!.title, rest.length], ["Đấu Trường Danh Vọng Mùa Xuân 2021", 0])
})

test("an award of the same day is kept beside the result", () => {
  const kept = achievementGroups(
    [
      record("Arena of Glory Spring 2021", "MVP", "2021-05-09"),
      { ...record("Đấu Trường Danh Vọng Mùa Xuân 2021", "Champion", "2021-05-09"), tournamentId: "s" },
    ],
    competitionLinks([]),
  )

  assert.equal(kept.length, 2)
})

test("a result on the same day with another place stays apart", () => {
  const merged = withPublishedPlaces(
    groups(record("Arena of Glory Winter 2025", "MVP", "2025-11-02")),
    [{ view: season("s", "Đấu Trường Danh Vọng Mùa Đông 2025", "2025-11-02"), place: "1" }],
    word,
  )

  assert.equal(merged.length, 2)
})

test("qualifiers, parts of a competition and places below the fourth add nothing", () => {
  const places = [
    { view: season("q", "Qualifier", "2026-01-01", { competitionType: "QUALIFIER" }), place: "1" },
    { view: season("p", "Wildcard", "2026-01-01", { parentTournamentId: "main" }), place: "1" },
    { view: season("l", "League", "2026-01-01"), place: "5-8" },
    { view: season("u", "Unknown", "2026-01-01"), place: null },
  ]

  assert.deepEqual(withPublishedPlaces([], places, word), [])
})

test("merged results stand newest first", () => {
  const merged = withPublishedPlaces(
    groups(record("Old", "Champion", "2022-01-01")),
    [{ view: season("s", "New", "2026-01-01"), place: "1" }],
    word,
  )

  assert.deepEqual(
    merged.map((group) => group.title),
    ["New", "Old"],
  )
})

test("winning a qualifier is an achievement but no title", () => {
  const titles = ["Arena of Valor World Cup - Taiwan Qualifier", "Vòng loại ĐTDV 2026"].map((title) =>
    isTitle(groups(record(title, "Champion", "2026-01-01"))[0]!),
  )

  assert.deepEqual(titles, [false, false])
})

test("only a first place nobody shares is a title", () => {
  const [champion, shared, award] = [
    groups(record("A", "Champion", "2026-01-01"))[0]!,
    groups(record("B", "1-2", "2026-01-01"))[0]!,
    groups(record("C", "MVP", "2026-01-01"))[0]!,
  ]

  assert.deepEqual([isTitle(champion), isTitle(shared), isTitle(award)], [true, false, false])
})

test("an entry that holds only awards takes the place its competition published", () => {
  const [entry, ...rest] = withPublishedPlaces(
    groups(record("Spring 2025", "Week 3 Best Line-up", "2025-03-20")),
    [{ view: season("s", "Spring 2025", "2025-05-11"), place: "3" }],
    word,
  )

  assert.deepEqual([entry!.awards, entry!.placements, rest.length], [["Week 3 Best Line-up"], ["place 3"], 0])
})

test("the best of several places is the one shown, a shared one with both its ends", () => {
  const [both] = groups(record("A", "Champion", "2026-01-01"), record("A", "Top 4", "2026-01-01"))

  assert.equal(bestPlace(both!.ranks), "1")
  assert.equal(bestPlace(groups(record("B", "5-8", "2026-01-01"))[0]!.ranks), "5–8")
  assert.equal(bestPlace([]), null)
})

test("the tally counts titles, second and third places and awards, qualifiers aside", () => {
  const tally = honourTally(
    groups(
      record("Spring", "Champion", "2026-01-01"),
      record("Spring", "Finals MVP", "2026-01-01"),
      record("Winter", "Runner-up", "2025-01-01"),
      record("Winter Qualifier", "Champion", "2024-01-01"),
      record("World Cup", "3-4", "2023-01-01"),
    ),
  )

  assert.deepEqual(tally, { medals: [1, 1, 0], awards: 1 })
})

test("achievements stand under the year they were won, the latest first and undated ones last", () => {
  const years = achievementYears(
    groups(
      record("Spring", "Champion", "2025-05-01"),
      record("World Cup", "Runner-up", "2026-07-01"),
      record("Winter", "Runner-up", "2025-10-01"),
      record("Open 2024", "Champion", ""),
      record("City Cup", "Champion", ""),
    ),
  )

  assert.deepEqual(
    years.map(({ year, groups: held }) => [year, held.map(({ title }) => title)]),
    [
      ["2026", ["World Cup"]],
      ["2025", ["Winter", "Spring"]],
      ["2024", ["Open 2024"]],
      [null, ["City Cup"]],
    ],
  )
})

test("a record opens any competition the site publishes, not only those read with the page", () => {
  const links = competitionLinks([], [
    { id: "c", kind: "COMPETITION", name: "Spring 2024" },
    { id: "t", kind: "TEAM", name: "Winter 2024" },
  ] as ReferenceName[])

  assert.deepEqual(
    [links.find("spring 2024"), links.name("c"), links.find("Winter 2024")],
    ["c", "Spring 2024", undefined],
  )
})
