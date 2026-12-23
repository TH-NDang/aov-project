import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import type { WarehouseMetadata } from "../src/features/warehouse/model/warehouse-types"
import { withWarehouseUi } from "./fixtures/warehouse-ui"

test("order popup compares peers, retains the proposed order on failure and saves only after confirmation", async () => {
  await withWarehouseUi(async ({ document, render, click }) => {
    const { WarehouseOrderPicker } = await import("../src/features/warehouse/components/entry/warehouse-order-picker")
    const original = ["First", "Second", "Third"].map((name) => ({ id: name, name, iconAssetId: null }))
    const calls: string[][] = []
    await render(
      <WarehouseOrderPicker
        label="Thứ tự các hệ"
        items={original}
        onSave={async (ids) => {
          calls.push(ids)
          if (calls.length === 1) throw new Error("A peer has changed. Reload and retry.")
        }}
      />,
    )
    await click("Thứ tự các hệ")
    assert.ok(document.querySelector('[role="dialog"]'))
    assert.equal(calls.length, 0)
    await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Đưa Second lên"]')!.click())
    assert.deepEqual(
      [...document.querySelectorAll("ol li")].map((row) =>
        row.querySelector('[aria-label^="Kéo "]')?.getAttribute("aria-label"),
      ),
      ["Kéo Second", "Kéo First", "Kéo Third"],
    )
    await click("Lưu thứ tự")
    assert.deepEqual(calls[0], ["Second", "First", "Third"])
    assert.ok(document.querySelector('[role="alert"]')?.textContent?.includes("A peer has changed"))
    assert.ok(document.querySelector('[role="dialog"]'))
    await click("Lưu thứ tự")
    assert.equal(document.querySelector('[role="dialog"]'), null)
    assert.deepEqual(
      original.map((item) => item.id),
      ["First", "Second", "Third"],
    )
  })
})

test("a branch of the enchantments keeps the texts its editor does not show", async () => {
  await withWarehouseUi(async ({ document, render, click, tab, name }) => {
    const { GroupEditor } = await import("../src/features/warehouse/components/list/group-editor")
    const branch = {
      code: "forest",
      version: 1,
      displayOrder: 0,
      iconAssetId: null,
      backgroundAssetId: null,
      color: null,
      translations: [{ locale: "vi-VN", name: "Forest", description: "Description", suitability: "Keep legacy value" }],
    }
    const saved: WarehouseMetadata[] = []
    await render(
      <GroupEditor
        kind="enchantments"
        group={branch}
        order={0}
        locale="vi-VN"
        onClose={() => {}}
        onSave={async (value) => void saved.push(value)}
      />,
    )
    // Branches are put in order together, from the menu of the page.
    assert.equal(document.body.textContent!.includes("Thứ tự hiển thị"), false)

    await tab("Bản dịch")
    await name("Deep forest")
    await click("Lưu hệ phù hiệu")

    assert.equal(document.body.textContent!.includes("Vai trò phù hợp"), false)
    assert.deepEqual(saved[0]!.translations, [{ ...branch.translations[0], name: "Deep forest" }])
  })
})

test("descriptions join lines wrapped by the game's text box and keep stat, effect and sentence breaks", async () => {
  const { joinWrappedLines } = await import("../src/features/warehouse/components/entry/warehouse-description")
  assert.equal(
    joinWrappedLines("Sát thương gây ra cho\ntướng địch tăng 3% nhưng\nsát thương phải chịu cũng tăng"),
    "Sát thương gây ra cho tướng địch tăng 3% nhưng sát thương phải chịu cũng tăng",
  )
  const item = "+40 Công vật lý\n+20% Tốc đánh\n\nKích hoạt - Vô hình: lập tức tàng hình.\n(Hồi chiêu: 75 giây)"
  assert.equal(joinWrappedLines(item), item)
  assert.equal(joinWrappedLines("Kết thúc câu.\nmở đầu câu mới"), "Kết thúc câu.\nmở đầu câu mới")
})
