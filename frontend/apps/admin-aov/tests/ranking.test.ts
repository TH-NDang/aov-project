import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { missingPictures } from "../server/capture-sets"
import { captureSetFromFolder, collectFolder } from "../server/source-sync"
import { createRankingApi } from "../src/features/ranking/ranking-api"
import {
  change,
  compareWith,
  droppedHeroes,
  editText,
  formatChange,
  formatValue,
  namesOf,
  openNumbers,
  parseNumber,
  rankingRows,
  sameBoard,
  tierMove,
  tierOf,
  viewRows,
  type RankingView,
} from "../src/features/ranking/ranking-model"
import { problemOf, readyValues, withText } from "../src/features/ranking/typed-values"
import { hero, snapshot, value } from "./fixtures/ranking-data"

const VIEW: RankingView = { role: "", openOnly: false, query: "", sort: "TIER", ascending: false, byChange: false }

test("a number is written with the unit and the decimals of its column", () => {
  assert.equal(formatValue("WIN_RATE", 49.42, { locale: "vi-VN" }), "49,42%")
  assert.equal(formatValue("WIN_RATE", 49.42, { locale: "en-US" }), "49.42%")
  assert.equal(formatValue("DAMAGE_DEALT", 130189.1, { locale: "vi-VN" }), "130.189")
  assert.equal(formatValue("DAMAGE_DEALT", 130189.1, { locale: "vi-VN", digits: 2 }), "130.189,10")
  assert.equal(formatValue("KILLS", null), "—")
})

test("a change carries its sign, and none when it is too small to show", () => {
  assert.equal(formatChange("WIN_RATE", 0.52, "vi-VN"), "+0,52")
  assert.equal(formatChange("KILLS", -1.5, "vi-VN"), "−1,50")
  assert.equal(formatChange("GOLD", -0.3, "vi-VN"), "0")
})

test("a typed number is read with either decimal mark, and refused when it could be two numbers", () => {
  assert.equal(parseNumber("130.189,10"), 130189.1)
  assert.equal(parseNumber("49,42%"), 49.42)
  assert.equal(parseNumber("49.42"), 49.42)
  assert.equal(parseNumber("1.000"), null, "one thousand or one")
  assert.equal(parseNumber("4,567"), null)
  assert.equal(parseNumber(""), null)
})

test("the text a number is typed over reads back as the same number", () => {
  assert.equal(editText(130189.1, "vi-VN"), "130189,10")
  assert.equal(parseNumber(editText(49.42, "vi-VN")), 49.42)
  assert.equal(parseNumber(editText(49.42, "en-US")), 49.42)
  assert.equal(editText(null), "")
})

const board = () =>
  rankingRows(
    snapshot("now", [
      hero("toro", "Toro", [49.42, 21, 2]),
      hero("zanis", "Triệu Vân", [55.39, 34.17, 13.47], [], "WARRIOR"),
      hero("krixi", "Krixi", [null, 5, 1], [], "MAGE"),
      hero("omega", "Omega", [55.09, 3, 1]),
    ]),
  )
const listed = (view: Partial<RankingView>) => viewRows(board(), { ...VIEW, ...view }).map((row) => row.hero.heroId)

test("the table narrows to a role, to a name typed without marks and to what is open", () => {
  assert.deepEqual(listed({ role: "WARRIOR" }), ["zanis"])
  assert.deepEqual(listed({ query: "trieu van" }), ["zanis"])
  assert.deepEqual(listed({ openOnly: true }), ["krixi"])
})

test("a hero without the number sorted by comes last either way", () => {
  assert.deepEqual(listed({ sort: "WIN_RATE" }), ["zanis", "omega", "toro", "krixi"])
  assert.deepEqual(listed({ sort: "WIN_RATE", ascending: true }), ["toro", "omega", "zanis", "krixi"])
})

test("the tier comes from the rates, so a hero without one of them has none", () => {
  const tiers = Object.fromEntries(board().map((row) => [row.hero.heroId, tierOf(row)?.tier]))

  assert.deepEqual([tiers.toro, tiers.zanis, tiers.krixi], [2, 0, undefined])
})

const moved = () => {
  const before = snapshot("before", [hero("toro", "Toro", [48.9, 6, 1]), hero("gone", "Gone", [50, 5, 1])])
  const now = snapshot("now", [hero("toro", "Toro", [49.42, 30, 10]), hero("new", "New", [51, 5, 1])])
  return { before, now, rows: rankingRows(now, before) }
}

test("a hero is held against itself in the snapshot before", () => {
  const [toro, fresh] = moved().rows

  assert.equal(change(toro!, "WIN_RATE"), 0.52)
  assert.deepEqual(tierMove(toro!), { from: 4, to: 2 })
  assert.equal(change(fresh!, "WIN_RATE"), null)
  assert.equal(tierMove(fresh!), null, "a new hero has no tier to come from")
})

test("a hero that left the board is named", () => {
  const { now, before } = moved()

  assert.deepEqual(
    droppedHeroes(now, before).map((entry) => entry.heroId),
    ["gone"],
  )
})

test("by change, a hero that has none comes last", () => {
  const rows = viewRows(moved().rows, { ...VIEW, sort: "WIN_RATE", byChange: true, ascending: true })

  assert.deepEqual(
    rows.map((row) => row.hero.heroId),
    ["toro", "new"],
  )
})

test("open numbers are counted apart from those missing altogether", () => {
  const detail = snapshot("now", [
    hero("a", "A", [50, 5, 1], [value("KILLS", 7, { needsReview: true }), value("GOLD", null)]),
    hero("b", "B", [50, 5, 1]),
  ])
  const { heroes, count, missing } = openNumbers(detail)

  assert.deepEqual([heroes.map((entry) => entry.heroId), count, missing], [["a"], 2, 1])
})

test("a long list of heroes is cut to two names and a count", () => {
  const some = (count: number) => ["A", "B", "C", "D"].slice(0, count).map((name) => hero(name, name, [50, 5, 1]))

  assert.equal(namesOf(some(1)), "A")
  assert.equal(namesOf(some(3)), "A, B và C")
  assert.equal(namesOf(some(4)), "A, B và 2 tướng khác")
})

test("a snapshot is compared with the last one of its board before it", () => {
  const at = (id: string, day: string, regionCode = "VN") =>
    snapshot(id, [], { capturedAt: `2026-${day}T00:00:00Z`, regionCode })
  const newest = at("newest", "12-20")
  const list = [newest, at("middle", "12-13"), at("oldest", "11-11"), at("thai", "12-19", "TH")]
  const others = sameBoard(list, newest)

  assert.equal(compareWith(others, newest, null)?.id, "middle")
  assert.equal(compareWith(others, newest, "oldest")?.id, "oldest")
  assert.equal(compareWith(sameBoard(list, list[2]!), list[2]!, null)?.id, "middle", "the first after the oldest")
  assert.equal(compareWith(sameBoard(list, list[3]!), list[3]!, null), null, "another server is another board")
})

test("only what differs from the recorded number is kept as typed", () => {
  const toro = hero("toro", "Toro", [49.42, 21, 2], [value("KILLS", 3, { needsReview: true })])
  const typed = withText(new Map(), toro, "WIN_RATE", "50")

  assert.deepEqual(typed.get("toro"), { WIN_RATE: "50" })
  assert.equal(withText(typed, toro, "WIN_RATE", "49,42").size, 0)
  assert.deepEqual(withText(new Map(), toro, "KILLS", "3").get("toro"), { KILLS: "3" }, "a doubt is settled by typing")
})

test("a text that is no number waits while the others can be saved", () => {
  const heroes = [hero("a", "A", [50, 5, 1]), hero("b", "B", [50, 5, 1])]
  let typed = withText(new Map(), heroes[0]!, "WIN_RATE", "5o")
  typed = withText(typed, heroes[0]!, "BAN_RATE", "")
  typed = withText(typed, heroes[1]!, "WIN_RATE", "51,5")
  const { ready, count, waiting } = readyValues(heroes, typed)

  assert.deepEqual([count, waiting], [3, 1])
  assert.deepEqual(
    ready.map(({ heroId, value: { metric }, number }) => [heroId, metric, number]),
    [
      ["a", "BAN_RATE", null],
      ["b", "WIN_RATE", 51.5],
    ],
  )
})

test("a rate stops at one hundred, any other number does not", () => {
  assert.equal(problemOf("WIN_RATE", "101"), "Tối đa 100%")
  assert.equal(problemOf("GOLD", "790,15"), undefined)
  assert.equal(problemOf("WIN_RATE", ""), undefined, "an empty box leaves the number out")
})

test("confirming names how many numbers stay open, and only when there are some", async () => {
  const sent: unknown[] = []
  const api = createRankingApi((async (_path: string, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)))
  }) as Parameters<typeof createRankingApi>[0])

  await api.confirm(snapshot("now", [], { version: 3 }))
  await api.confirm(snapshot("now", [], { version: 4, needsReviewCount: 2 }))

  assert.deepEqual(sent, [{ expectedVersion: 3 }, { expectedVersion: 4, openValues: 2 }])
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
