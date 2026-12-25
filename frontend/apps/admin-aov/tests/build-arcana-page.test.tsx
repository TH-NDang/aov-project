import assert from "node:assert/strict"
import { test } from "node:test"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import type { BuildReferences } from "../src/features/builds/build-references"
import type { BuildDraft } from "../src/features/builds/builds-model"
import { button, click, QuietResizeObserver, render, waitFor, withDom } from "./fixtures/dom"

withDom({ globals: () => ({ ResizeObserver: QuietResizeObserver }) })

const { BuildArcanaPage } = await import("../src/features/builds/build-arcana-page")
const { BuildPieces } = await import("../src/features/builds/build-pieces")

const arcana = (id: string, name: string, color: string, stat: [key: string, value: number, unit: string | null]) => ({
  entity: {
    id,
    kind: "arcana",
    translations: [{ locale: "vi-VN", name, aliases: [], description: "" }],
  } as EntityReference,
  tier: 3,
  color,
  statKeys: [stat[0]],
  stats: [{ key: stat[0], value: stat[1], unit: stat[2] }],
})
const ARCANA = [
  arcana("r-ad", "Đỏ III Công vật lý", "RED", ["physical-attack", 3.2, null]),
  arcana("r-crit", "Đỏ III Tỉ lệ chí mạng", "RED", ["critical-chance", 1.6, "%"]),
  arcana("p-hp", "Tím III Máu tối đa", "PURPLE", ["max-health", 75, null]),
]
const references: BuildReferences = {
  lookup: (kind, id) => ARCANA.find((entry) => kind === "arcana" && entry.entity.id === id)?.entity,
  options: { item: [], enchantment: [], arcana: ARCANA.map((entry) => entry.entity), spell: [] },
  onArcanaPage: () => true,
  arcana: (id) => ARCANA.find((entry) => entry.entity.id === id),
  arcanaLoaded: true,
  itemGroup: () => null,
  shop: [],
  enchantmentTone: () => undefined,
}

const holding = (arcana: BuildDraft["arcana"]): BuildDraft => ({
  items: [],
  enchantments: [],
  arcana,
  spellId: null,
  note: "",
  needsReview: false,
})

/** The page drawn with the arcana given, and every page it was changed to since. */
async function pageOf(value: BuildDraft["arcana"]) {
  const changes: BuildDraft["arcana"][] = []
  const view = await render(
    <BuildArcanaPage value={value} references={references} onChange={(next) => changes.push(next)} />,
  )
  return { view, changes }
}

test("a full color has no way to add another arcana, and a color with room does", async () => {
  const { view } = await pageOf([{ arcanaId: "r-ad", quantity: 10 }])
  const red = view.container.querySelector('[data-arcana="RED"]')!
  const purple = view.container.querySelector('[data-arcana="PURPLE"]')!
  assert.equal(button("Thêm ngọc Đỏ", red), undefined)
  assert.ok(button("Thêm ngọc Tím", purple))
  assert.match(red.textContent ?? "", /10\/10/)
})

test("an arcana added to a color takes its free slots and never more than ten", async () => {
  const { view, changes } = await pageOf([{ arcanaId: "r-ad", quantity: 6 }])
  const red = view.container.querySelector('[data-arcana="RED"]')!
  await click(button("Thêm ngọc Đỏ", red), "add button")
  await click(await waitFor(() => button("Đỏ III Tỉ lệ chí mạng")), "arcana choice")
  assert.deepEqual(changes.at(-1), [
    { arcanaId: "r-ad", quantity: 6 },
    { arcanaId: "r-crit", quantity: 4 },
  ])
})

test("a piece taken off a color leaves the rest of the page as it was", async () => {
  const { view, changes } = await pageOf([
    { arcanaId: "r-ad", quantity: 10 },
    { arcanaId: "p-hp", quantity: 10 },
  ])
  await click(button("Bớt một viên Đỏ III Công vật lý", view.container), "step down")
  assert.deepEqual(changes.at(-1), [
    { arcanaId: "r-ad", quantity: 9 },
    { arcanaId: "p-hp", quantity: 10 },
  ])
})

test("the page shows what its arcana give in all", async () => {
  const { view } = await pageOf([
    { arcanaId: "r-ad", quantity: 6 },
    { arcanaId: "r-crit", quantity: 4 },
    { arcanaId: "p-hp", quantity: 10 },
  ])
  const totals = view.container.querySelector('[aria-label="Tổng chỉ số ngọc"]')!
  assert.match(totals.textContent ?? "", /Công vật lý\s*\+19\.2/)
  assert.match(totals.textContent ?? "", /Máu tối đa\s*\+750/)
  assert.match(totals.textContent ?? "", /\+6\.4%/)
})

test("the page's ring shows its level, each piece counted at its tier", async () => {
  const { view } = await pageOf([
    { arcanaId: "r-ad", quantity: 6 },
    { arcanaId: "p-hp", quantity: 4 },
  ])
  assert.ok(view.container.querySelector('[role="img"][aria-label="Bảng ngọc cấp 30"]'))
})

test("pressing a build's arcana ring shows the page card: each arcana and what the page gives in all", async () => {
  const view = await render(
    <BuildPieces
      name="Bộ 1"
      draft={holding([
        { arcanaId: "r-ad", quantity: 10 },
        { arcanaId: "p-hp", quantity: 10 },
      ])}
      references={references}
      withArcana
    />,
  )
  assert.equal(document.querySelector('[role="dialog"]'), null)
  await click(button("Bảng ngọc cấp 60", view.container), "arcana ring")
  const totals = await waitFor(() => document.querySelector('[role="dialog"][aria-label="Bảng ngọc"]'))
  const gems = [...totals.querySelectorAll(".aov-arcana-card-gem")].map((gem) => gem.getAttribute("aria-label"))
  assert.equal(gems.length, 2)
  assert.ok(
    gems.every((label) => /×10$/.test(label ?? "")),
    gems.join(", "),
  )
  assert.match(totals.textContent ?? "", /Công vật lý\s*\+32/)
  assert.match(totals.textContent ?? "", /Máu tối đa\s*\+750/)
})

test("a stone in a build's arcana card opens the card the build's pieces open, with the way to its page", async () => {
  const view = await render(
    <BuildPieces
      name="Bộ 1"
      draft={holding([{ arcanaId: "r-ad", quantity: 10 }])}
      references={references}
      withArcana
    />,
  )
  await click(button("Bảng ngọc cấp 30", view.container), "arcana ring")
  const card = await waitFor(() => document.querySelector('[role="dialog"][aria-label="Bảng ngọc"]'))
  await click(button("Đỏ III Công vật lý ×10", card), "stone")
  const link = await waitFor(() => document.querySelector<HTMLAnchorElement>('a[href="/arcana?item=r-ad"]'))
  assert.match(link.textContent ?? "", /Đỏ III Công vật lý/)
})

test("what is chosen for a build's arcana page is kept when its screen closes", async () => {
  const changes: BuildDraft["arcana"][] = []
  const draft = holding([{ arcanaId: "r-ad", quantity: 10 }])
  const view = await render(
    <BuildPieces
      name="Bộ 1"
      draft={draft}
      references={references}
      withArcana
      onChange={(to) => changes.push(to(draft).arcana)}
    />,
  )
  await click(button("Đổi bảng ngọc của Bộ 1", view.container), "arcana page")
  await click(await waitFor(() => button("Bớt một viên Đỏ III Công vật lý")), "step down")
  assert.equal(changes.length, 0)
  await click(button("Xong"), "done")
  assert.deepEqual(changes.at(-1), [{ arcanaId: "r-ad", quantity: 9 }])
})
