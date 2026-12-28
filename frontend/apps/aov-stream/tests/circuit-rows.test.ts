import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView } from "@aov/community-contracts"
import { championBanners, circuitHistory, circuitRows } from "../src/lib/circuit-rows.ts"
import { partName, seasonAndYear, seasonInYear, seasonOfYear } from "../src/lib/season-name.ts"
import { competition } from "./fixtures/competition.ts"

const NOW = Date.parse("2026-11-25T00:00:00Z")

/** A finished season of a circuit, won by `winner`. */
const season = (id: string, startsOn: string, endsOn: string, winner = "a", extra: object = {}, plan: object = {}) =>
  competition([{ key: "f", a: winner, b: "z", score: [3, 1] }], {
    id,
    tournament: { name: id, status: "FINISHED", year: 2026, startsOn, endsOn, ...extra },
    plan: { circuit: "Cup", ...plan },
  })
test("a banner hangs for the latest champion of a circuit, with the titles it has won there", () => {
  const banners = championBanners(
    [
      season("winter", "2026-08-29", "2026-11-07", "a"),
      season("spring", "2026-02-28", "2026-05-10", "b"),
      season("last", "2025-08-29", "2025-11-07", "a"),
    ],
    { now: NOW },
  )

  assert.deepEqual(
    banners.map(({ view, titles }) => [view.id, titles]),
    [["winter", 2]],
  )
})

test("a circuit not played for long hangs no banner", () => {
  assert.deepEqual(championBanners([season("old", "2023-08-29", "2023-11-07")], { now: NOW }), [])
})

test("a banner names the season of its circuit that comes next", () => {
  const next = competition([], {
    id: "next",
    tournament: { name: "next", status: "UPCOMING", startsOn: "2026-12-03" },
    plan: { circuit: "Cup" },
  })
  const [banner] = championBanners([season("winter", "2026-08-29", "2026-11-07"), next], { now: NOW })

  assert.equal(banner!.next!.id, "next")
})

test("the last champion keeps the banner of a circuit while its next season is on", () => {
  const on = competition([], {
    id: "on",
    tournament: { name: "on", status: "ONGOING", startsOn: "2026-11-20", endsOn: "2026-12-27" },
    plan: { circuit: "Cup" },
  })
  const [banner] = championBanners([season("last", "2025-11-20", "2025-12-21"), on], { now: NOW })

  assert.deepEqual([banner!.view.id, banner!.won, banner!.titles, banner!.next!.id], ["last", true, 1, "on"])
})

test("a wildcard on now leaves the banner with the last champion", () => {
  const wildcard = competition([], {
    id: "wildcard",
    tournament: { name: "wildcard", status: "ONGOING", startsOn: "2026-11-20", parentTournamentId: "main" },
    plan: { circuit: "Cup" },
  })
  const main = competition([], {
    id: "main",
    tournament: { name: "main", status: "UPCOMING", startsOn: "2026-12-03" },
    plan: { circuit: "Cup" },
  })
  const [banner] = championBanners([season("last", "2025-11-20", "2025-12-21"), main, wildcard], { now: NOW })

  assert.deepEqual([banner!.view.id, banner!.won], ["last", true])
})

test("a circuit with no champion yet hangs a banner for the season it plays", () => {
  const first = competition([], {
    id: "first",
    tournament: { name: "first", status: "ONGOING", startsOn: "2026-12-03" },
    plan: { circuit: "New" },
  })
  const [banner] = championBanners([first], { now: NOW })

  assert.deepEqual([banner!.view.id, banner!.won, banner!.titles], ["first", false, 0])
})

test("a circuit's line has each year's champions, the newest first, and an empty place for the season on now", () => {
  const on = competition([], {
    id: "on",
    tournament: { name: "on", status: "ONGOING", year: 2026, startsOn: "2026-11-20", endsOn: "2026-12-27" },
    plan: { circuit: "Cup" },
  })
  const wildcard = competition([], {
    id: "wildcard",
    tournament: { name: "wildcard", status: "FINISHED", year: 2026, startsOn: "2026-11-10", parentTournamentId: "on" },
    plan: { circuit: "Cup" },
  })
  const { years, rows } = circuitRows(
    [
      on,
      wildcard,
      season("winter", "2025-08-29", "2025-11-07", "a", { year: 2025 }),
      season("spring", "2025-02-28", "2025-05-10", "b", { year: 2025 }),
      season("old", "2023-08-29", "2023-11-07", "a", { year: 2023 }),
    ],
    { now: NOW },
  )

  assert.deepEqual(years, [2026, 2025, 2024])
  assert.equal(rows.length, 1)
  assert.equal(rows[0]!.holder, "winter")
  assert.deepEqual(
    rows[0]!.years.map((list) => list.map(({ view, winner }) => [view.id, winner?.id ?? null])),
    [
      [["on", null]],
      [
        ["winter", "a"],
        ["spring", "b"],
      ],
      [],
    ],
  )
})

test("a season still to come has its place while only its wildcard is on, and no circuits leave no lines", () => {
  const wildcard = competition([], {
    id: "wildcard",
    tournament: { name: "wildcard", status: "ONGOING", year: 2026, startsOn: "2026-11-20", parentTournamentId: "main" },
    plan: { circuit: "Cup" },
  })
  const main = competition([], {
    id: "main",
    tournament: { name: "main", status: "UPCOMING", year: 2026, startsOn: "2026-12-03" },
    plan: { circuit: "Cup" },
  })
  const { rows } = circuitRows([main, wildcard], { now: NOW })

  assert.deepEqual([rows[0]!.holder, rows[0]!.years[0]!.map(({ view }) => view.id)], [null, ["main"]])
  assert.deepEqual(circuitRows([], { now: NOW }).rows, [])
})

test("a circuit that begins next year takes no line from those already played", () => {
  const first = competition([], {
    id: "first",
    tournament: { name: "first", status: "ANNOUNCED", tier: "S", year: 2027, expectedFrom: "2027-09" },
    plan: { circuit: "New" },
  })
  const { rows } = circuitRows([first, season("winter", "2026-08-29", "2026-11-07", "a", { tier: "A" })], {
    now: NOW,
    most: 1,
  })

  assert.deepEqual(
    rows.map(({ key }) => key),
    ["Cup"],
  )
})

test("a season of next year opens no column of its own yet", () => {
  const spring = competition([], {
    id: "spring",
    tournament: { name: "spring", status: "UPCOMING", year: 2027, startsOn: "2027-02-27" },
    plan: { circuit: "Cup" },
  })
  const { years, rows } = circuitRows([season("winter", "2026-08-29", "2026-11-07"), spring], { now: NOW })

  assert.deepEqual(years, [2026, 2025, 2024])
  assert.deepEqual(
    rows[0]!.years.map((list) => list.length),
    [1, 0, 0],
  )
  assert.deepEqual(circuitRows([spring], { now: NOW }).rows, [])
})

/** Seasons of a circuit, one a year, each won by the team given for it. */
const yearly = (circuit: string, winners: Record<number, string>, extra: object = {}) =>
  Object.entries(winners).map(([year, winner]) =>
    season(
      `${circuit} ${year}`,
      `${year}-08-29`,
      `${year}-10-07`,
      winner,
      { year: Number(year), tier: "A", region: "VN", ...extra },
      { circuit },
    ),
  )
const kinds = (views: CompetitionView[], now = NOW) =>
  circuitHistory(views, { now }).groups.map(({ kind, rows }) => [kind, rows.map(({ key }) => key)])

test("the table of every year reaches from this year to the first one played", () => {
  const { years, groups } = circuitHistory(yearly("Cup", { 2026: "a", 2025: "b", 2021: "a" }), { now: NOW })

  assert.deepEqual(years, [2026, 2025, 2024, 2023, 2022, 2021])
  assert.deepEqual(
    groups[0]!.rows[0]!.years.map((list) => list.map(({ winner }) => winner!.id)),
    [["a"], ["b"], [], [], [], ["a"]],
  )
  assert.deepEqual(circuitHistory([], { now: NOW }), { years: [], groups: [], titles: [] })
})

test("circuits find their group by where and how often they are played, the longest played first", () => {
  assert.deepEqual(
    kinds([
      ...yearly("Short", { 2026: "a", 2025: "a" }),
      ...yearly("Long", { 2026: "a", 2025: "a", 2024: "a" }),
      ...yearly("Series B", { 2026: "a", 2025: "a" }, { tier: "B" }),
      ...yearly("Once", { 2026: "a" }),
      ...yearly("World", { 2026: "a" }),
      ...yearly("World", { 2025: "a" }, { region: "TH" }),
    ]),
    [
      ["international", ["World"]],
      ["regional", ["Long", "Short"]],
      ["other", ["Series B", "Once"]],
    ],
  )
})

test("a circuit without a season in three years joins the earlier ones, until it is played again", () => {
  const cup = yearly("Cup", { 2026: "a", 2025: "a" })
  const old = yearly("Old", { 2023: "b", 2022: "b" })

  assert.deepEqual(kinds([...cup, ...old]), [
    ["regional", ["Cup"]],
    ["past", ["Old"]],
  ])
  assert.deepEqual(kinds([...cup, ...old, ...yearly("Old", { 2026: "a" })]), [["regional", ["Old", "Cup"]]])
})

test("the next year opens its column when it comes, not before", () => {
  const cup = [
    ...yearly("Cup", { 2026: "a" }),
    competition([], {
      id: "spring",
      tournament: { name: "spring", status: "UPCOMING", year: 2027, startsOn: "2027-02-27", tier: "A" },
      plan: { circuit: "Cup" },
    }),
  ]

  assert.deepEqual(circuitHistory(cup, { now: NOW }).years, [2026])
  assert.deepEqual(circuitHistory(cup, { now: Date.parse("2027-01-02T00:00:00Z") }).years, [2027, 2026])
})

test("an event of no circuit has a line of its own only once it has begun", () => {
  const cup = (id: string, tournament: object) =>
    competition([], { id, tournament: { name: id, year: 2026, ...tournament }, plan: { circuit: "" } })

  assert.deepEqual(
    kinds([
      cup("on", { status: "ONGOING", startsOn: "2026-11-20", endsOn: "2026-11-29" }),
      cup("ahead", { status: "ANNOUNCED", expectedFrom: "2026-12" }),
    ]),
    [["other", ["on"]]],
  )
})

test("qualifiers stay on the page of their event, and a season whose champion is not known keeps its place", () => {
  const { groups, titles } = circuitHistory(
    [
      ...yearly("Cup", { 2026: "a" }),
      season("way in", "2026-05-01", "2026-05-02", "b", { competitionType: "QUALIFIER" }),
      competition([], {
        id: "unknown",
        tournament: { name: "unknown", status: "FINISHED", year: 2026, startsOn: "2026-01-08", endsOn: "2026-01-08" },
        plan: { circuit: "Cup" },
      }),
    ],
    { now: NOW },
  )

  assert.deepEqual(
    groups[0]!.rows[0]!.years[0]!.map(({ view, winner }) => [view.id, winner?.id ?? null]),
    [
      ["Cup 2026", "a"],
      ["unknown", null],
    ],
  )
  assert.deepEqual(titles, [])
})

test("a season called off keeps its year in the table of every year, without a champion, and leaves the board", () => {
  const seasons = [...yearly("Cup", { 2025: "a" }), ...yearly("Cup", { 2026: "b" }, { status: "CANCELLED" })]

  assert.deepEqual(
    circuitHistory(seasons, { now: NOW }).groups[0]!.rows[0]!.years.map(([one]) => [one!.status, one!.winner?.id]),
    [
      ["CANCELLED", undefined],
      ["FINISHED", "a"],
    ],
  )
  assert.deepEqual(
    circuitRows(seasons, { now: NOW })
      .rows[0]!.years.flat()
      .map(({ view }) => view.id),
    ["Cup 2025"],
  )
})

test("titles count by team over every circuit, those with two or more, the most first", () => {
  const { titles } = circuitHistory(
    [...yearly("Cup", { 2026: "a", 2025: "b", 2024: "a", 2023: "b" }), ...yearly("Other", { 2026: "c", 2025: "a" })],
    { now: NOW },
  )

  assert.deepEqual(
    titles.map(({ key, count }) => [key, count]),
    [
      ["a", 3],
      ["b", 2],
    ],
  )
})

test("on a page of one year a season loses the year and the marks around it", () => {
  assert.equal(seasonOfYear("Mùa Xuân 2026", 2026), "Mùa Xuân")
  assert.equal(seasonOfYear("2026 - Wildcard", 2026), "Wildcard")
  assert.equal(seasonOfYear("2026", 2026), "")
  assert.equal(seasonOfYear("Season 2", 2026), "Season 2")
})

test("a part is named without the season it belongs to", () => {
  assert.equal(partName("APL 2026 - Wildcard", "APL 2026", "APL", 2026), "Wildcard")
  assert.equal(partName("APL Queens 2026", "APL 2026", "APL", 2026), "Queens")
})

test("in a table a season is what its name adds to the circuit and the year", () => {
  assert.equal(seasonInYear("Đấu Trường Danh Vọng Mùa Xuân 2022", "Đấu Trường Danh Vọng", 2022), "Xuân")
  assert.equal(seasonInYear("BOOYAH! Arena of Glory Series B Winter 2022", "Arena of Glory Series B", 2022), "Winter")
  assert.equal(seasonInYear("RoV Pro League Mùa 4", "RoV Pro League", 2019), "Mùa 4")
  assert.equal(seasonInYear("AIC 2026", "AIC", 2026), "")
  assert.equal(seasonInYear("Showdown 2026", "", 2026), "Showdown")
  assert.equal(seasonAndYear("Arena of Glory Winter 2026", "Arena of Glory", 2026), "Winter 2026")
  assert.equal(seasonAndYear("AIC 2026", "AIC", 2026), "2026")
})
