import assert from "node:assert/strict"
import { test } from "node:test"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import type { Build, BuildHero, CaptureDetail } from "../src/features/builds/builds-api"
import type { BuildReferences } from "../src/features/builds/build-references"
import { render, withDom } from "./fixtures/dom"

withDom()

const { BuildWikiPreview } = await import("../src/features/builds/build-wiki-preview")

const entity = (kind: EntityReference["kind"], id: string, name: string): EntityReference => ({
  id,
  kind,
  translations: [{ locale: "vi-VN", name, aliases: [], description: "" }],
})
const catalog = [
  ...[1, 2, 3, 4, 5, 6].map((slot) => entity("item", `item-${slot}`, `Món ${slot}`)),
  ...[1, 2, 3, 4, 5].map((slot) => entity("enchantment", `ench-${slot}`, `Phù hiệu ${slot}`)),
  entity("spell", "flicker", "Tốc biến"),
]
const references: BuildReferences = {
  lookup: (kind, id) => catalog.find((entry) => entry.kind === kind && entry.id === id),
  options: { item: [], enchantment: [], arcana: [], spell: [] },
  onArcanaPage: () => true,
  arcana: () => undefined,
  arcanaLoaded: true,
  itemGroup: () => null,
  enchantmentTone: () => undefined,
}

const build = (id: string, position: number, extra: Partial<Build> = {}): Build => ({
  id,
  position,
  imageId: null,
  items: [1, 2, 3, 4, 5, 6].map((slot) => ({ slot, itemId: `item-${slot}`, code: `item-${slot}` })),
  enchantmentSetId: "set",
  enchantments: [1, 2, 3, 4, 5].map((slot) => ({ slot, enchantmentId: `ench-${slot}`, code: `ench-${slot}` })),
  arcanaPageId: null,
  arcana: [],
  spellId: "flicker",
  spellCode: "flicker",
  contentKey: `key-${id}`,
  playerName: null,
  playerPower: null,
  playerWinRate: null,
  needsReview: false,
  note: null,
  reviewedAt: null,
  version: 1,
  ...extra,
})

const capture: CaptureDetail = {
  id: "capture",
  code: "vn-pro-20261111",
  regionCode: "VN",
  sourceKind: "PRO",
  sourceLabel: "Đề cử Pro",
  capturedAt: "2026-11-11T05:02:43Z",
  sourceTimeZone: "Asia/Ho_Chi_Minh",
  patchVariantId: null,
  patchCode: null,
  confirmedAt: null,
  heroCount: 1,
  buildCount: 3,
  needsReviewCount: 0,
  version: 1,
  sourceRun: "run",
  sourceNote: null,
  createdAt: "2026-11-11T06:00:00Z",
  images: [],
  heroes: [],
}

async function show(builds: Build[]) {
  const hero: BuildHero = {
    heroId: "yorn",
    heroCode: "yorn",
    nameOnScreen: "Yorn",
    captureOrder: 1,
    result: "COLLECTED",
    builds,
  }
  const view = await render(<BuildWikiPreview capture={capture} hero={hero} references={references} />)
  return view.container.querySelector("section")!
}

test("the preview lists each build once, with how many pro players chose it", async () => {
  const section = await show([
    build("a", 1, { contentKey: "same" }),
    build("b", 2),
    build("c", 3, { contentKey: "same" }),
  ])
  assert.equal(section.querySelector("h3")!.textContent, "Build đề cử2")
  const builds = [...section.querySelectorAll("ol > li")]
  assert.deepEqual(
    builds.map((entry) => entry.querySelector("h4")!.textContent),
    ["Bộ 1", "Bộ 2"],
  )
  assert.match(builds[0]!.textContent!, /2 người chơi pro cùng chọn/)
  assert.doesNotMatch(builds[1]!.textContent!, /người chơi pro/)
})

test("items are numbered in buying order and a slot the capture missed shows as one", async () => {
  const items = build("x", 1).items.filter((item) => item.slot !== 3)
  const section = await show([build("a", 1, { items })])
  assert.deepEqual(
    [...section.querySelectorAll('button[aria-label], [role="img"][aria-label]')]
      .map((piece) => piece.getAttribute("aria-label"))
      .slice(0, 6),
    ["1. Món 1", "2. Món 2", "Ô 3: Chưa xác định", "4. Món 4", "5. Món 5", "6. Món 6"],
  )
})

test("a hero whose builds have no arcana page leaves the arcana part out", async () => {
  const section = await show([build("a", 1)])
  assert.deepEqual(
    [...section.querySelectorAll("dt")].map((name) => name.textContent),
    ["Trang bị theo thứ tự lên đồ", "Phù hiệu", "Phụ trợ"],
  )
})

test("a hero without builds says the Wiki will leave the part out", async () => {
  const section = await show([])
  assert.match(section.textContent!, /Wiki sẽ không hiện phần này/)
})
