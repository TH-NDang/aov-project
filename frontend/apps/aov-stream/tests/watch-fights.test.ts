import assert from "node:assert/strict"
import { test } from "node:test"
import type { Fight, TimelineEvent } from "@aov/community-contracts"
import { marksOf, pressAt, staffOf } from "../src/lib/watch-bar.ts"
import { countsAt } from "../src/lib/watch-place.ts"
import { rowsOf, toldAt } from "../src/lib/watch-rows.ts"
import { storyOf } from "../src/lib/watch-story.ts"
import { fightOutcome, fightWords, rowWords } from "../src/lib/watch-words.ts"
import { SGP_BME, en, matchOf, vi, watchGames } from "./fixtures/watch.ts"

// Game 1 of SGP–BME: team b plays blue, so A is red; 0:00 is second 1546 of the video.
const ZERO = 1546
const fight = (id: string, from: number, to: number, known: Partial<Fight>): Fight => ({
  id,
  fromSeconds: from,
  toSeconds: to,
  highlight: false,
  ...known,
})
const FIGHTS: Fight[] = [
  fight("f2", 300, 320, { favoured: "RED", place: "hang-rong", redKills: 3, blueKills: 1, redScore: 4, blueScore: 2 }),
  fight("f1", 100, 112, { favoured: null, place: "song", redKills: 1, blueKills: 1, redScore: 1, blueScore: 1 }),
  fight("f3", 500, 510, { favoured: null, place: "duong-giua", redKills: 0, blueKills: 0, highlight: true }),
]
const EVENTS: Omit<TimelineEvent, "id">[] = [
  { kind: "OBJECTIVE", objective: "ABYSSAL_DRAGON", atSeconds: 318, side: "RED" },
  { kind: "OBJECTIVE", objective: "TURRET", atSeconds: 320, side: "BLUE" },
  { kind: "NOTE", atSeconds: 310, title: "Murad vòng ra sau" },
  { kind: "OBJECTIVE", objective: "TURRET", atSeconds: 400, side: "RED" },
  // A kill written down one by one, as games were recorded before fights: never told.
  { kind: "KILL", atSeconds: 305, killer: { side: "RED", lane: "MID" } },
]

function chapter() {
  const [game] = watchGames([SGP_BME[0]!], 7)
  game!.content.timeline = {
    pauses: [],
    events: EVENTS.map((event, index) => ({ ...event, id: `e${index}` })),
    fights: FIGHTS,
  }
  const story = storyOf([game!])
  return { story, chapter: story.chapters[0]! }
}

test("the fights of a game are read in the order they began, by team, with what each took", () => {
  const { chapter: one } = chapter()
  assert.deepEqual(
    one.fights.map(({ number, from, team, lives, board, place, taken, second, until }) => ({
      number,
      from,
      team,
      lives,
      board,
      place,
      taken,
      second,
      until,
    })),
    [
      {
        number: 1,
        from: 100,
        team: null,
        lives: { A: 1, B: 1 },
        board: { A: 1, B: 1 },
        place: "song",
        taken: [],
        second: ZERO + 100,
        until: ZERO + 112,
      },
      {
        number: 2,
        from: 300,
        team: "A",
        lives: { A: 3, B: 1 },
        board: { A: 4, B: 2 },
        place: "hang-rong",
        taken: [
          { kind: "ABYSSAL_DRAGON", count: 1, team: "A", at: 318 },
          { kind: "TURRET", count: 1, team: "B", at: 320 },
        ],
        second: ZERO + 300,
        until: ZERO + 320,
      },
      {
        number: 3,
        from: 500,
        team: null,
        lives: { A: 0, B: 0 },
        board: null,
        place: "duong-giua",
        taken: [],
        second: ZERO + 500,
        until: ZERO + 510,
      },
    ],
  )
  assert.deepEqual(
    one.fights.map(({ trade, highlight }) => [trade, highlight]),
    [
      [false, false],
      [false, false],
      [true, true],
    ],
  )
})

test("the kills of a game recorded by fights are the board of the last fight that ended", () => {
  const { chapter: one } = chapter()
  const kills = (at: number) => {
    const counts = countsAt(one, at)
    return [counts.A.KILL, counts.B.KILL]
  }
  assert.equal(countsAt(one, 0).kinds[0], "KILL")
  assert.deepEqual(kills(99), [0, 0])
  assert.deepEqual(kills(111), [0, 0])
  assert.deepEqual(kills(112), [1, 1])
  assert.deepEqual(kills(319), [1, 1])
  assert.deepEqual(kills(320), [4, 2])
  // A fight that read no board leaves the kills where they were.
  assert.deepEqual(kills(600), [4, 2])
})

test("a fight is a row of its own, told once it has ended; what it took is not told again", () => {
  const { chapter: one } = chapter()
  const rows = rowsOf(one)
  assert.deepEqual(
    rows.map((row) => `${toldAt(row)} ${row.fight ? `fight ${row.fight.number}` : row.taken[0]!.kind} ${row.second}`),
    [
      `112 fight 1 ${ZERO + 95}`,
      `310 NOTE ${ZERO + 300}`,
      `320 fight 2 ${ZERO + 295}`,
      `400 TURRET ${ZERO + 375}`,
      `510 fight 3 ${ZERO + 495}`,
    ],
  )
  const match = matchOf(chapter().story)
  assert.deepEqual(
    rows.map((row) => rowWords(row, match, vi)),
    [
      "Hòa 1–1 mạng ở Sông",
      "Murad vòng ra sau",
      "SGP thắng 3–1 mạng ở Hang Rồng, hạ Rồng, BME phá trụ",
      "SGP phá trụ",
      "Trao đổi chiêu ở Đường giữa",
    ],
  )
  assert.equal(
    fightWords(rows[2]!.fight!, match, en),
    "SGP won 3–1 at Abyssal Dragon pit, took the Abyssal Dragon, BME destroyed a tower",
  )
})

test("a side ahead of a fight won it only where it took more lives", () => {
  const { chapter: one } = chapter()
  const fight = rowsOf(one)[2]!.fight!
  const match = matchOf(chapter().story)
  const told = (lives: typeof fight.lives) => fightOutcome({ ...fight, lives }, match, vi)
  const { team } = fight
  const even = { A: 2, B: 2 }
  assert.deepEqual(told({ A: team === "A" ? 3 : 1, B: team === "B" ? 3 : 1 }), {
    outcome: "SGP thắng",
    did: "thắng",
    count: "3–1",
  })
  assert.deepEqual(told(even), { outcome: "SGP có lợi", did: "có lợi", count: "2–2" })
  assert.deepEqual(told(null), { outcome: "SGP có lợi", did: "có lợi", count: null })
  assert.deepEqual(fightOutcome({ ...fight, team: null, lives: even }, match, en), {
    outcome: "Even",
    did: null,
    count: "2–2",
  })
})

test("a fight that took the dragon once it had grown calls it by its grown name", () => {
  const { chapter: one } = chapter()
  const fight = rowsOf(one)[2]!.fight!
  const match = matchOf(chapter().story)
  const grown = (kind: string, at: number) => kind === "ABYSSAL_DRAGON" && at >= 300
  assert.equal(fightWords(fight, match, vi, grown), "SGP thắng 3–1 mạng ở Hang Rồng, hạ Rồng tiến hóa, BME phá trụ")
  assert.equal(
    fightWords(fight, match, en, grown),
    "SGP won 3–1 at Abyssal Dragon pit, took an evolved Abyssal Dragon, BME destroyed a tower",
  )
})

test("the lives a fight took stand on the bar where it ended, and play the fight from its beginning", () => {
  const { chapter: one } = chapter()
  const cell = staffOf(one, 1000)
  const kills = marksOf(cell).filter((mark) => mark.fight)
  // One mark for each team that took lives, the taller the more it took; a fight nobody died in has none.
  assert.deepEqual(
    kills.map((mark) => `${mark.fight!.number} ${mark.team} ${mark.second} ${mark.height}`),
    [`1 A ${ZERO + 112} 4`, `1 B ${ZERO + 112} 4`, `2 A ${ZERO + 320} 8`, `2 B ${ZERO + 320} 4`],
  )
  // A kill written down one by one is not drawn.
  assert.equal(marksOf(cell).filter((mark) => mark.kind === "KILL" && !mark.fight).length, 0)
  const [, , press] = kills
  const part = cell.parts.find(({ part: own }) => own.kind === "PLAY")!
  const target = pressAt({ cell, part: part.part, second: press!.second, mark: press!, x: press!.x })
  assert.deepEqual(target, { video: one.video, second: ZERO + 295 })
  // A fight stands among the moments where it ended, not after the last of them.
  const marks = marksOf(cell)
  assert.deepEqual(
    marks.map(({ x }) => x),
    marks.map(({ x }) => x).toSorted((a, b) => a - b),
  )
  const [first] = marks.filter((mark) => mark.fight)
  assert.ok(first!.x < marks.find((mark) => mark.second === ZERO + 400)!.x)
})
