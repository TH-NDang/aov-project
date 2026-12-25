import assert from "node:assert/strict"
import { test } from "node:test"
import {
  asksTheWiki,
  competitionSearches,
  namesCompetitionSeries,
  searchShortcut,
  wikiSearchPath,
} from "../src/lib/search-vocabulary.ts"

test("a series' short name is spelled out, and its full name cut short, the rest of the search kept", () => {
  assert.deepEqual(competitionSearches("ĐTDV 2025"), ["dtdv 2025", "dau truong danh vong 2025"])
  assert.deepEqual(competitionSearches("2024 AIC"), ["2024 aic", "2024 arena of valor international championship"])
  assert.deepEqual(competitionSearches("Arena of Valor World Cup"), ["arena of valor world cup", "awc"])
  assert.deepEqual(competitionSearches("rpl"), ["rpl", "rov pro league"])
  assert.deepEqual(competitionSearches("apl"), ["apl", "aov premier league"])
  // A short name inside a longer word is no short name.
  assert.deepEqual(competitionSearches("awcx"), ["awcx"])
  assert.equal(namesCompetitionSeries("awc"), true)
  assert.equal(namesCompetitionSeries("talon"), false)
})

test("words that ask for a page of Stream lead to it, the rest of the search going with them", () => {
  assert.deepEqual(searchShortcut("Lịch thi đấu"), { kind: "SCHEDULE", to: "/competitions?tab=schedule", rest: "" })
  assert.deepEqual(searchShortcut("lịch"), { kind: "SCHEDULE", to: "/competitions?tab=schedule", rest: "" })
  assert.deepEqual(searchShortcut("schedule"), { kind: "SCHEDULE", to: "/competitions?tab=schedule", rest: "" })
  assert.deepEqual(searchShortcut("lịch thi đấu sgp"), {
    kind: "SCHEDULE",
    to: "/competitions?tab=schedule&q=sgp",
    rest: "sgp",
  })
  assert.deepEqual(searchShortcut("chung kết"), { kind: "SCHEDULE", to: "/competitions?tab=schedule", rest: "" })
  assert.deepEqual(searchShortcut("kết quả"), {
    kind: "RESULTS",
    to: "/competitions?tab=schedule&scope=results",
    rest: "",
  })
  assert.deepEqual(searchShortcut("talon results"), {
    kind: "RESULTS",
    to: "/competitions?tab=schedule&scope=results&q=talon",
    rest: "talon",
  })
  assert.deepEqual(searchShortcut("trực tiếp"), {
    kind: "LIVE",
    to: "/competitions?tab=schedule&scope=upcoming",
    rest: "",
  })
  assert.deepEqual(searchShortcut("live"), { kind: "LIVE", to: "/competitions?tab=schedule&scope=upcoming", rest: "" })
  assert.deepEqual(searchShortcut("highlight"), { kind: "VIDEOS", to: "/?tab=video", rest: "" })
  assert.deepEqual(searchShortcut("Video"), { kind: "VIDEOS", to: "/?tab=video", rest: "" })
  assert.equal(searchShortcut("saigon phantom"), null)
  // A word that only starts like one is not one.
  assert.equal(searchShortcut("lichess"), null)
  assert.equal(searchShortcut("liveliness"), null)
})

test("words about the game are offered on the Wiki, with the search as typed", () => {
  assert.equal(asksTheWiki("items new beta update"), true)
  assert.equal(asksTheWiki("cập nhật"), true)
  assert.equal(asksTheWiki("trang bị"), true)
  assert.equal(asksTheWiki("build raz"), true)
  assert.equal(asksTheWiki("bảng ngọc"), true)
  assert.equal(asksTheWiki("talon"), false)
  assert.equal(asksTheWiki("builder"), false)
  assert.equal(wikiSearchPath(" cập nhật "), "/hero?q=c%E1%BA%ADp%20nh%E1%BA%ADt")
})
