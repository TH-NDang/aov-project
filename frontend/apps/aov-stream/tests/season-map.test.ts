import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView } from "@aov/community-contracts"
import { championBanners, circuitRows, seasonLanes, shareOfYear, topTier } from "../src/lib/season-map.ts"
import { partName, seasonOfYear } from "../src/lib/season-name.ts"
import { competition } from "./fixtures/competition.ts"

const NOW = Date.parse("2026-11-25T00:00:00Z")

/** A finished season of a circuit, won by `winner`. */
const season = (id: string, startsOn: string, endsOn: string, winner = "a", extra: object = {}, plan: object = {}) =>
  competition([{ key: "f", a: winner, b: "z", score: [3, 1] }], {
    id,
    tournament: { name: id, status: "FINISHED", year: 2026, startsOn, endsOn, ...extra },
    plan: { circuit: "Cup", ...plan },
  })
const lanes = (views: CompetitionView[]) => seasonLanes(views, 2026)
const shown = (views: CompetitionView[]) =>
  lanes(views)[0]!.bars.map(({ view, line, parts }) => [view.id, line, parts.map((part) => part.view.id)])

test("a day is the share of the year that has passed, and a day outside it is cut at its edge", () => {
  assert.equal(shareOfYear("2026-01-01", 2026), 0)
  assert.equal(shareOfYear("2025-06-01", 2026), 0)
  assert.equal(shareOfYear("2027-02-01", 2026), 1)
  assert.equal(shareOfYear("2026-07-02", 2026).toFixed(2), "0.50")
})

test("seasons apart share a line and seasons whose labels would meet stand under each other", () => {
  assert.deepEqual(
    shown([
      season("winter", "2026-08-29", "2026-11-07"),
      season("spring", "2026-02-28", "2026-05-10"),
      season("show", "2026-03-20", "2026-03-21"),
    ]),
    [
      ["spring", 0, []],
      ["show", 1, []],
      ["winter", 0, []],
    ],
  )
})

test("the parts of a season stand with it, the earliest first", () => {
  assert.deepEqual(
    shown([
      season("main", "2026-06-18", "2026-07-19"),
      season("queens", "2026-07-01", "2026-07-19", "b", { parentTournamentId: "main" }),
      season("wildcard", "2026-05-21", "2026-05-24", "b", { parentTournamentId: "main" }),
    ]),
    [["main", 0, ["wildcard", "queens"]]],
  )
})

test("a season that starts at the end of the year has its label before it", () => {
  const [bar] = lanes([season("late", "2026-12-20", "2026-12-22")])[0]!.bars

  assert.ok(bar!.left < bar!.from)
  assert.equal(bar!.right, 1)
})

test("a lane grows by a row for the names of the parts that do not fit one", () => {
  const parts = Array.from({ length: 12 }, (_, at) =>
    season(`Vòng loại khu vực ${at}`, "2026-01-02", "2026-01-03", "b", { parentTournamentId: "main" }),
  )

  assert.equal(lanes([season("main", "2026-06-18", "2026-07-19"), ...parts])[0]!.tall, 2)
  assert.equal(lanes([season("main", "2026-06-18", "2026-07-19")])[0]!.tall, 0)
})

test("a season without days is listed aside and takes no place in the year", () => {
  const [lane] = lanes([
    competition([], { id: "soon", tournament: { year: 2026, status: "ANNOUNCED" }, plan: { circuit: "Cup" } }),
  ])

  assert.deepEqual(
    lane!.undated.map((view) => view.id),
    ["soon"],
  )
  assert.equal(lane!.bars.length, 0)
})

test("lanes come by the tier of their circuit and competitions outside any close the list", () => {
  const views = [
    season("lone", "2026-02-01", "2026-02-03", "a", {}, { circuit: "" }),
    season("small", "2026-03-01", "2026-03-03", "a", { tier: "B" }, { circuit: "Small" }),
    season("world", "2026-01-01", "2026-01-03", "a", { tier: "S" }, { circuit: "World" }),
  ]

  assert.deepEqual(
    lanes(views).map((lane) => lane.key),
    ["World", "Small", "other"],
  )
})

test("a circuit has the tier of its main event, not of the part of it that ended last", () => {
  const main = season("main", "2026-06-18", "2026-07-12", "a", { tier: "A" })
  const queens = season("queens", "2026-07-01", "2026-07-19", "b", { tier: "B", parentTournamentId: "main" })
  assert.equal(topTier([queens, main]), "A")
  assert.equal(topTier([season("untiered", "2026-06-18", "2026-07-12")]), undefined)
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
