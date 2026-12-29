import assert from "node:assert/strict"
import { test } from "node:test"
import type { Fight, GameContent, YouTubeVideo } from "@aov/community-contracts"
import { readFarEnough, shortChoices } from "../src/features/esports/model/channel-shorts"
import { FIGHT_PLACES, placeName } from "@aov/ui/lib/fight-places"
import { PLACE_GROUPS } from "../src/features/esports/model/fight-places"
import {
  fightRows,
  fightScore,
  isTrade,
  readFights,
  readScoreboard,
  replaceFight,
  scoreBefore,
  tallyFight,
} from "../src/features/esports/model/fights"
import type { TimelineEvent } from "../src/features/esports/model/timeline"
import { withPlayback, writeTimeline } from "../src/features/esports/model/timeline-io"

const fight = (id: string, fromSeconds: number, toSeconds: number, more: Partial<Fight> = {}): Fight => ({
  id,
  fromSeconds,
  toSeconds,
  favoured: "BLUE",
  highlight: false,
  ...more,
})
const objective = (id: string, at: number): TimelineEvent => ({
  id,
  at,
  kind: "OBJECTIVE",
  side: "RED",
  objective: "ABYSSAL_DRAGON",
})
const game = (fights: Fight[]): GameContent => ({
  seriesId: "s",
  number: 1,
  region: "VN",
  locale: "vi-VN",
  sides: [],
  timeline: { pauses: [{ atSeconds: 30, durationSeconds: 10 }], events: [], fights },
})

test("fights are numbered by when they began and listed newest first, with lone objectives between", () => {
  const rows = fightRows(
    [fight("late", 600, 640), fight("early", 100, 130)],
    [objective("inside", 120), objective("alone", 300), objective("edge", 640)],
  )
  assert.deepEqual(
    rows.map((row) =>
      row.kind === "fight" ? `${row.number}:${row.objectives.map((event) => event.id)}` : row.event.id,
    ),
    ["2:edge", "alone", "1:inside"],
  )
})

test("a trade is a fight nobody died in, that took no objective and left both sides even", () => {
  assert.equal(isTrade({ favoured: null, blueKills: 0, redKills: 0 }, []), true)
  assert.equal(isTrade({ favoured: "BLUE", blueKills: 0, redKills: 0 }, []), false)
  assert.equal(isTrade({ favoured: null, blueKills: 0, redKills: 0 }, [{}]), false)
  assert.equal(isTrade({ favoured: null, blueKills: 1, redKills: 1 }, []), false)
  assert.equal(isTrade({ favoured: null, blueKills: null, redKills: null }, []), false, "lives nobody counted")
})

test("lives are told for the team that came out ahead first, and not at all when none were counted", () => {
  assert.equal(fightScore({ favoured: "RED", blueKills: 1, redKills: 4 }), "4–1")
  assert.equal(fightScore({ favoured: "BLUE", blueKills: 3, redKills: null }), "3–0")
  assert.equal(fightScore({ favoured: null, blueKills: null, redKills: null }), null)
})

test("the lives of a fight are what the scoreboard grew by between its two ends", () => {
  const read = (text: string) => readScoreboard(...(text.split("-") as [string, string]))
  assert.deepEqual(tallyFight(read("4-6"), read("7-6")), {
    score: { blue: 7, red: 6 },
    blueKills: 3,
    redKills: 0,
    problem: null,
  })
  assert.deepEqual(tallyFight(read("-"), read("7-6")), {
    score: { blue: 7, red: 6 },
    blueKills: null,
    redKills: null,
    problem: null,
  })
  assert.match(tallyFight(read("4-6"), read("7-5")).problem!, /nhỏ hơn lúc bắt đầu/)
  assert.match(tallyFight(read("4-6"), read("7-")).problem!, /hai đội lúc kết thúc/)
  assert.match(tallyFight(read("0-0"), read("31-0")).problem!, /tối đa 30 mạng/)
  assert.equal(read("201-3"), "bad")
  assert.deepEqual(tallyFight(read("4-6"), read("-"), { blue: 2, red: 1 }), {
    score: null,
    blueKills: 2,
    redKills: 1,
    problem: null,
  })
})

test("a fight starts from the scoreboard the fight that began before it ended with", () => {
  const fights = [
    fight("a", 100, 130, { blueScore: 2, redScore: 3 }),
    fight("b", 300, 320),
    fight("c", 500, 530, { blueScore: 9, redScore: 8 }),
  ]
  assert.deepEqual(scoreBefore(fights, 50), { score: { blue: 0, red: 0 }, after: null })
  assert.deepEqual(scoreBefore(fights, 200), { score: { blue: 2, red: 3 }, after: 1 })
  assert.equal(scoreBefore(fights, 400), null, "the fight before was not read")
  assert.deepEqual(scoreBefore(fights, 600, "c"), null, "a fight edited is not its own start")
  assert.deepEqual(scoreBefore(fights, 600), { score: { blue: 9, red: 8 }, after: 3 })
})

test("the places of the map stand in three bands, each place once", () => {
  assert.deepEqual(
    PLACE_GROUPS.flatMap((group) => group.places.map((place) => place.code)).sort(),
    FIGHT_PLACES.map((place) => place.code).sort(),
  )
})

test("a fight put in or taken out keeps the rest in order, and the moments and pauses stay", () => {
  const content = game([fight("b", 300, 320)])
  const added = replaceFight(content, null, fight("a", 100, 120))
  assert.deepEqual(
    readFights(added).map((entry) => entry.id),
    ["a", "b"],
  )
  assert.deepEqual(added.timeline?.pauses, content.timeline?.pauses)
  const edited = replaceFight(added, fight("a", 100, 120), fight("a", 400, 420))
  assert.deepEqual(
    readFights(edited).map((entry) => entry.id),
    ["b", "a"],
  )
  assert.deepEqual(
    readFights(replaceFight(edited, fight("b", 300, 320), null)).map((entry) => entry.id),
    ["a"],
  )
})

test("writing moments or the playback of a game keeps its fights", () => {
  const content = game([fight("a", 100, 120)])
  assert.deepEqual(writeTimeline(content, [objective("o", 50)]).timeline?.fights, content.timeline?.fights)
  assert.deepEqual(withPlayback(content, { pauses: [] }).timeline?.fights, content.timeline?.fights)
})

test("a place is named by the map, or by its code when the map has no such place", () => {
  assert.equal(placeName("hang-rong"), "Hang Rồng")
  assert.equal(placeName("cau-moi"), "cau-moi")
  assert.equal(placeName(null), null)
})

const video = (id: string, title: string, publishedAt: string, more: Partial<YouTubeVideo> = {}): YouTubeVideo => ({
  id,
  title,
  publishedAt,
  durationSeconds: 40,
  viewCount: null,
  broadcast: null,
  shortForm: false,
  streamed: false,
  ...more,
})

test("the Shorts of a match are those around its day, the ones naming both teams first", () => {
  const day = Date.parse("2026-08-29T10:00:00Z")
  const videos = [
    video("other", "Top 5 pha xử lý tuần 1", "2026-08-31T12:00:00Z"),
    video("match", "BME ăn trọn 4 mạng, cướp Rồng trước mũi Saigon Phantom", "2026-08-30T12:00:00Z"),
    video("long", "BME vs SGP | Ván 1", "2026-08-29T15:00:00Z", { durationSeconds: 1800 }),
    video("live", "Trực tiếp", "2026-08-29T09:00:00Z", { broadcast: "LIVE", durationSeconds: null }),
    video("feed", "Pha cứu thua", "2026-08-29T16:00:00Z", { durationSeconds: null, shortForm: true }),
    video("old", "BME SGP mùa trước", "2026-02-01T12:00:00Z"),
  ]
  const choices = shortChoices(videos, day, [
    ["BME", "BOOM Esports"],
    ["SGP", "Saigon Phantom"],
  ])
  assert.deepEqual(
    choices.map((choice) => [choice.video.id, choice.match]),
    [
      ["match", true],
      ["feed", false],
      ["other", false],
    ],
  )
})

test("a team's name is matched as whole words, whatever its marks", () => {
  const day = Date.parse("2026-08-29T10:00:00Z")
  const [choice] = shortChoices([video("v", "SAI GON PHANTOM hạ gục BOOM", "2026-08-29T12:00:00Z")], day, [
    ["SGP", "Sài Gòn Phantom"],
    ["BOOM Esports", "BOOM"],
  ])
  assert.equal(choice?.match, true)
  const [part] = shortChoices([video("w", "BOOMBOX và SGPX", "2026-08-29T12:00:00Z")], day, [["BOOM"], ["SGP"]])
  assert.equal(part?.match, false)
})

test("the channel is read back until its oldest upload is before the match", () => {
  const day = Date.parse("2026-08-29T10:00:00Z")
  assert.equal(readFarEnough([video("a", "a", "2026-08-30T00:00:00Z")], day), false)
  assert.equal(readFarEnough([video("a", "a", "2026-08-27T00:00:00Z")], day), true)
  assert.equal(readFarEnough([], day), true)
  assert.equal(readFarEnough([video("a", "a", "2026-08-30T00:00:00Z")], null), true)
})
