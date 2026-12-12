import assert from "node:assert/strict"
import { test } from "node:test"
import React, { act, useState } from "react"
import type { Catalog, GameContent, Participant, Reference } from "@aov/community-contracts"
import {
  arcanaColorLocked,
  arcanaLabel,
  arcanaStatus,
  dropEnchantment,
  enchantmentBranches,
  enchantmentStatus,
  pickArcana,
  pickEnchantment,
  pickSecondary,
  lostEnchantments,
  secondaryPlaces,
  stepArcana,
} from "../src/features/esports/model/loadout"
import type { PartSuggestions } from "../src/features/esports/model/suggestions"
import { createWindow, installWindow, waitFor } from "./fixtures/dom"

const stone = (code: string, name: string, color: string, tier = 3): Reference => ({
  id: code,
  code,
  name,
  color,
  tier,
})
const emblem = (code: string, name: string, branchCode: string, tier: number): Reference => ({
  id: code,
  code,
  name,
  branchCode,
  tier,
})
const stones = {
  attack: {
    ...stone("r-ad", "Đỏ III Công vật lý/Xuyên giáp", "RED"),
    statKeys: ["physical-attack", "armor-penetration"],
    stats: [
      { key: "physical-attack", value: 3.2 },
      { key: "armor-penetration", value: 6.4 },
    ],
  },
  crit: { ...stone("r-crit", "Đỏ III Tỉ lệ chí mạng", "RED"), statKeys: ["critical-chance"] },
  health: { ...stone("p-hp", "Tím III Máu tối đa", "PURPLE"), stats: [{ key: "max-health", value: 75 }] },
  armor: stone("g-armor", "Xanh III Giáp", "GREEN"),
  magic: stone("r1-ap", "ĐỎ I CÔNG PHÉP/TỐC ĐÁNH", "RED", 1),
}
const emblems = {
  light1: emblem("light-1", "Sung mãn", "thap-quang-minh", 1),
  light1b: emblem("light-1b", "Thánh châu", "thap-quang-minh", 1),
  light2: emblem("light-2", "Bí quyết", "thap-quang-minh", 2),
  light3: emblem("light-3", "Thần quang", "thap-quang-minh", 3),
  abyss1: emblem("abyss-1", "Ma hỏa", "vuc-hon-mang", 1),
  abyss2: emblem("abyss-2", "Cường công", "vuc-hon-mang", 2),
  abyss3: emblem("abyss-3", "Đấu khí", "vuc-hon-mang", 3),
  forest1: emblem("forest-1", "Ám kích", "rung-nguyen-sinh", 1),
  forest1b: emblem("forest-1b", "Săn mồi", "rung-nguyen-sinh", 1),
  forest2: emblem("forest-2", "Bơm máu", "rung-nguyen-sinh", 2),
}
const catalog: Catalog = {
  heroes: [],
  items: [],
  spells: [],
  arcana: Object.values(stones),
  enchantments: Object.values(emblems),
}
const ids = (entries: { selection: { id?: string | null } }[]) => entries.map((entry) => entry.selection.id)

test("an arcana stone reads as the stats a broadcast prints next to it", () => {
  assert.equal(arcanaLabel("Đỏ III Công vật lý/Xuyên giáp"), "Công vật lý/Xuyên giáp")
  assert.equal(arcanaLabel("ĐỎ I CÔNG PHÉP/TỐC ĐÁNH"), "Công phép/Tốc đánh", "capitals in the catalogue are evened out")
  assert.equal(arcanaLabel("Đỏ III Công Vật lý"), "Công vật lý")
  assert.equal(arcanaLabel("Tím III Máu tối đa"), "Máu tối đa")
  assert.equal(arcanaLabel("Ngọc ghi tay"), "Ngọc ghi tay", "a manual name without the colour prefix is kept")
  assert.equal(arcanaLabel(null), "Chưa rõ loại ngọc")
})

test("one click fills a colour, another kind swaps a whole colour and a split colour is kept", () => {
  let entries = pickArcana([], stones.attack)
  assert.deepEqual(entries, [{ selection: { id: "r-ad", name: stones.attack.name }, color: "RED", count: 10 }])
  assert.equal(arcanaStatus(entries, "UNKNOWN"), "PARTIAL")

  entries = pickArcana(entries, stones.crit)
  assert.deepEqual(ids(entries), ["r-crit"], "a colour held by one kind swaps to the clicked kind")
  assert.equal(entries[0]!.count, 10)

  entries = stepArcana(entries, 0, -4)
  entries = pickArcana(entries, stones.attack)
  assert.deepEqual(
    entries.map((entry) => [entry.selection.id, entry.count]),
    [
      ["r-crit", 6],
      ["r-ad", 4],
    ],
    "a second kind takes the slots that are free",
  )
  assert.equal(arcanaColorLocked(entries, "RED"), true)
  assert.equal(pickArcana(entries, stones.magic), entries, "a full, split colour is not replaced by a click")
  assert.equal(stepArcana(entries, 1, 3)[1]!.count, 4, "a colour never holds more than ten stones")

  entries = stepArcana(entries, 0, -2)
  entries = pickArcana(entries, stones.attack)
  assert.equal(entries[1]!.count, 6, "clicking a stone already on the page tops it up")
  assert.deepEqual(ids(stepArcana(entries, 0, -4)), ["r-ad"], "a stone stepped down to nothing leaves the page")

  const whole = [stones.attack, stones.health, stones.armor].reduce(pickArcana, [] as ReturnType<typeof pickArcana>)
  assert.equal(arcanaStatus(whole, "UNKNOWN"), "KNOWN", "ten of each colour is a whole page")
  assert.equal(arcanaStatus([], "KNOWN"), "UNKNOWN", "an empty page is never claimed as known")
  assert.equal(arcanaStatus([], "NOT_SHOWN"), "NOT_SHOWN")
  const none: ReturnType<typeof pickArcana> = []
  assert.equal(pickArcana(none, { ...stones.attack, color: null }), none, "a stone without a colour cannot be placed")
})

test("emblem picks stay a set the service accepts while it is built", () => {
  let entries = pickEnchantment([], emblems.light1, true)
  entries = pickEnchantment(entries, emblems.light1b, true)
  assert.deepEqual(ids(entries), ["light-1b"], "one main pick per tier")
  entries = pickEnchantment(entries, emblems.light3, true)
  entries = pickEnchantment(entries, emblems.light2, true)
  assert.deepEqual(ids(entries), ["light-1b", "light-2", "light-3"], "main picks are kept in tier order")
  assert.deepEqual(
    ids(pickEnchantment(entries, emblems.light2, true)),
    ["light-1b", "light-3"],
    "a click on a pick removes it",
  )

  assert.equal(
    pickEnchantment(entries, emblems.light1, false),
    entries,
    "a secondary pick cannot sit in the main branch",
  )
  assert.equal(pickEnchantment(entries, emblems.abyss3, false), entries, "a secondary pick is tier I or II")

  assert.equal(
    pickEnchantment(entries, emblems.abyss2, false),
    entries,
    "a secondary tier II waits for the tier I of its branch",
  )
  assert.equal(pickSecondary(entries, emblems.abyss1, 1), entries, "the second place waits for the first")
  entries = pickEnchantment(entries, emblems.abyss1, false)
  entries = pickEnchantment(entries, emblems.abyss2, false)
  assert.deepEqual(ids(entries).slice(3), ["abyss-1", "abyss-2"], "tiers I and II of one branch go together")
  assert.equal(enchantmentStatus(entries, "UNKNOWN"), "KNOWN")
  const abyssSide = entries

  assert.equal(pickEnchantment(entries, emblems.forest2, false), entries, "a tier II of another branch is refused")
  assert.equal(pickSecondary(entries, emblems.forest2, 1), entries, "two tier II never stand together")
  assert.equal(pickSecondary(entries, emblems.abyss2, 0), entries, "the first place takes a tier I alone")
  assert.deepEqual(
    lostEnchantments(entries, emblems.forest1, false),
    [],
    "a tier I of another branch takes the second place, a plain correction",
  )
  const twoBranches = pickEnchantment(entries, emblems.forest1, false)
  assert.deepEqual(ids(twoBranches).slice(3), ["abyss-1", "forest-1"], "tier I of two branches go together")
  assert.equal(enchantmentStatus(twoBranches, "UNKNOWN"), "KNOWN")
  assert.equal(pickSecondary(twoBranches, emblems.forest2, 1), twoBranches, "a tier II goes with its own tier I only")
  assert.deepEqual(
    ids(pickEnchantment(twoBranches, emblems.abyss1, false)).slice(3),
    ["forest-1"],
    "a tier I taken off leaves a tier I of another branch in place",
  )

  assert.deepEqual(
    ids(lostEnchantments(entries, emblems.forest1, false, 0)),
    ["abyss-2"],
    "another branch in the first place throws the old tier II away",
  )
  entries = pickSecondary(entries, emblems.forest1, 0)
  assert.deepEqual(ids(entries).slice(3), ["forest-1"])
  assert.equal(pickSecondary(entries, emblems.forest1b, 1), entries, "two tier I of one branch never stand together")
  entries = pickSecondary(entries, emblems.forest2, 1)
  assert.deepEqual(ids(entries).slice(3), ["forest-1", "forest-2"])
  assert.equal(entries.length, 5)
  assert.deepEqual(
    ids(pickSecondary(entries, emblems.forest1b, 0)).slice(3),
    ["forest-1b", "forest-2"],
    "another tier I of the same branch keeps its tier II",
  )
  assert.deepEqual(lostEnchantments(entries, emblems.forest1b, false, 0), [])
  assert.deepEqual(
    ids(lostEnchantments(entries, emblems.forest1, false)),
    ["forest-2"],
    "taking the tier I off takes its tier II with it",
  )
  assert.deepEqual(ids(pickEnchantment(entries, emblems.forest1, false)).slice(3), [])
  assert.deepEqual(ids(dropEnchantment(entries, entries[4]!)).slice(3), ["forest-1"], "a tier II goes alone")
  assert.deepEqual(ids(pickSecondary(entries, emblems.forest2, 1)).slice(3), ["forest-1"])

  // Older data may hold what the rules do not allow: it is left over and the set is not whole.
  const sameBranchTwice = [...entries.slice(0, 4), { ...entries[3]!, selection: { id: "forest-1b" } }]
  assert.deepEqual(ids(secondaryPlaces(sameBranchTwice).extra), ["forest-1b"])
  assert.equal(enchantmentStatus(sameBranchTwice, "UNKNOWN"), "PARTIAL")

  assert.deepEqual(
    ids(lostEnchantments(entries, emblems.abyss3)),
    ["light-1b", "light-2"],
    "another main branch discards the picks of the other tiers",
  )
  assert.deepEqual(lostEnchantments(entries, emblems.light1), [], "another pick of the same branch discards nothing")
  assert.deepEqual(
    lostEnchantments(pickEnchantment([], emblems.light3, true), emblems.abyss3),
    [],
    "one main emblem for another discards nothing else",
  )
  assert.deepEqual(
    ids(pickEnchantment(abyssSide, emblems.abyss3, true)),
    ["abyss-3"],
    "a new main branch drops the old main picks and its own side picks",
  )
  assert.deepEqual(ids(pickEnchantment(twoBranches, emblems.abyss3, true)), ["abyss-3", "forest-1"])
  const switched = pickEnchantment(entries, emblems.abyss3, true)
  assert.deepEqual(ids(switched), ["abyss-3", "forest-1", "forest-2"], "the side picks of another branch stay")
  assert.equal(enchantmentStatus(switched, "KNOWN"), "PARTIAL")
  assert.deepEqual(enchantmentBranches(catalog.enchantments), ["thap-quang-minh", "vuc-hon-mang", "rung-nguyen-sinh"])
})

async function withDom(
  run: (context: {
    document: Document
    render: (node: React.ReactNode) => Promise<void>
    click: (selector: string) => Promise<void>
  }) => Promise<void>,
) {
  const dom = createWindow("http://localhost:5175/tournaments")
  const window = dom.window
  const values = {
    React,
    window,
    document: window.document,
    navigator: window.navigator,
    HTMLElement: window.HTMLElement,
    HTMLInputElement: window.HTMLInputElement,
    HTMLButtonElement: window.HTMLButtonElement,
    Element: window.Element,
    Node: window.Node,
    NodeFilter: window.NodeFilter,
    DocumentFragment: window.DocumentFragment,
    MutationObserver: window.MutationObserver,
    CustomEvent: window.CustomEvent,
    Event: window.Event,
    CSS: { escape: (value: string) => value },
    getComputedStyle: window.getComputedStyle.bind(window),
    requestAnimationFrame: (callback: FrameRequestCallback) => setTimeout(() => callback(0), 0),
    cancelAnimationFrame: clearTimeout,
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    IS_REACT_ACT_ENVIRONMENT: true,
  }
  let restoreGlobals = () => {}
  restoreGlobals = installWindow(window, values)
  const { createRoot } = await import("react-dom/client")
  const root = createRoot(window.document.getElementById("root")!)
  try {
    await run({
      document: window.document,
      render: async (node) => {
        await act(async () => root.render(node))
      },
      click: async (selector) => {
        const element = window.document.querySelector<HTMLElement>(selector)
        assert.ok(element, `nothing matches ${selector}`)
        await act(async () => element.click())
      },
    })
  } finally {
    await act(async () => root.unmount())
    restoreGlobals()
    window.close()
  }
}

const participant = (lane: Participant["lane"], overrides: Partial<Participant> = {}): Participant => ({
  lane,
  hero: { id: null, name: `Hero ${lane}` },
  spell: { id: null, name: null },
  arcana: { status: "UNKNOWN", entries: [] },
  enchantments: { status: "UNKNOWN", entries: [] },
  equipmentSnapshots: [],
  equipmentEvents: [],
  ...overrides,
})
/** The editors of the emblems and the arcana of one player, their choices in sheets; `latest` is what they wrote. */
async function loadoutOf(
  start: Participant,
  shown: Catalog = catalog,
  suggestions: { enchantments?: PartSuggestions; arcana?: PartSuggestions } = {},
) {
  const { ArcanaEditor } = await import("../src/features/esports/components/game/arcana-editor")
  const { EnchantmentEditor } = await import("../src/features/esports/components/game/enchantment-editor")
  const kept = { latest: start }
  function Host() {
    const [value, setValue] = useState(start)
    const update = (change: (value: Participant) => Participant) => {
      kept.latest = change(kept.latest)
      setValue(kept.latest)
    }
    return (
      <>
        <EnchantmentEditor
          value={value.enchantments}
          catalog={shown}
          suggestions={suggestions.enchantments}
          inline
          onChange={(change) => update((entry) => ({ ...entry, enchantments: change(entry.enchantments) }))}
        />
        <ArcanaEditor
          value={value.arcana}
          catalog={shown}
          suggestions={suggestions.arcana}
          inline
          onChange={(change) => update((entry) => ({ ...entry, arcana: change(entry.arcana) }))}
        />
      </>
    )
  }
  return { kept, Host }
}

const confirmButton = (document: Document, label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')].find(
    (entry) => entry.textContent?.trim() === label,
  )

test("a recorded page shows its level in the game's ring and what it gives in all", async () => {
  await withDom(async ({ document, render }) => {
    const { Host } = await loadoutOf(
      participant("JUNGLE", {
        arcana: {
          status: "PARTIAL",
          entries: [
            { selection: { id: "r-ad", name: stones.attack.name }, color: "RED", count: 10 },
            { selection: { id: "p-hp", name: stones.health.name }, color: "PURPLE", count: 10 },
          ],
        },
      }),
    )
    await render(<Host />)

    const part = document.querySelector('[data-part="arcana"]')!
    assert.ok(part.querySelector('[role="img"][aria-label="Bảng ngọc cấp 60"]'))
    const totals = part.querySelector('[aria-label="Tổng chỉ số ngọc"]')!
    assert.match(totals.textContent ?? "", /Công vật lý\s*\+32/)
    assert.match(totals.textContent ?? "", /Máu tối đa\s*\+750/)
  })
})

test("arcana and emblems are picked on pictures and their status follows what is recorded", async () => {
  await withDom(async ({ document, render, click }) => {
    const { ConfirmDialogHost } = await import("../src/components/confirm-dialog")
    const { kept, Host } = await loadoutOf(participant("JUNGLE"))
    await render(
      <>
        <Host />
        <ConfirmDialogHost />
      </>,
    )
    assert.equal(document.querySelector("select"), null, "no dropdown asks how well the loadout was observed")
    assert.equal(document.querySelector("[data-stone], [data-enchantment]"), null, "no picture is laid out unasked")

    await click('[data-color="RED"]')
    assert.equal(document.querySelector('[data-stone="r1-ap"]'), null, "only tier III stones are offered")
    assert.equal(document.querySelector('[data-stone="p-hp"]'), null, "only the stones of the colour opened")
    assert.equal(document.querySelector('[aria-label="Cấp ngọc"]'), null, "no switch offers a lower tier")
    assert.match(document.querySelector('[data-stone="r-ad"]')!.textContent ?? "", /Công vật lý\/Xuyên giáp/)
    const red = document.querySelector('[aria-label="Chọn ngọc Đỏ"]')!
    assert.deepEqual(
      [...red.querySelectorAll("[data-stone]")].map((tile) => tile.getAttribute("data-stone")),
      ["r-crit", "r-ad"],
      "stones that look alike sit together in the game's order",
    )
    assert.deepEqual(
      [...red.querySelectorAll("p")].map((heading) => heading.textContent),
      ["Tỷ lệ chí mạng", "Công vật lý"],
      "each group is named by the stats its stones share",
    )

    await click('[data-stone="r-ad"]')
    assert.deepEqual(kept.latest.arcana.entries, [
      { selection: { id: "r-ad", name: stones.attack.name }, color: "RED", count: 10 },
    ])
    assert.equal(kept.latest.arcana.status, "PARTIAL")
    assert.equal(document.querySelector("[data-stone]"), null, "a pick closes the colour")
    await click('[data-color="PURPLE"]')
    await click('[data-stone="p-hp"]')
    await click('[data-color="GREEN"]')
    await click('[data-stone="g-armor"]')
    assert.equal(kept.latest.arcana.status, "KNOWN", "three clicks record the usual page")
    assert.match(document.querySelector('[data-part="arcana"] [data-status]')!.textContent ?? "", /Đủ 30\/30/)

    await click('[aria-label="Bớt một viên Công vật lý/Xuyên giáp"]')
    assert.equal(kept.latest.arcana.entries[0]!.count, 9)
    assert.equal(kept.latest.arcana.status, "PARTIAL")
    await click('[aria-label="Bỏ Máu tối đa"]')
    assert.deepEqual(ids(kept.latest.arcana.entries), ["r-ad", "g-armor"])

    await click('[data-place="main-1"]')
    assert.equal(document.querySelector('[data-enchantment="light-3"]'), null, "a place offers its own tier alone")
    await click('[data-enchantment="light-1"]')
    await click('[data-place="main-3"]')
    await click('[data-enchantment="light-3"]')
    assert.deepEqual(ids(kept.latest.enchantments.entries), ["light-1", "light-3"])
    assert.equal(kept.latest.enchantments.status, "PARTIAL")
    await click('[data-place="side-0"]')
    assert.equal(
      document.querySelector('[data-secondary-branch="thap-quang-minh"]'),
      null,
      "the main branch is not offered for the secondary picks",
    )
    assert.equal(document.querySelector('[data-enchantment="abyss-2"]'), null, "no tier II before a tier I")
    await click('[data-secondary-branch="vuc-hon-mang"] [data-enchantment="abyss-1"]')
    assert.deepEqual(
      kept.latest.enchantments.entries.map((entry) => entry.primary),
      [true, true, false],
    )
    assert.equal(document.querySelectorAll('[aria-label="Phù hiệu đã ghi"] [data-filled]').length, 3)
    assert.equal(
      document.querySelectorAll('[aria-label="Phù hiệu đã ghi"] li').length,
      5,
      "the two slots still missing stay visible with a question mark",
    )
    await click('[data-place="side-1"]')
    assert.deepEqual(
      [...document.querySelectorAll("[data-enchantment]")].map((tile) => tile.getAttribute("data-enchantment")),
      ["abyss-2", "forest-1", "forest-1b"],
      "the second place offers the tier II of the first one's branch and tier I of another branch",
    )
    await click('[data-enchantment="forest-1"]')
    assert.deepEqual(ids(kept.latest.enchantments.entries), ["light-1", "light-3", "abyss-1", "forest-1"])
    await click('[data-place="side-1"]')
    await click('[data-enchantment="abyss-2"]')
    assert.deepEqual(
      ids(kept.latest.enchantments.entries),
      ["light-1", "light-3", "abyss-1", "abyss-2"],
      "the second place is corrected without a question",
    )

    // A tier I of another branch in the first place throws the tier II away, so it asks first.
    await click('[data-place="side-0"]')
    await click('[data-enchantment="forest-1"]')
    await waitFor(() => document.querySelector('[role="alertdialog"]'), "the secondary question opens")
    assert.match(document.querySelector('[role="alertdialog"]')?.textContent ?? "", /Ghi Ám kích vào ô phụ/)
    assert.match(document.querySelector('[role="alertdialog"]')?.textContent ?? "", /Cường công/)
    await act(async () => confirmButton(document, "Ghi và bỏ")!.click())
    await waitFor(
      () => ids(kept.latest.enchantments.entries).join() === "light-1,light-3,forest-1",
      "the new first secondary pick is recorded",
    )
    await click('[data-place="side-1"]')
    await click('[data-enchantment="forest-2"]')
    assert.deepEqual(ids(kept.latest.enchantments.entries), ["light-1", "light-3", "forest-1", "forest-2"])

    // Taking the tier I off takes its tier II with it, once asked.
    await click('[aria-label="Bỏ Ám kích"]')
    await waitFor(
      () => /Bỏ Ám kích/.test(document.querySelector('[role="alertdialog"]')?.textContent ?? ""),
      "the question about the tier II opens",
    )
    await act(async () => confirmButton(document, "Bỏ cả hai")!.click())
    await waitFor(
      () => ids(kept.latest.enchantments.entries).join() === "light-1,light-3",
      "both secondary picks are taken off",
    )

    // Another main branch throws recorded picks away, so it asks first.
    await click('[data-place="main-3"]')
    await click('[data-enchantment="abyss-3"]')
    await waitFor(() => document.querySelector('[role="alertdialog"]'), "the main branch question opens")
    assert.match(document.querySelector('[role="alertdialog"]')?.textContent ?? "", /Đổi nhánh chính sang Vực Hỗn Mang/)
    assert.deepEqual(ids(kept.latest.enchantments.entries), ["light-1", "light-3"])
    await act(async () => confirmButton(document, "Đổi nhánh chính")!.click())
    await waitFor(() => ids(kept.latest.enchantments.entries).join() === "abyss-3", "the new main branch is recorded")
    assert.deepEqual(ids(kept.latest.enchantments.entries), ["abyss-3"])

    // "Not shown" is said with its own button and never leaves entries behind.
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>('[data-part="arcana"] button[aria-pressed="false"][title^="Đánh dấu"]')!
        .click(),
    )
    await waitFor(
      () => /2 loại ngọc đã ghi/.test(document.querySelector('[role="alertdialog"]')?.textContent ?? ""),
      "the not-shown question opens",
    )
    assert.match(document.querySelector('[role="alertdialog"]')?.textContent ?? "", /2 loại ngọc đã ghi/)
    await act(async () => confirmButton(document, "Bỏ và đánh dấu")!.click())
    await waitFor(() => kept.latest.arcana.status === "NOT_SHOWN", "the arcana are recorded as not shown")
    assert.equal(kept.latest.arcana.status, "NOT_SHOWN")
    assert.deepEqual(kept.latest.arcana.entries, [])
    assert.match(document.querySelector('[data-part="arcana"]')!.textContent ?? "", /không xem đây là bảng trống/)
    assert.equal(document.querySelector('[data-stone="r-ad"]'), null)
  })
})

test("a lower-tier stone recorded earlier stays listed and can be removed, though it is no longer offered", async () => {
  await withDom(async ({ document, render, click }) => {
    const { kept, Host } = await loadoutOf(
      participant("MID", {
        arcana: {
          status: "PARTIAL",
          entries: [{ selection: { id: "r1-ap", name: stones.magic.name }, color: "RED", count: 2 }],
        },
      }),
    )
    await render(<Host />)
    await click('[data-color="RED"]')
    assert.ok(document.querySelector('[data-stone="r-ad"]'))
    assert.equal(document.querySelector('[data-stone="r1-ap"]'), null, "tier I is not among the choices")
    const earlier = document.querySelector('[aria-label="Ngọc Đỏ đã ghi ngoài cấp III"]')
    assert.match(earlier?.textContent ?? "", /Công phép\/Tốc đánh.*cấp I/)
    await click('[aria-label="Bỏ Công phép/Tốc đánh"]')
    assert.deepEqual(kept.latest.arcana.entries, [])
  })
})

test("recorded stones are listed as the picker groups them, whatever order they were recorded in", async () => {
  await withDom(async ({ document, render }) => {
    const { kept, Host } = await loadoutOf(
      participant("MID", {
        arcana: {
          status: "PARTIAL",
          entries: [
            { selection: { id: "r-ad", name: stones.attack.name }, color: "RED", count: 5 },
            { selection: { id: "r-crit", name: stones.crit.name }, color: "RED", count: 5 },
          ],
        },
      }),
    )
    await render(<Host />)
    const lines = [...document.querySelectorAll('[data-arcana="RED"] li [title]')].map((line) => line.textContent)
    assert.deepEqual(lines, ["Tỉ lệ chí mạng", "Công vật lý/Xuyên giáp"])
    assert.deepEqual(ids(kept.latest.arcana.entries), ["r-ad", "r-crit"], "the record keeps its own order")
    assert.ok(document.querySelector('[data-arcana="RED"] [data-arcana-mark="RED"]'), "the colour shows its mark")
  })
})

test("a full colour lays out no other stone, and stepping one down offers them again", async () => {
  await withDom(async ({ document, render, click }) => {
    const { Host } = await loadoutOf(
      participant("MID", {
        arcana: {
          status: "PARTIAL",
          entries: [{ selection: { id: "r-ad", name: stones.attack.name }, color: "RED", count: 10 }],
        },
      }),
    )
    await render(<Host />)
    assert.equal(document.querySelector('[data-color="RED"]'), null, "a full colour opens nothing")
    assert.ok(document.querySelector('[data-arcana="RED"][data-full]'))
    await click('[aria-label="Bớt một viên Công vật lý/Xuyên giáp"]')
    await click('[data-color="RED"]')
    assert.ok(document.querySelector('[data-stone="r-crit"]'), "with a slot free the other stones are offered")
  })
})

const lanes = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"] as const
const gameContent = (first: Partial<Participant> = {}): GameContent =>
  ({
    seriesId: "s",
    number: 1,
    region: "VN",
    locale: "vi-VN",
    sides: (["BLUE", "RED"] as const).map((side) => ({
      side,
      teamId: side,
      bans: [],
      participants: lanes.map((lane, index) => participant(lane, side === "BLUE" && index === 0 ? first : {})),
    })),
  }) as GameContent

test("rows recorded without a name are removed one at a time, and it is the clicked one that goes", async () => {
  await withDom(async ({ document, render }) => {
    const { kept, Host } = await loadoutOf(
      participant("MID", {
        arcana: {
          status: "PARTIAL",
          entries: [
            { selection: {}, color: "GREEN", count: 2 },
            { selection: {}, color: "GREEN", count: 3 },
          ],
        },
      }),
    )
    const rows = () => [...document.querySelectorAll<HTMLButtonElement>('[aria-label="Bỏ Chưa rõ loại ngọc"]')]
    await render(<Host />)
    assert.equal(rows().length, 2, "older rows without a stone stay listed so they can be taken out")
    await act(async () => rows()[1]!.click())
    assert.deepEqual(
      kept.latest.arcana.entries.map((entry) => entry.count),
      [2],
    )
    await act(async () => rows()[0]!.click())
    assert.deepEqual(kept.latest.arcana.entries, [])
    assert.equal(kept.latest.arcana.status, "UNKNOWN")
  })
})

test("filling from the roster seats a starter before a substitute, never a player who left, and never one twice", async () => {
  const { fillFromRoster } = await import("../src/features/esports/model/line-up")
  type Option = Parameters<typeof fillFromRoster>[1] extends (teamId: string) => (infer T)[] ? T : never
  const blue: Option[] = [
    { id: "sub-mid", name: "Bench", lane: "MID", status: "SUBSTITUTE" },
    { id: "left-top", name: "Gone", lane: "TOP", status: "INACTIVE" },
    { id: "mid", name: "Starter", lane: "MID", status: "ACTIVE" },
    { id: "jungle", name: "Jungler", lane: "JUNGLE" },
  ]
  const roster = (teamId: string): Option[] =>
    teamId === "BLUE" ? blue : [{ id: "red-top", name: "Red", lane: "TOP", status: "ACTIVE" }]
  const seatOf = (content: GameContent, side: number, lane: string) =>
    content.sides[side]!.participants.find((entry) => entry.lane === lane)!.playerId ?? null

  const filled = fillFromRoster(gameContent(), roster)
  assert.equal(seatOf(filled, 0, "MID"), "mid", "a starter before a substitute")
  assert.equal(seatOf(filled, 0, "TOP"), null, "a player who left is not seated")
  assert.equal(seatOf(filled, 0, "JUNGLE"), "jungle")
  assert.equal(seatOf(filled, 1, "TOP"), "red-top")
  assert.deepEqual(fillFromRoster(filled, roster), filled, "nothing more to fill")

  const starterOnTop = gameContent({ playerId: "mid" })
  assert.equal(seatOf(fillFromRoster(starterOnTop, roster), 0, "MID"), "sub-mid", "a seated player is not seated again")
})

test("the five places of the emblems stand at once, and the main one opens tier III of every branch", async () => {
  await withDom(async ({ document, render, click }) => {
    const { kept, Host } = await loadoutOf(participant("MID"))
    await render(<Host />)
    assert.deepEqual(
      [...document.querySelectorAll('[aria-label="Phù hiệu đã ghi"] [data-place]')].map((place) =>
        place.getAttribute("aria-label"),
      ),
      ["Chính III: chưa ghi", "Chính II: chưa ghi", "Chính I: chưa ghi", "Phụ I: chưa ghi", "Phụ II: chọn Phụ I trước"],
    )
    const shown = () =>
      [...document.querySelectorAll("[data-enchantment]")].map((tile) => tile.getAttribute("data-enchantment"))
    assert.deepEqual(shown(), [], "no emblem is laid out before a place is opened")
    await click('[data-place="main-3"]')
    assert.deepEqual(shown(), ["light-3", "abyss-3"], "tier III alone, branch by branch")
    assert.equal(document.querySelector('[aria-pressed="true"][data-enchantment]'), null, "nothing is guessed")

    await click('[data-enchantment="light-3"]')
    assert.deepEqual(ids(kept.latest.enchantments.entries), ["light-3"])
    assert.equal(kept.latest.enchantments.status, "PARTIAL")
    assert.deepEqual(shown(), [], "a pick closes the place")
    await click('[data-place="main-3"]')
    await click('[data-enchantment="abyss-3"]')
    assert.deepEqual(ids(kept.latest.enchantments.entries), ["abyss-3"], "a wrong one is corrected without a question")
    assert.equal(document.querySelector('[data-place="main-3"]')!.getAttribute("aria-label"), "Chính III: Đấu khí")
  })
})

test("suggested emblems and stones are one press away, and a whole set or page replaces what is recorded once asked", async () => {
  const pick = (id: string, games: number, more: Record<string, unknown> = {}) => ({ id, games, ...more })
  const enchantments: PartSuggestions = {
    source: "4 trận của Hero MID",
    part: {
      basis: "HERO",
      games: 4,
      heroes: ["hero"],
      picks: [pick("abyss-3", 3, { primary: true, tier: 3 }), pick("light-1", 2, { primary: false, tier: 1 })],
      combos: [
        {
          games: 3,
          picks: [
            pick("abyss-1", 3, { primary: true, tier: 1 }),
            pick("abyss-2", 3, { primary: true, tier: 2 }),
            pick("abyss-3", 3, { primary: true, tier: 3 }),
            pick("light-2", 3, { primary: false, tier: 2 }),
            pick("forest-2", 3, { primary: false, tier: 2 }),
          ],
        },
        {
          games: 2,
          picks: [
            pick("abyss-1", 2, { primary: true, tier: 1 }),
            pick("abyss-2", 2, { primary: true, tier: 2 }),
            pick("abyss-3", 2, { primary: true, tier: 3 }),
            pick("light-1", 2, { primary: false, tier: 1 }),
            pick("forest-1", 2, { primary: false, tier: 1 }),
          ],
        },
      ],
    },
  }
  const arcana: PartSuggestions = {
    source: "Tướng giống: Violet",
    part: {
      basis: "RELATED",
      games: 3,
      heroes: ["violet"],
      picks: [pick("r-crit", 3, { color: "RED", count: 10 }), pick("r1-ap", 3, { color: "RED", count: 10 })],
      combos: [
        {
          games: 2,
          picks: [
            pick("r-ad", 2, { color: "RED", count: 10 }),
            pick("p-hp", 2, { color: "PURPLE", count: 10 }),
            pick("g-armor", 2, { color: "GREEN", count: 10 }),
          ],
        },
      ],
    },
  }
  await withDom(async ({ document, render, click }) => {
    const { ConfirmDialogHost } = await import("../src/components/confirm-dialog")
    const { kept, Host } = await loadoutOf(participant("MID"), catalog, { enchantments, arcana })
    await render(
      <>
        <Host />
        <ConfirmDialogHost />
      </>,
    )
    const strip = (label: string) => document.querySelector<HTMLElement>(`[aria-label="Gợi ý ${label}"]`)!
    assert.match(strip("phù hiệu").textContent ?? "", /4 trận của Hero MID/)
    assert.deepEqual(
      [...strip("phù hiệu").querySelectorAll("[data-suggested]")].map((tile) => tile.getAttribute("data-suggested")),
      ["abyss-3"],
      "only main emblems of tier III are offered one by one",
    )
    assert.deepEqual(
      [...strip("bảng ngọc").querySelectorAll("[data-suggested]")].map((tile) => tile.getAttribute("data-suggested")),
      ["r-crit"],
      "a stone of a lower tier is never suggested",
    )

    await click('[aria-label="Gợi ý phù hiệu"] [data-suggested="abyss-3"]')
    assert.deepEqual(ids(kept.latest.enchantments.entries), ["abyss-3"])
    await click('[aria-label="Gợi ý bảng ngọc"] [data-suggested="r-crit"]')
    assert.deepEqual(kept.latest.arcana.entries, [
      { selection: { id: "r-crit", name: stones.crit.name }, color: "RED", count: 10 },
    ])

    await act(async () =>
      [...strip("phù hiệu").querySelectorAll("button")]
        .find((entry) => entry.textContent?.startsWith("Cả bộ"))!
        .click(),
    )
    await waitFor(() => document.querySelector('[role="alertdialog"]'), "replacing what is recorded asks first")
    await act(async () => confirmButton(document, "Thay cả bộ")!.click())
    await waitFor(() => kept.latest.enchantments.entries.length === 5, "the whole set is recorded")
    assert.deepEqual(
      ids(kept.latest.enchantments.entries).slice(3),
      ["light-1", "forest-1"],
      "a set with two tier II secondaries is never offered",
    )
    assert.equal(kept.latest.enchantments.status, "KNOWN")
    assert.equal(document.querySelectorAll('[aria-label="Phù hiệu đã ghi"] [data-filled]').length, 5)
    assert.match(strip("phù hiệu").textContent ?? "", /Đã ghi cả bộ/)

    await act(async () =>
      [...strip("bảng ngọc").querySelectorAll("button")]
        .find((entry) => entry.textContent?.startsWith("Cả bảng"))!
        .click(),
    )
    await waitFor(() => document.querySelector('[role="alertdialog"]'), "replacing the page asks first")
    await act(async () => confirmButton(document, "Thay cả bảng")!.click())
    await waitFor(() => kept.latest.arcana.status === "KNOWN", "the whole page is recorded")
    assert.deepEqual(ids(kept.latest.arcana.entries), ["r-ad", "p-hp", "g-armor"])
  })
})

test("a list the game's patch lacks names the later patch it was read from, and one no patch holds says so", async () => {
  const context = {
    region: "VN",
    locale: "vi-VN",
    seasonName: "S3 2026",
    patchCode: "2026-08-26",
    unknown: false,
    includeUnscoped: true,
  }
  await withDom(async ({ document, render }) => {
    const borrowed: Catalog = {
      ...catalog,
      arcana: [],
      resolvedContext: {
        ...context,
        borrowed: [{ kind: "enchantments", patchVariantId: "observed", patchCode: "s3-2026-observed" }],
      },
    }
    const { Host } = await loadoutOf(participant("MID"), borrowed)
    await render(<Host />)
    await act(async () => document.querySelector<HTMLElement>('[data-place="main-3"]')!.click())
    const note = (part: string) =>
      document.querySelector(`[data-part="${part}"] [role="note"]`)?.textContent?.replace(/\s+/g, " ")
    assert.equal(
      note("enchantments"),
      "Danh sách theo mốc s3-2026-observed cùng mùa (patch 2026-08-26 chưa có phù hiệu trên Wiki).",
    )
    assert.ok(document.querySelector('[data-enchantment="light-3"]'), "the borrowed emblems are offered")
    assert.equal(note("arcana"), "Wiki chưa có ngọc cho patch 2026-08-26 hay mốc nào sau nó trong mùa S3 2026.")
  })
  await withDom(async ({ document, render }) => {
    const own: Catalog = { ...catalog, resolvedContext: context }
    const { Host } = await loadoutOf(participant("MID"), own)
    await render(<Host />)
    assert.equal(document.querySelector('[role="note"]'), null, "a catalog of the game's own patch needs no word")
  })
})

test("an emblem a broadcast gives away by a button goes beside the main one, in the slot its branch decides", async () => {
  const orb: Reference = { ...emblem("orb", "Quả cầu băng sương", "thanh-khoi-nguyen", 1), activation: "ACTIVE" }
  const rebirth: Reference = { ...emblem("rebirth", "Chuyển sinh", "thanh-khoi-nguyen", 3), activation: "ACTIVE" }
  const alchemy = emblem("alchemy", "Luyện kim", "thanh-khoi-nguyen", 3)
  const signals: Catalog = { ...catalog, enchantments: [...Object.values(emblems), orb, rebirth, alchemy] }
  const main = (selection: Reference) => ({
    status: "PARTIAL" as const,
    entries: [
      {
        selection: { id: selection.id, name: selection.name },
        primary: true,
        tier: 3,
        branchCode: selection.branchCode ?? undefined,
      },
    ],
  })
  const tile = (document: Document, code: string) => document.querySelector<HTMLElement>(`[data-signal="${code}"]`)!

  await withDom(async ({ document, render, click }) => {
    const { kept, Host } = await loadoutOf(participant("MID", { enchantments: main(emblems.light3) }), signals)
    await render(<Host />)
    assert.deepEqual(
      [...document.querySelectorAll("[data-signal]")].map((entry) => entry.getAttribute("data-signal")),
      ["orb", "rebirth"],
      "only emblems a broadcast shows by themselves are listed",
    )
    assert.match(tile(document, "orb").textContent ?? "", /Nút kích hoạt trên màn hình→ Phụ I/)
    await click('[data-signal="orb"] button')
    assert.deepEqual(
      kept.latest.enchantments.entries.map(({ selection, primary, tier }) => [selection.id, primary, tier]),
      [
        ["light-3", true, 3],
        ["orb", false, 1],
      ],
    )
    assert.equal(kept.latest.enchantments.status, "PARTIAL")
    assert.equal(tile(document, "orb").querySelector("button")!.getAttribute("aria-pressed"), "true")
    await click('[data-signal="orb"] button')
    assert.deepEqual(ids(kept.latest.enchantments.entries), ["light-3"], "a second press takes it back")
  })

  await withDom(async ({ document, render, click }) => {
    const { kept, Host } = await loadoutOf(participant("MID", { enchantments: main(alchemy) }), signals)
    await render(<Host />)
    assert.match(tile(document, "orb").textContent ?? "", /→ Chính I/)
    await click('[data-signal="orb"] button')
    assert.deepEqual(
      kept.latest.enchantments.entries.map(({ selection, primary }) => [selection.id, primary]),
      [
        ["orb", true],
        ["alchemy", true],
      ],
      "the main branch takes it as its own tier I",
    )
  })

  await withDom(async ({ document, render }) => {
    const { kept, Host } = await loadoutOf(participant("MID"), signals)
    await render(<Host />)
    const choices = [...tile(document, "orb").querySelectorAll("button")].map((entry) => entry.textContent)
    assert.deepEqual(choices, ["Chính I", "Phụ I"], "with no main emblem recorded the editor asks")
    assert.match(tile(document, "rebirth").textContent ?? "", /→ Chính III/, "a tier III emblem can only be main")
    await act(async () => [...tile(document, "orb").querySelectorAll("button")][1]!.click())
    assert.deepEqual(
      kept.latest.enchantments.entries.map(({ selection, primary }) => [selection.id, primary]),
      [["orb", false]],
    )
  })
})

test("the cards of a player list every slot of the emblems and lay out the arcana page as the game does", async () => {
  await withDom(async ({ document, render }) => {
    const { ArcanaSeatCard, EnchantmentCard } = await import("../src/features/esports/components/game/loadout-summary")
    await render(
      <>
        <div id="emblems">
          <EnchantmentCard
            loadout={{ status: "PARTIAL", entries: [{ id: "light-3", name: "Thần quang", primary: true, level: 3 }] }}
          />
        </div>
        <div id="stones">
          <ArcanaSeatCard
            loadout={{
              status: "KNOWN",
              entries: [
                { id: "r-ad", name: stones.attack.name, tier: 3, count: 10, color: "RED" },
                { id: "p-hp", name: stones.health.name, tier: 3, count: 10, color: "PURPLE" },
                { id: "g-armor", name: stones.armor.name, tier: 3, count: 10, color: "GREEN" },
              ],
            }}
          />
        </div>
        <div id="hidden">
          <ArcanaSeatCard loadout={{ status: "NOT_SHOWN", entries: [] }} />
        </div>
        <div id="none">
          <ArcanaSeatCard loadout={{ status: "UNKNOWN", entries: [] }} />
        </div>
      </>,
    )
    const slots = [...document.querySelectorAll("#emblems li")]
    assert.equal(slots.length, 5, "three main slots and two secondary ones")
    assert.match(slots[2]!.textContent ?? "", /Chính III.*Thần quang/)
    assert.equal(slots.filter((slot) => /\?.*Chưa ghi/.test(slot.textContent ?? "")).length, 4)
    assert.ok(document.querySelector('#stones [role="img"][aria-label="Bảng ngọc cấp 90"]'))
    assert.deepEqual(
      [...document.querySelectorAll("#stones .aov-arcana-card-gem")].map((gem) => gem.getAttribute("aria-label")),
      [`${stones.attack.name} ×10`, `${stones.health.name} ×10`, `${stones.armor.name} ×10`],
      "each kind once, red then purple then green, with how many of it",
    )
    assert.match(document.querySelector("#hidden")!.textContent ?? "", /Video không hiện bảng ngọc/)
    assert.match(document.querySelector("#none")!.textContent ?? "", /Chưa ghi bảng ngọc/)
  })
})
