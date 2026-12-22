import assert from "node:assert/strict"
import test from "node:test"
import {
  isOutdatedLibraryVideo,
  isOutdatedWikiVideo,
  outdatedReason,
} from "../src/components/videos/outdated-videos.ts"
import { beforeTurn, lastTurn, type HeroTurn } from "../src/lib/hero-turn.ts"
import type { PatchChangeRow } from "../src/lib/updates-api.ts"

const row = (code: string, overallKind: string, lines: string[] = [], more: Partial<PatchChangeRow> = {}) =>
  ({
    patchVariantId: `v-${code}`,
    patch: { id: code, code, title: null },
    overallKind,
    changes: lines.map((changeKind) => ({ type: "HERO_MECHANIC_CHANGE", changeKind })),
    ...more,
  }) as unknown as PatchChangeRow

const REWORK: HeroTurn = { kind: "REWORK", date: "2024-05-29", precision: "DAY" }

test("the last rework of the patch notes is the turn, dated by the reader's market", () => {
  const rows = [row("2021-07-06", "REWORK"), row("2024-05-22", "REWORK"), row("2025-01-08", "BUFF", ["BUFF"])]
  const patches = [{ id: "v-2024-05-22", regionalDate: "2024-05-29" }]
  assert.deepEqual(lastTurn(rows, [], patches), REWORK)
})

test("a reworked ability inside a general adjustment is a turn, changed numbers and a release are not", () => {
  assert.equal(lastTurn([row("2025-04-23", "ADJUSTMENT", ["BUFF", "REWORK"])], [], [])?.date, "2025-04-23")
  assert.equal(lastTurn([row("2025-04-23", "ADJUSTMENT", ["BUFF", "NERF"])], [], []), null)
  assert.equal(lastTurn([row("2025-04-23", "REWORK", ["REWORK"], { introducesHero: true })], [], []), null)
})

test("a dated new name or look turns the hero too, a look without a date tells nothing", () => {
  const renamed = { kind: "RENAMED", happenedOn: "2023-07-19", datePrecision: "DAY" } as const
  const look = { kind: "NEW_LOOK", happenedOn: "2022-01-01", datePrecision: "YEAR" } as const
  const undated = { kind: "NEW_LOOK", happenedOn: null, datePrecision: null } as const
  const moment = { kind: "MOMENT", happenedOn: "2025-01-01", datePrecision: "DAY" } as const
  assert.deepEqual(lastTurn([], [look, undated, moment, renamed], []), {
    kind: "RENAMED",
    date: "2023-07-19",
    precision: "DAY",
  })
  assert.equal(lastTurn([], [undated], []), null)
})

test("an older version being read knows nothing of a later rework", () => {
  const rows = [row("2021-07-06", "REWORK"), row("2024-05-29", "REWORK")]
  assert.equal(lastTurn(rows, [], [], "2023-01-01")?.date, "2021-07-06")
  assert.equal(lastTurn(rows, [], [], null)?.date, "2024-05-29")
})

test("a video shown just before the patch that brings the new version is about that version", () => {
  // The spotlight on Kaine went up on 15/07/2023, four days before the hero took that name.
  const kaine: HeroTurn = { kind: "RENAMED", date: "2023-07-19", precision: "DAY" }
  assert.equal(beforeTurn("2023-07-15T10:00:00Z", kaine), false)
  assert.equal(beforeTurn("2017-06-28T10:00:00Z", kaine), true)
  assert.equal(beforeTurn(null, kaine), false)
  assert.equal(beforeTurn("2017-06-28", null), false)
})

test("only spotlights and guides grow old in the library", () => {
  const publishedAt = "2016-12-01T10:00:00Z"
  assert.equal(isOutdatedLibraryVideo({ category: "HERO", publishedAt }, REWORK), true)
  assert.equal(isOutdatedLibraryVideo({ category: "GUIDE", publishedAt }, REWORK), true)
  assert.equal(isOutdatedLibraryVideo({ category: "SKIN", publishedAt }, REWORK), false)
  assert.equal(isOutdatedLibraryVideo({ category: "HIGHLIGHT", publishedAt }, REWORK), false)
})

test("a Wiki video tagged with a patch is judged by that patch, not by the day it went up", () => {
  const video = { purpose: "PATCH_CHANGE", publishedOn: "2024-05-01" } as const
  assert.equal(isOutdatedWikiVideo(video, REWORK, "2024-05-29"), false)
  assert.equal(isOutdatedWikiVideo(video, REWORK, "2024-05-22"), true)
  assert.equal(isOutdatedWikiVideo(video, REWORK, null), true)
  assert.equal(isOutdatedWikiVideo({ purpose: "LORE", publishedOn: "2016-12-01" }, REWORK, null), false)
})

test("the reason names the day, month or year that is known", () => {
  assert.match(outdatedReason(REWORK, "vi-VN"), /làm lại \(29\/05\/2024\)/)
  assert.match(outdatedReason({ kind: "NEW_LOOK", date: "2018-12-01", precision: "MONTH" }, "vi-VN"), /12.{1,2}2018\)/)
  assert.match(outdatedReason({ kind: "NEW_LOOK", date: "2022-01-01", precision: "YEAR" }, "en-US"), /look \(2022\)/)
})
