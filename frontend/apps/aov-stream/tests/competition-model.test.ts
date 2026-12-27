import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView, PlannedMatch, ResolvedMatch, TournamentContent } from "@aov/community-contracts"
import {
  bySoonest,
  competitionStatus,
  heroesRepeat,
  isElimination,
  isOver,
  matchRoundLabel,
  matchStrip,
} from "../src/lib/competition-model.ts"

test("a competition whose every stage lets heroes be picked again keeps no hero statistics", () => {
  assert.equal(heroesRepeat({ stages: [{ draftRule: "STANDARD" }, { draftRule: "STANDARD" }] }), true)
  assert.equal(heroesRepeat({ stages: [{ draftRule: "STANDARD" }, { draftRule: "GLOBAL" }] }), false)
  assert.equal(heroesRepeat({ stages: [{ draftRule: "STANDARD" }, { draftRule: null }] }), false)
  assert.equal(heroesRepeat({ stages: [] }), false)
})

/** 01:00 on 17 November in Hanoi, still 16 November in UTC. */
const AFTER_HANOI_MIDNIGHT = Date.parse("2026-11-16T18:00:00Z")
const dated = (startsOn: string, endsOn: string, timezone = "Asia/Ho_Chi_Minh", status?: TournamentContent["status"]) =>
  ({
    tournament: { code: "aog", name: "AOG", region: "VN", startsOn, endsOn, status },
    plan: { timezone },
  }) as unknown as CompetitionView["content"]

test("a competition that starts today where it is played is ongoing just after local midnight", () => {
  assert.equal(competitionStatus(dated("2026-11-17", "2026-11-20"), AFTER_HANOI_MIDNIGHT), "ONGOING")
})

test("a competition that ended yesterday where it is played is finished just after local midnight", () => {
  assert.equal(competitionStatus(dated("2026-11-10", "2026-11-16"), AFTER_HANOI_MIDNIGHT), "FINISHED")
})

test("the dates are read on the competition's own calendar, not in UTC", () => {
  assert.equal(
    competitionStatus(dated("2026-11-17", "2026-11-20", "America/Los_Angeles"), AFTER_HANOI_MIDNIGHT),
    "UPCOMING",
  )
})

test("an edited status wins over the dates", () => {
  const edited = dated("2026-11-17", "2026-11-20", "Asia/Ho_Chi_Minh", "FINISHED")

  assert.equal(competitionStatus(edited, AFTER_HANOI_MIDNIGHT), "FINISHED")
})

test("a competition called off is over, whatever its dates say", () => {
  const status = competitionStatus(
    dated("2026-11-17", "2026-11-20", "Asia/Ho_Chi_Minh", "CANCELLED"),
    AFTER_HANOI_MIDNIGHT,
  )

  assert.equal(status, "CANCELLED")
  assert.equal(isOver(status), true)
  assert.equal(isOver("ONGOING"), false)
})

test("a status edited as upcoming gives way to the dates once the first day has come", () => {
  const stale = dated("2026-11-17", "2026-11-20", "Asia/Ho_Chi_Minh", "UPCOMING")
  const early = dated("2026-11-18", "2026-11-20", "Asia/Ho_Chi_Minh", "ANNOUNCED")

  assert.equal(competitionStatus(stale, AFTER_HANOI_MIDNIGHT), "ONGOING")
  assert.equal(competitionStatus(early, AFTER_HANOI_MIDNIGHT), "ANNOUNCED")
})
import { competitionMatches } from "../src/lib/match-model.ts"
import { competition, on, stage, winnerOf, type TestMatch } from "./fixtures/competition.ts"

const HOUR = 60 * 60 * 1000
const NOW = Date.parse("2026-11-13T12:00:00Z")
const at = (hours: number) => new Date(NOW + hours * HOUR).toISOString()

const planned = (key: string, extra: Partial<PlannedMatch> = {}): PlannedMatch => ({
  key,
  stageCode: "PLAYOFF",
  round: 1,
  label: key,
  bestOf: 5,
  a: { type: "TBD" },
  b: { type: "TBD" },
  ...extra,
})

const entries = (matches: PlannedMatch[], resolved: ResolvedMatch[] = []) =>
  competitionMatches([{ id: "competition", content: { plan: { matches }, resolved } } as CompetitionView])

const scored = (key: string, scoreA: number, scoreB: number): ResolvedMatch => ({
  key,
  scoreA,
  scoreB,
  consistent: true,
})

test("the strip reads from now outward: on now, next soonest first, then results newest first", () => {
  const strip = matchStrip(
    entries(
      [
        planned("old-result", { scheduledAt: at(-72) }),
        planned("later", { scheduledAt: at(48) }),
        planned("new-result", { scheduledAt: at(-24) }),
        planned("underway", { scheduledAt: at(-1) }),
        planned("soon", { scheduledAt: at(2) }),
        planned("no-date"),
        planned("never-entered", { scheduledAt: at(-200) }),
      ],
      [scored("old-result", 3, 1), scored("new-result", 0, 3)],
    ),
    NOW,
  )
  assert.deepEqual(
    strip.map((entry) => entry.match.key),
    ["underway", "soon", "later", "new-result", "old-result"],
    "a match without a date, or one whose result was never entered, is not part of the strip",
  )
})

test("the strip keeps a few of each part, and a match on now takes a place from the coming ones", () => {
  const matches = [
    planned("underway", { scheduledAt: at(-2) }),
    ...[1, 2, 3].map((hours) => planned(`next-${hours}`, { scheduledAt: at(hours) })),
    ...[1, 2, 3].map((days) => planned(`done-${days}`, { scheduledAt: at(-24 * days) })),
  ]
  const results = [1, 2, 3].map((days) => scored(`done-${days}`, 3, 0))
  assert.deepEqual(
    matchStrip(entries(matches, results), NOW, 2, 2).map((entry) => entry.match.key),
    ["underway", "next-1", "done-1", "done-2"],
  )
})

test("a match stops counting as on now three hours after its start", () => {
  const match = [planned("stale", { scheduledAt: at(-3) })]
  assert.deepEqual(matchStrip(entries(match), NOW), [])
  assert.equal(matchStrip(entries(match), NOW - 1).length, 1)
})

test("a match without a name reads its title in the reader's language", () => {
  const match = planned("m", { label: null, title: { kind: "ROUND_ROBIN", leg: 2, round: 4 } })

  assert.equal(matchRoundLabel(match, { name: "Vòng bảng" }, "vi-VN"), "Lượt 2, Vòng 4")
  assert.equal(matchRoundLabel(match, { name: "Vòng bảng" }, "en-US"), "Leg 2, Round 4")
})

test("a match without a name reads its title, whose number counts the matches of the round", () => {
  const match = planned("m", { label: null, title: { kind: "LOWER_ROUND", round: 1, number: 2 } })
  assert.equal(matchRoundLabel(match, null, "vi-VN"), "Vòng 1 nhánh thua, trận 2")
  assert.equal(matchRoundLabel(match, null, "en-US"), "Lower bracket round 1, match 2")
  assert.equal(matchRoundLabel(planned("m", { label: null }), null), null)
})

test("a round label drops the pairing and the stage name that the row already shows", () => {
  const label = (text: string, stage?: string) =>
    matchRoundLabel(planned("m", { label: text }), stage ? { name: stage } : null)
  assert.equal(label("Vòng 18 · FPL vs SGP", "Vòng bảng"), "Vòng 18")
  assert.equal(label("Playoffs · BAC vs ANK", "Playoffs"), null)
  assert.equal(label("Thi đấu chính · HEV vs BĐ", "Thi đấu chính"), null)
  assert.equal(label("Chung kết tổng", "Playoffs"), "Chung kết tổng")
  assert.equal(label("Vòng 1 nhánh thua · 2", "Playoffs"), "Vòng 1 nhánh thua, trận 2")
  assert.equal(label("Matchweek 2 · A vs. B"), "Tuần 2")
  assert.equal(label("Bye · Vòng 2B (0-1) Matches · HCMUTE vs TMU", "Vòng 1-3"), "Bye, Vòng 2B (0-1)")
  assert.equal(label("Canvas vs Devs"), null, "a label that is only the pairing leaves nothing to show")
  assert.equal(label("Tứ kết · Bảng vsync"), "Tứ kết, Bảng vsync", "'vs' inside a word is not a pairing")
})

test("a name that is a number alone counts no matches of a round", () => {
  assert.equal(matchRoundLabel(planned("m", { label: "12" }), null), "12")
})

test("a stage is a bracket by single and by double elimination", () => {
  const formats = ["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION", "ROUND_ROBIN", "CUSTOM"]
  assert.deepEqual(
    formats.filter((format) => isElimination({ format })),
    ["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION"],
  )
})

test("coming competitions sort soonest first, with undated ones last", () => {
  const view = (startsOn?: string) => ({ content: { tournament: { startsOn } } }) as CompetitionView
  const list = [view("2026-12-03"), view(), view("2026-11-16"), view("2026-11-08")].sort(bySoonest)
  assert.deepEqual(
    list.map((entry) => entry.content.tournament.startsOn),
    ["2026-11-08", "2026-11-16", "2026-12-03", undefined],
  )
})

/** A bracket edited as on, from 1 to 3 November; `final` is its final's score, where it has one. */
const bracket = (final?: [number, number], extra: TestMatch[] = [], options: Parameters<typeof competition>[1] = {}) =>
  competition(
    [
      { key: "sf1", a: "a", b: "b", score: [3, 1], scheduledAt: on(1) },
      { key: "sf2", a: "c", b: "d", score: [3, 2], scheduledAt: on(2) },
      { key: "f", a: winnerOf("sf1"), b: winnerOf("sf2"), round: 2, score: final, scheduledAt: on(3) },
      ...extra,
    ],
    { tournament: LAST_DAY, ...options },
  ).content
const FINAL_NIGHT = Date.parse(on(3)) + 5 * HOUR
const LAST_DAY = { startsOn: "2026-11-01", endsOn: "2026-11-03" }

test("a competition edited as on is finished once its final is decided on its last day", () => {
  assert.equal(competitionStatus(bracket([3, 0]), FINAL_NIGHT), "FINISHED")
})

test("a competition is still on while its final has no winner", () => {
  assert.equal(competitionStatus(bracket(), FINAL_NIGHT), "ONGOING")
  assert.equal(competitionStatus(bracket([2, 1]), FINAL_NIGHT), "ONGOING")
})

test("a bracket decided before the last day leaves the competition on until that day", () => {
  const long = bracket([3, 0], [], { tournament: { startsOn: "2026-11-01", endsOn: "2026-11-05" } })

  assert.equal(competitionStatus(long, FINAL_NIGHT), "ONGOING")
})

test("a match still ahead after the final keeps the competition on", () => {
  const stages = [stage("KO"), stage("SHOW", { format: "CUSTOM" })]
  const show: TestMatch = { key: "show", stageCode: "SHOW", a: "a", b: "c", scheduledAt: at(24) }

  assert.equal(competitionStatus(bracket([3, 0], [show], { stages, tournament: LAST_DAY }), NOW), "ONGOING")
})

test("a stage without matches yet keeps the competition on", () => {
  const stages = [stage("KO"), stage("FINALS")]

  assert.equal(competitionStatus(bracket([3, 0], [], { stages, tournament: LAST_DAY }), FINAL_NIGHT), "ONGOING")
})

test("a table played to its end leaves the status to the dates", () => {
  const stages = [stage("RR", { format: "ROUND_ROBIN" })]
  const league = competition([{ key: "m", a: "a", b: "b", score: [3, 0], scheduledAt: on(3) }], {
    stages,
    tournament: LAST_DAY,
  }).content

  assert.equal(competitionStatus(league, FINAL_NIGHT), "ONGOING")
  assert.equal(
    competitionStatus({ ...league, tournament: { ...league.tournament, status: null } }, FINAL_NIGHT),
    "ONGOING",
  )
})
