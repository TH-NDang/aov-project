import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { missingPictures } from "../server/capture-sets"
import { captureSetFromFolder, collectFolder } from "../server/source-sync"
import {
  createRankingApi,
  type RankingDetail,
  type RankingHero,
  type RankingMetric,
  type RankingValue,
} from "../src/features/ranking/ranking-api"
import {
  DEFAULT_VIEW,
  change,
  droppedHeroes,
  editText,
  formatChange,
  formatValue,
  nextToReview,
  parseNumber,
  rankingRows,
  roleCounts,
  tierMove,
  tierOf,
  viewRows,
  waitingValues,
} from "../src/features/ranking/ranking-model"

const value = (metric: RankingMetric, number: number | null, extra: Partial<RankingValue> = {}): RankingValue => ({
  metric,
  number,
  readText: null,
  needsReview: false,
  note: null,
  source: null,
  reviewedAt: null,
  version: 1,
  ...extra,
})

const hero = (
  heroId: string,
  name: string,
  role: RankingHero["roleOnScreen"],
  ratesPosition: number,
  winRate: number | null,
  extra: RankingValue[] = [],
): RankingHero => ({
  heroId,
  heroCode: heroId,
  nameOnScreen: name,
  roleOnScreen: role,
  ratesPosition,
  figuresPosition: null,
  values: [value("WIN_RATE", winRate), ...extra],
})

const snapshot = (id: string, heroes: RankingHero[]): RankingDetail => ({
  id,
  code: id,
  regionCode: "VN",
  modeCode: "RANKED_ELITE",
  modeLabel: "Đấu hạng (Tinh Anh trở lên)",
  periodLabel: null,
  capturedAt: "2026-11-11T00:07:49Z",
  sourceTimeZone: "Asia/Ho_Chi_Minh",
  confirmedAt: null,
  heroCount: heroes.length,
  valueCount: 0,
  needsReviewCount: 0,
  version: 1,
  sourceRun: "run",
  sourceNote: null,
  createdAt: "2026-11-11T02:00:00Z",
  images: [],
  heroes,
})

test("statistics read in the reader's locale, and typed values read back", () => {
  assert.equal(formatValue(value("WIN_RATE", 49.42), "vi-VN"), "49,42%")
  assert.equal(formatValue(value("WIN_RATE", 49.42), "en-US"), "49.42%")
  assert.equal(formatValue(value("DAMAGE_DEALT", 130189.1), "vi-VN"), "130.189,10")
  assert.equal(formatValue(value("KILLS", null)), "—")
  assert.equal(parseNumber("130.189,10"), 130189.1)
  assert.equal(parseNumber("49,42%"), 49.42)
  assert.equal(parseNumber("49.42"), 49.42)
  assert.equal(parseNumber("1.000"), null, "a dot alone is ambiguous, so it is refused")
  assert.equal(parseNumber("4,567"), null)
  assert.equal(parseNumber(""), null)
  assert.equal(formatChange("WIN_RATE", 0.52, "vi-VN"), "+0,52 điểm")
  assert.equal(formatChange("GOLD", -12.5, "vi-VN"), "−12,50")
  assert.equal(editText(value("DAMAGE_DEALT", 130189.1)), "130189.1", "The field holds a plain number")
  assert.equal(parseNumber(editText(value("WIN_RATE", 49.42))), 49.42)
})

test("the table filters by role, search and review, and sorts with gaps last", () => {
  const detail = snapshot("now", [
    hero("toro", "Toro", "TANK", 1, 49.42, [value("PICK_RATE", 21), value("BAN_RATE", 2)]),
    hero("zanis", "Triệu Vân", "WARRIOR", 2, 55.39, [value("PICK_RATE", 34.17), value("BAN_RATE", 13.47)]),
    hero("krixi", "Krixi", "MAGE", 3, null, [value("KILLS", null, { needsReview: true })]),
    hero("omega", "Omega", "TANK", 4, 55.09),
  ])
  const rows = rankingRows(detail)
  const names = (view: Partial<typeof DEFAULT_VIEW>) =>
    viewRows(rows, { ...DEFAULT_VIEW, ...view }).map((row) => row.hero.heroId)

  assert.deepEqual(names({}), ["toro", "zanis", "krixi", "omega"])
  assert.deepEqual(names({ role: "TANK" }), ["toro", "omega"])
  assert.deepEqual(names({ query: "trieu van" }), ["zanis"], "search ignores Vietnamese marks")
  assert.deepEqual(names({ reviewOnly: true }), ["krixi"])
  assert.deepEqual(names({ sort: "WIN_RATE", descending: true }), ["zanis", "omega", "toro", "krixi"])
  assert.deepEqual(names({ sort: "WIN_RATE", descending: false }), ["toro", "omega", "zanis", "krixi"])
  assert.deepEqual(
    names({ sort: "TIER", descending: true }),
    ["zanis", "toro", "krixi", "omega"],
    "the tier comes from the rates, so a hero without them sorts last",
  )
  assert.deepEqual(
    rows.map((row) => tierOf(row)?.tier),
    [2, 0, undefined, undefined],
  )
  assert.equal(roleCounts(rows).TANK, 2)
  assert.equal(roleCounts(rows).ALL, 4)
})

test("comparing shows how each hero moved and who appeared or left", () => {
  const before = snapshot("before", [
    hero("toro", "Toro", "TANK", 1, 48.9, [value("PICK_RATE", 6), value("BAN_RATE", 1)]),
    hero("gone", "Gone", "MAGE", 2, 50),
  ])
  const now = snapshot("now", [
    hero("toro", "Toro", "TANK", 1, 49.42, [value("PICK_RATE", 30), value("BAN_RATE", 10)]),
    hero("new", "New", "MAGE", 2, 51),
  ])
  const rows = rankingRows(now, before)

  assert.equal(change(rows[0]!, "WIN_RATE"), 0.52)
  assert.deepEqual(tierMove(rows[0]!), { from: 4, to: 2 })
  assert.equal(tierMove(rows[1]!), null, "a new hero has no tier to come from")
  assert.equal(rows[1]!.previous, undefined)
  assert.equal(change(rows[1]!, "WIN_RATE"), null)
  assert.deepEqual(
    droppedHeroes(now, before).map((entry) => entry.heroId),
    ["gone"],
  )
  const byChange = viewRows(rows, { ...DEFAULT_VIEW, sort: "WIN_RATE", descending: true, byChange: true })
  assert.deepEqual(
    byChange.map((row) => row.hero.heroId),
    ["toro", "new"],
    "a hero without a change sorts last",
  )
})

test("review walks through waiting values in the game's order and wraps", () => {
  const detail = snapshot("now", [
    hero("a", "A", "TANK", 1, 50, [value("KILLS", null, { needsReview: true })]),
    hero("b", "B", "MAGE", 2, 50, [value("ASSISTS", null, { needsReview: true })]),
  ])
  assert.deepEqual(nextToReview(detail, null), { heroId: "a", metric: "KILLS" })
  assert.deepEqual(nextToReview(detail, { heroId: "a", metric: "KILLS" }), { heroId: "b", metric: "ASSISTS" })
  assert.deepEqual(nextToReview(detail, { heroId: "b", metric: "ASSISTS" }), { heroId: "a", metric: "KILLS" })
  assert.deepEqual(nextToReview(detail, { heroId: "a", metric: "WIN_RATE" }), { heroId: "a", metric: "KILLS" })
  const single = snapshot("one", [hero("a", "A", "TANK", 1, 50, [value("KILLS", null, { needsReview: true })])])
  assert.equal(nextToReview(single, { heroId: "a", metric: "KILLS" }), null, "nothing else waits")
})

test("confirming names the values left open, and only when there are some", async () => {
  const sent: unknown[] = []
  const api = createRankingApi((async (_path: string, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)))
  }) as Parameters<typeof createRankingApi>[0])
  const detail = snapshot("now", [
    hero("a", "A", "TANK", 1, 50),
    hero("b", "B", "MAGE", 2, 50, [
      value("GOLD", null, { needsReview: true }),
      value("KILLS", null, { needsReview: true }),
    ]),
  ])
  await api.confirm({ ...detail, version: 3 })
  await api.confirm({ ...detail, version: 4, needsReviewCount: 2 })
  assert.deepEqual(sent, [{ expectedVersion: 3 }, { expectedVersion: 4, openValues: 2 }])
  assert.deepEqual(
    waitingValues(detail).map((entry) => [entry.hero.heroId, entry.metrics]),
    [["b", ["KILLS", "GOLD"]]],
    "in the order of the board's columns",
  )
})

test("a published set offers its import body, and a screenshot that changed is never published", async () => {
  const resources = await mkdtemp(join(tmpdir(), "ranking-captures-"))
  try {
    const bytes = Buffer.from("png-bytes")
    const good = createHash("sha256").update(bytes).digest("hex")
    const bad = "f".repeat(64)
    const raw = join(resources, "raw", "ranking", "2026-11-11")
    await mkdir(join(raw, "ty-le"), { recursive: true })
    await writeFile(join(raw, "ty-le", "page-1.png"), bytes)
    await writeFile(join(raw, "ty-le", "page-2.png"), "other")
    const extracted = join(resources, "extracted", "ranking", "2026-11-11")
    await mkdir(extracted, { recursive: true })
    const manifest = {
      capturedOn: "2026-11-11",
      snapshot: {
        code: "vn-ranked-elite-20261111-0705",
        capturedAt: "2026-11-11T00:07:49Z",
        sourceTimeZone: "Asia/Ho_Chi_Minh",
        modeLabel: "Đấu hạng (Tinh Anh trở lên)",
        regionCode: "VN",
        images: [{}, {}],
        heroes: [{ values: [{ needsReview: true }, { needsReview: false }] }],
      },
      images: {
        [good]: { path: "ty-le/page-1.png", fileName: "page-1.png", width: 2400, height: 1080 },
        [bad]: { path: "ty-le/page-2.png", fileName: "page-2.png", width: 2400, height: 1080 },
      },
    }
    await writeFile(join(extracted, "ranking-manifest.json"), JSON.stringify(manifest))

    const { set, pictures } = await captureSetFromFolder("RANKING_CAPTURE", extracted)
    assert.equal(set.kind, "RANKING_CAPTURE")
    if (set.kind !== "RANKING_CAPTURE") return
    assert.deepEqual(set.set, {
      capturedOn: "2026-11-11",
      code: "vn-ranked-elite-20261111-0705",
      capturedAt: "2026-11-11T00:07:49Z",
      sourceTimeZone: "Asia/Ho_Chi_Minh",
      modeLabel: "Đấu hạng (Tinh Anh trở lên)",
      regionCode: "VN",
      heroes: 1,
      values: 2,
      needsReview: 1,
      images: 2,
    })
    assert.equal(set.snapshot.code, "vn-ranked-elite-20261111-0705")

    const pushed = (await collectFolder(raw, "raw/ranking/2026-11-11")).items
    assert.deepEqual(
      missingPictures(pictures, pushed),
      [{ sha256: bad, path: "raw/ranking/2026-11-11/ty-le/page-2.png" }],
      "bytes that changed are refused",
    )
  } finally {
    await rm(resources, { recursive: true, force: true })
  }
})
