import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView } from "@aov/community-contracts"
import {
  distinctSuggestions,
  leadingCompetitions,
  markMatch,
  matchingCompetitions,
  matchRank,
  NO_MATCH,
  rankGroups,
  searchKey,
  withSearch,
} from "../src/lib/search-model.ts"
import { competition, on } from "./fixtures/competition.ts"

const event = (id: string, tournament: object, plan: object = {}): CompetitionView =>
  competition([], { id, tournament: { name: id, ...tournament }, plan })
const ids = (views: CompetitionView[]) => views.map((view) => view.id)

test("a name that is the search ranks above one that starts with it, then a word, then every word anywhere", () => {
  assert.equal(matchRank(["ONE"], "one"), 0)
  assert.equal(matchRank(["ONE Team"], "one"), 1)
  assert.equal(matchRank(["One Star Esports"], "star"), 2)
  assert.equal(matchRank(["Saigon Phantom"], "phantom saigon"), 3)
  assert.equal(matchRank(["JangOne"], "one"), 4)
  assert.equal(matchRank(["Saigon Phantom"], "sai gon phantom"), 4)
  assert.equal(matchRank(["Buriram United"], "one"), NO_MATCH)
  assert.equal(matchRank(["Đấu Trường Danh Vọng"], "dau truong"), 1)
  assert.equal(matchRank([null, "BMG"], "bmg"), 0)
  assert.equal(matchRank(["ONE"], "  "), NO_MATCH)
})

test("accents, case and punctuation never count, on either side", () => {
  assert.equal(matchRank(["GAU"], "Gấu"), 0)
  assert.equal(matchRank(["Lai Bâng"], "lai bang"), 0)
  assert.equal(matchRank(["Lai Bâng"], "LAI BÂNG"), 0)
  assert.equal(matchRank(["Lai Bâng"], "laibang"), 4)
  assert.equal(matchRank(["V-Gaming"], "v gaming"), 0)
  assert.equal(searchKey("  Saigon-Phantom (SGP) "), "saigon phantom sgp")
})

test("a search of one or two letters matches only a whole name or the start of one", () => {
  assert.equal(matchRank(["Mai Vàng"], "và"), NO_MATCH)
  assert.equal(matchRank(["Arena of Valor World Cup"], "va"), NO_MATCH)
  assert.equal(matchRank(["FL", "Team Flash"], "fl"), 0)
  assert.equal(matchRank(["Valor Cup"], "va"), 1)
})

test("a tournament of another game is found by the name of that game", () => {
  const views = [event("KWC 2027", { game: "HONOR_OF_KINGS" }), event("AIC 2027", {})]

  assert.deepEqual(ids(matchingCompetitions(views, "honor of kings")), ["KWC 2027"])
  assert.deepEqual(ids(matchingCompetitions(views, "hok")), ["KWC 2027"])
})

test("competitions come closest name first, then those not over, then the newest", () => {
  const now = Date.parse(on(26))
  const views = [
    event("Premier League 2025", { year: 2025, status: "FINISHED" }),
    event("Pro League 2026", { year: 2026, status: "FINISHED" }),
    event("Premier League 2026", { year: 2026, status: "ONGOING" }),
    event("League", { year: 2024, status: "FINISHED" }),
    event("Showdown", { year: 2026, status: "ONGOING" }),
  ]

  assert.deepEqual(ids(matchingCompetitions(views, "league", now)), [
    "League",
    "Premier League 2026",
    "Pro League 2026",
    "Premier League 2025",
  ])
})

test("a series is found by its short name or its full name, and the newest season comes first", () => {
  const now = Date.parse(on(26))
  const views = [
    event("Road to AWC 2021", { year: 2021, status: "FINISHED" }),
    event("Arena of Valor World Cup 2024", { year: 2024, status: "FINISHED" }),
    event("Đấu Trường Danh Vọng Mùa Đông 2025", { year: 2025, status: "FINISHED" }),
    event("AIC 2024", { year: 2024, status: "FINISHED" }),
    event("Arena of Valor International Championship 2023", { year: 2023, status: "FINISHED" }),
  ]

  assert.deepEqual(ids(matchingCompetitions(views, "awc", now)), ["Arena of Valor World Cup 2024", "Road to AWC 2021"])
  assert.deepEqual(ids(matchingCompetitions(views, "ĐTDV", now)), ["Đấu Trường Danh Vọng Mùa Đông 2025"])
  assert.deepEqual(ids(matchingCompetitions(views, "dtdv 2025", now)), ["Đấu Trường Danh Vọng Mùa Đông 2025"])
  assert.deepEqual(ids(matchingCompetitions(views, "2024 aic", now)), ["AIC 2024"])
  assert.deepEqual(ids(matchingCompetitions(views, "aic", now)), [
    "AIC 2024",
    "Arena of Valor International Championship 2023",
  ])
  assert.deepEqual(ids(matchingCompetitions(views, "và", now)), [])
})

test("a circuit's own short name finds its seasons", () => {
  const view = competition([], {
    id: "RoV Pro League 2025 Summer",
    tournament: { name: "RoV Pro League 2025 Summer", year: 2025 },
  })
  view.content.circuit = { id: "c", code: "rpl", name: "RoV Pro League", shortName: "RPL", published: true }

  assert.deepEqual(ids(matchingCompetitions([view], "rpl 2025")), ["RoV Pro League 2025 Summer"])
})

test("before a search, what is on and what comes next are offered, then what ended last", () => {
  const now = Date.parse(on(26))
  const views = [
    event("old", { status: "FINISHED", startsOn: "2026-01-01", endsOn: "2026-01-20" }),
    event("recent", { status: "FINISHED", startsOn: "2026-10-01", endsOn: "2026-11-01" }),
    event("next", { status: "UPCOMING", startsOn: "2026-12-01" }),
    event("on", { status: "ONGOING", startsOn: "2026-11-10", endsOn: "2026-12-10" }),
  ]

  assert.deepEqual(ids(leadingCompetitions(views, 3, now)), ["on", "next", "recent"])
  assert.deepEqual(ids(leadingCompetitions(views, 1, now)), ["on"])
})

test("the matching part of a name is cut out as written, whatever its accents", () => {
  assert.deepEqual(markMatch("Đấu Trường Danh Vọng", "truong"), [
    { text: "Đấu ", hit: false },
    { text: "Trường", hit: true },
    { text: " Danh Vọng", hit: false },
  ])
  assert.deepEqual(markMatch("JangOne", "one"), [
    { text: "Jang", hit: false },
    { text: "One", hit: true },
  ])
  assert.deepEqual(markMatch("Buriram", "one"), [{ text: "Buriram", hit: false }])
})

test("each word of a search is marked where the name holds the words apart or in another order", () => {
  assert.deepEqual(markMatch("Saigon Phantom", "phantom saigon"), [
    { text: "Saigon", hit: true },
    { text: " ", hit: false },
    { text: "Phantom", hit: true },
  ])
  assert.deepEqual(markMatch("Lai Bâng", "lai bang"), [{ text: "Lai Bâng", hit: true }])
  assert.deepEqual(markMatch("Mai Vàng", "và"), [{ text: "Mai Vàng", hit: false }])
})

test("a search joins the recent ones once, newest first, and the list keeps its size", () => {
  assert.deepEqual(withSearch(["one", "bmg"], "  Buriram  "), ["Buriram", "one", "bmg"])
  assert.deepEqual(withSearch(["one", "bmg"], "BMG"), ["BMG", "one"])
  assert.deepEqual(withSearch(["a", "b", "c"], "d", 3), ["d", "a", "b"])
  assert.deepEqual(withSearch(["a"], " "), ["a"])
})

test("the group holding the closest name comes first; equal groups keep their order and empty ones go", () => {
  const groups = [
    { key: "TEAM", ranks: [2, 2] as const },
    { key: "COMPETITION", ranks: [1] as const },
    { key: "PLAYER", ranks: [] as const },
    { key: "PAGE", ranks: [1, 0] as const },
    { key: "PERSON", ranks: [2] as const },
  ].map((group) => ({ ...group, ranks: [...group.ranks] }))

  assert.deepEqual(
    rankGroups(groups).map((group) => group.key),
    ["PAGE", "COMPETITION", "TEAM", "PERSON"],
  )
  assert.deepEqual(
    rankGroups(groups, "TEAM").map((group) => group.key),
    ["TEAM", "PAGE", "COMPETITION", "PERSON"],
  )
})

test("a suggestion shows once, and two of one name are marked to be told apart", () => {
  const talon = (id: string, name: string): { kind: string; id: string; name: string; twin?: boolean } => ({
    kind: "TEAM",
    id,
    name,
  })
  const shown = distinctSuggestions([
    talon("a", "Talon Esports"),
    talon("a", "Talon Esports"),
    talon("b", "TALON ESPORTS"),
    talon("c", "Talon Academy"),
  ])

  assert.deepEqual(
    shown.map((item) => [item.id, !!item.twin]),
    [
      ["a", true],
      ["b", true],
      ["c", false],
    ],
  )
})
