import assert from "node:assert/strict"
import test from "node:test"
import {
  isOutdatedLibraryVideo,
  isOutdatedSkinVideo,
  isOutdatedWikiVideo,
  outdatedEffectReason,
  outdatedReason,
} from "../src/components/videos/outdated-videos.ts"
import { changesAbility } from "../src/lib/ability-changes.ts"
import { beforeTurn, lastEffectTurn, lastTurn, type HeroTurn } from "../src/lib/hero-turn.ts"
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

const line = (mechanicKey: string, description: string, changeKind = "BUFF") => ({
  type: "HERO_MECHANIC_CHANGE",
  changeKind,
  mechanicKey,
  description,
})

test("a line of the notes that adds, drops or redoes an effect changes the ability", () => {
  for (const change of [
    line("Nội tại", "Hiệu ứng mới: Dấu ấn giảm dần từng tầng cộng dồn, cứ 1 giây giảm một tầng."),
    line("Chiêu 3", "Bỏ hiệu ứng chặn đánh thường.", "NERF"),
    line("Chiêu 1", "Hồi chiêu tính từ lúc tung chiêu, không còn chờ đến khi chiêu kết thúc.", "ADJUSTMENT"),
    line("Chiêu 2", "Đi qua kết giới gây thêm 125 (+25 mỗi cấp chiêu) (+40% công vật lý) sát thương."),
    line("Đánh thường", "Đánh xa → đánh gần, đòn thứ ba trúng mọi kẻ địch xung quanh.", "ADJUSTMENT"),
  ])
    assert.equal(changesAbility(change), true, change.description)
})

test("a line that only moves figures, a base stat, a lane or a repaired bug leaves the abilities as they were", () => {
  for (const change of [
    line("Đánh thường cường hóa", "Tầm đánh thường cường hóa: 7m → 6.75m.", "NERF"),
    line("Chiêu 2", "Hồi máu: 27 (+5 mỗi cấp chiêu) (+0.12 công vật lý) → 70 (+14 mỗi cấp chiêu) (+1% máu cộng thêm)."),
    line("Dạng Quang minh", "Giảm sát thương khi tụ lực: 35% → 40%."),
    line("Chiêu 1", "Độ trễ kích hoạt giảm 0.066 giây."),
    line("Chiêu 1", "Hồi chiêu: 8–6 giây.", "ADJUSTMENT"),
    line("Chiêu 1", "Tầm bay tối đa tăng thêm 0.5m."),
    line("Chỉ số cơ bản", "Bỏ cơ chế năng lượng."),
    line("Vị trí", "Vị trí chính: đường Caesar → đi rừng.", "OTHER"),
    line("Chiêu 1", "Sửa lỗi không trúng được tướng địch ở cự ly gần.", "FIX"),
    { type: "HERO_SKILL_CHANGE", changeKind: "BUFF", description: null },
  ])
    assert.equal(changesAbility(change), false, change.description ?? change.type)
})

test("a patch that changes how an ability works is a turn, a later one that moves figures is not", () => {
  const changed = row("2026-03-11", "BUFF", [], {
    changes: [line("Chiêu 2", "Bỏ hiệu ứng làm chậm.")] as PatchChangeRow["changes"],
  })
  const figures = row("2026-07-22", "NERF", [], {
    changes: [line("Đánh thường", "Tầm đánh 2.8m → 2.5m.")] as PatchChangeRow["changes"],
  })
  const turn = { kind: "ABILITY", date: "2026-03-11", precision: "DAY" }
  assert.deepEqual(lastTurn([row("2024-05-22", "REWORK"), changed, figures], [], []), turn)
})

test("a dated new name turns the hero too, a new look does not", () => {
  const renamed = { kind: "RENAMED", happenedOn: "2023-07-19", datePrecision: "DAY" } as const
  const look = { kind: "NEW_LOOK", happenedOn: "2024-01-01", datePrecision: "YEAR" } as const
  const undated = { kind: "RENAMED", happenedOn: null, datePrecision: null } as const
  const moment = { kind: "MOMENT", happenedOn: "2025-01-01", datePrecision: "DAY" } as const
  assert.deepEqual(lastTurn([], [look, undated, moment, renamed], []), {
    kind: "RENAMED",
    date: "2023-07-19",
    precision: "DAY",
  })
  assert.equal(lastTurn([], [look, undated], []), null)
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
  assert.match(outdatedReason({ ...REWORK, kind: "ABILITY" }, "vi-VN"), /cập nhật đổi chiêu của tướng \(29\/05\/2024\)/)
  assert.match(outdatedReason({ kind: "RENAMED", date: "2018-12-01", precision: "MONTH" }, "vi-VN"), /12.{1,2}2018\)/)
  assert.match(outdatedReason({ kind: "REPLACED", date: "2022-01-01", precision: "YEAR" }, "en-US"), /one \(2022\)/)
})

test("a rework or a new name turns a skin's effects, an ability that works in another way does not", () => {
  const changed = row("2026-03-11", "BUFF", [], {
    changes: [line("Chiêu 2", "Bỏ hiệu ứng làm chậm.")] as PatchChangeRow["changes"],
  })
  const renamed = { kind: "RENAMED", happenedOn: "2025-04-23", datePrecision: "DAY" } as const
  assert.equal(lastEffectTurn("a-1", [changed], [], []), null)
  assert.equal(lastEffectTurn("a-1", [row("2024-05-29", "REWORK"), changed], [], [])?.date, "2024-05-29")
  assert.equal(lastEffectTurn("a-1", [row("2024-05-29", "REWORK"), changed], [renamed], [])?.kind, "RENAMED")
})

test("an old picture turns only the skin it names, a new look of the hero turns every skin", () => {
  const picture = {
    kind: "NEW_LOOK",
    happenedOn: "2022-01-01",
    datePrecision: "YEAR",
    images: [{ skinKey: "a-1" }],
  } as const
  const hero = {
    kind: "NEW_LOOK",
    happenedOn: "2018-12-01",
    datePrecision: "MONTH",
    images: [{ skinKey: null }],
  } as const
  assert.equal(lastEffectTurn("a-1", [], [picture, hero], [])?.date, "2022-01-01")
  assert.equal(lastEffectTurn("b-1", [], [picture, hero], [])?.date, "2018-12-01")
  assert.equal(lastEffectTurn("b-1", [], [picture], []), null)
  assert.equal(lastEffectTurn("a-1", [], [{ ...picture, happenedOn: null }], []), null)
})

test("only the video of a skin's effects grows old, and one without a date never does", () => {
  const publishedOn = "2020-01-29"
  assert.equal(isOutdatedSkinVideo({ purpose: "SKIN_SHOWCASE", publishedOn }, REWORK, null), true)
  assert.equal(isOutdatedSkinVideo({ purpose: "SKIN_SHOWCASE", publishedOn }, REWORK, "2024-05-29"), false)
  assert.equal(isOutdatedSkinVideo({ purpose: "SKIN_TRAILER", publishedOn }, REWORK, null), false)
  assert.equal(isOutdatedSkinVideo({ purpose: "SKIN_SHOWCASE", publishedOn: null }, REWORK, null), false)
  assert.equal(
    isOutdatedSkinVideo(
      { purpose: "SKIN_SHOWCASE", publishedOn: null, publishedAt: "2020-01-29T03:00:00Z" },
      REWORK,
      null,
    ),
    true,
  )
})

test("the reason for a skin's video speaks of its effects", () => {
  assert.match(outdatedEffectReason(REWORK, "vi-VN"), /làm lại \(29\/05\/2024\)\. Hiệu ứng chiêu/)
  assert.match(outdatedEffectReason({ ...REWORK, kind: "NEW_LOOK" }, "vi-VN"), /đổi ngoại hình \(29\/05\/2024\)/)
})
