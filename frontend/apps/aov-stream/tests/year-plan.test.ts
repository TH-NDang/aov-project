import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView } from "@aov/community-contracts"
import { aheadCompetitions } from "../src/lib/directory-model.ts"
import { OTHER_GAME_EVENTS } from "../src/lib/other-games.ts"
import { openingYear, yearEventDays, yearMonths, yearPlans, type YearPlan } from "../src/lib/year-plan.ts"
import { competition } from "./fixtures/competition.ts"

const NOW = Date.parse("2026-12-28T05:00:00Z")

const event = (id: string, tournament: object): CompetitionView =>
  competition([], { id, tournament: { status: "ANNOUNCED", year: 2027, tier: "A", ...tournament } })
const months = (id: string, expectedFrom: string, expectedUntil?: string, extra: object = {}) =>
  event(id, { expectedFrom, expectedUntil, ...extra })
/** Each line by its region and its lanes of ids. */
const drawn = ({ lines }: YearPlan) =>
  lines.map(({ region, lanes }) => [region, ...lanes.map((lane) => lane.map(({ view }) => view.id).join(" "))])

test("a year's events stand by region, the international ones first, in the order they are played", () => {
  const [plan] = yearPlans(
    [
      months("winter", "2027-08", "2027-11"),
      months("spring", "2027-02", "2027-04"),
      months("rpl", "2027-02", "2027-04", { region: "TH" }),
      months("kwc", "2027-07", undefined, { region: "GLOBAL", tier: "S" }),
      months("sea", "2027-09", undefined, { region: "SEA" }),
    ],
    NOW,
  )

  assert.equal(plan!.year, 2027)
  assert.deepEqual(drawn(plan!), [
    [null, "kwc sea"],
    ["VN", "spring winter"],
    ["TH", "rpl"],
  ])
})

test("an international event held in a country stands on no line of that country", () => {
  const circuit = (region?: string) => ({ id: "c", code: "c", name: "Circuit", published: true, region })
  const [host, league] = [
    months("aic", "2027-05", "2027-06", { tier: "S", region: "VN" }),
    months("gcs", "2027-05", "2027-06", { tier: "S", region: "VN" }),
  ]
  host!.content.circuit = circuit() as never
  league!.content.circuit = circuit("TW") as never

  assert.deepEqual(drawn(yearPlans([host!, league!], NOW)[0]!), [
    [null, "aic"],
    ["TW", "gcs"],
  ])
})

test("the days of an event leave out the year its calendar names", () => {
  const [plan] = yearPlans(
    [
      event("dated", { startsOn: "2027-02-28", endsOn: "2027-05-10" }),
      months("due", "2027-08", "2027-11"),
      months("month", "2027-07"),
    ],
    NOW,
  )
  const written = (locale: string) =>
    plan!.lines[0]!.lanes.flat()
      .map((entry) => `${entry.view.id} ${yearEventDays(entry, locale)}`)
      .sort()

  assert.deepEqual(written("vi-VN"), ["dated 28/2 – 10/5", "due Tháng 8 – 11", "month Tháng 7"])
  assert.deepEqual(written("en"), ["dated Feb 28 – May 10", "due Aug – Nov", "month Jul"])
})

test("events at the same time take a lane each, the higher tier above", () => {
  const [plan] = yearPlans(
    [
      months("women", "2027-03", "2027-04", { tier: "C" }),
      months("spring", "2027-02", "2027-04"),
      months("women-late", "2027-09", "2027-11", { tier: "C" }),
    ],
    NOW,
  )

  assert.deepEqual(drawn(plan!), [["VN", "spring women-late", "women"]])
})

test("a short event keeps the room of its name, back from the end of the year when it is late", () => {
  const [plan] = yearPlans(
    [months("league", "2027-09", "2027-12"), months("cup", "2027-12", undefined, { tier: "B" })],
    NOW,
  )
  const [league, cup] = plan!.lines[0]!.lanes.map((lane) => lane[0]!)

  assert.deepEqual([league!.from, league!.until], [8, 12])
  assert.deepEqual([cup!.from, cup!.until], [11, 12])
  assert.ok(cup!.room.from < 11 && cup!.room.until === 12)
})

test("an exact event stands on its days and an expected one fills its months", () => {
  const [plan] = yearPlans(
    [event("dated", { startsOn: "2027-04-16", endsOn: "2027-04-30" }), months("due", "2027-07")],
    NOW,
  )
  const [dated, due] = plan!.lines[0]!.lanes[0]!

  assert.deepEqual([dated!.from, dated!.until, dated!.exact], [3.5, 4, true])
  assert.deepEqual([due!.from, due!.until, due!.exact], [6, 7, false])
  assert.equal(plan!.expected, true)
})

test("a part goes with its main event and an event called off is left out", () => {
  const [plan] = yearPlans(
    [
      months("aic", "2027-05", "2027-06", { region: "GLOBAL" }),
      months("women", "2027-05", undefined, { region: "GLOBAL", parentTournamentId: "aic" }),
      months("gone", "2027-07", undefined, { status: "CANCELLED" }),
    ],
    NOW,
  )

  assert.deepEqual(drawn(plan!), [[null, "aic"]])
  assert.deepEqual(
    plan!.lines[0]!.lanes[0]![0]!.parts.map(({ id }) => id),
    ["women"],
  )
})

test("an event says whom it is for, then a part of it that is for others", () => {
  const [plan] = yearPlans(
    [
      months("aic", "2027-05", "2027-06", { region: "GLOBAL", division: "OPEN" }),
      months("aic-women", "2027-05", "2027-06", { parentTournamentId: "aic", division: "WOMEN" }),
      months("league", "2027-02", "2027-04", { region: "TH", division: "MEN" }),
      months("league-qualifier", "2027-01", undefined, { parentTournamentId: "league", division: "MEN" }),
      months("unsaid", "2027-07", undefined, { region: "TW" }),
      months("unsaid-women", "2027-07", undefined, { parentTournamentId: "unsaid", division: "WOMEN" }),
    ],
    NOW,
  )

  assert.deepEqual(
    plan!.lines.map(({ lanes }) => lanes[0]![0]!.divisions),
    [["OPEN", "WOMEN"], ["MEN"], []],
    "a women's part alone does not tell whom the event is for",
  )
  assert.ok(plan!.lines[0]!.lanes[0]![0]!.room.until > 6, "the line under a short name takes its room too")
})

test("a tournament of another game joins the calendar of a year that has events of the site, and opens none", () => {
  const [plan] = yearPlans(
    [months("aic", "2027-05", "2027-06", { region: "GLOBAL", tier: "S" })],
    NOW,
    OTHER_GAME_EVENTS,
  )

  assert.deepEqual(
    yearMonths(plan!).map(({ month, events: [event] }) => [
      month,
      event!.view.id,
      event!.game?.short,
      event!.divisions,
    ]),
    [
      [1, "kws-4", "HoK", ["WOMEN"]],
      [5, "aic", undefined, []],
      [7, "kwc-2027", "HoK", []],
      [12, "kic-2027", "HoK", []],
    ],
  )
  assert.deepEqual(yearPlans([], NOW, OTHER_GAME_EVENTS), [])
  assert.deepEqual(
    yearPlans(
      [event("now", { status: "ONGOING", year: 2026, startsOn: "2026-12-01", endsOn: "2026-12-30" })],
      NOW,
      OTHER_GAME_EVENTS,
    ).map(({ year }) => year),
    [2026],
  )
})

test("there is a calendar only for the years with something on or ahead", () => {
  const over = event("over", { status: "FINISHED", year: 2026, startsOn: "2026-02-01", endsOn: "2026-03-01" })
  const on = event("on", { status: "ONGOING", year: 2026, startsOn: "2026-12-01", endsOn: "2026-12-30" })

  assert.deepEqual(yearPlans([over], NOW), [])
  assert.equal(openingYear([]), null)

  const plans = yearPlans([over, on, months("next", "2027-02")], NOW)
  assert.deepEqual(
    plans.map(({ year, today }) => [year, today != null]),
    [
      [2026, true],
      [2027, false],
    ],
  )
  assert.equal(openingYear(plans), 2027, "nothing is left to begin this year")
})

test("a phone reads the year by the month each event begins in", () => {
  const [plan] = yearPlans(
    [
      months("autumn", "2027-09"),
      event("won", { status: "FINISHED", startsOn: "2027-02-03", endsOn: "2027-02-20" }),
      months("late", "2027-12"),
      months("sea", "2027-09", undefined, { region: "SEA" }),
      months("unheard", "2027-01"),
    ],
    Date.parse("2027-03-01T05:00:00Z"),
  )

  assert.deepEqual(
    yearMonths(plan!).map(({ month, over, events }) => [month, over, events.map(({ view }) => view.id).join(" ")]),
    [
      [1, true, "unheard"],
      [2, true, "won"],
      [9, false, "sea autumn"],
      [12, false, "late"],
    ],
  )
})

test("an event whose expected months are over is no longer coming", () => {
  const views = [months("late", "2027-05"), months("soon", "2027-03"), months("missed", "2027-01")]

  assert.deepEqual(
    aheadCompetitions(views, Date.parse("2027-02-10T05:00:00Z")).map(({ id }) => id),
    ["soon", "late"],
  )
})
