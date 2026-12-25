import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import type { WarehouseRevision } from "../src/features/warehouse/model/warehouse-types"
import { withWarehouseUi, fixtureRevision } from "./fixtures/warehouse-ui"
import { waitFor } from "./fixtures/dom"

test("the removal of an archived spell is recorded only with its patch and its source", async () => {
  await withWarehouseUi(async ({ document, render, click }) => {
    const { SpellRemovalHistory } = await import("../src/features/warehouse/components/spells/spell-removal-history")
    await render(
      <SpellRemovalHistory id="legacy" revisionId="legacy-revision" rulesetId="standard" published canPublish />,
    )
    await click("Thêm mốc loại bỏ")
    const recordButton = [...document.querySelectorAll<HTMLButtonElement>("button")].find(
      (button) => button.textContent?.trim() === "Ghi nhận lịch sử",
    )!
    assert.equal(recordButton.disabled, true)
    await act(async () => {
      const patch = document.querySelector<HTMLSelectElement>('[aria-label="Patch loại bỏ"]')!
      patch.value = "patch-fixture"
      patch.dispatchEvent(new window.Event("change", { bubbles: true }))
      const source = [...document.querySelectorAll("label")]
        .find((label) => label.textContent?.trim() === "Liên kết nguồn xác nhận")!
        .querySelector("input")!
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(
        source,
        "https://example.com/evidence",
      )
      source.dispatchEvent(new window.Event("input", { bubbles: true }))
    })
    assert.equal(recordButton.disabled, false)
    await click("Ghi nhận lịch sử")
    await waitFor(() => document.body.textContent?.includes("Đã loại bỏ: 2026-10-15"), "The removal is recorded")
    assert.equal(document.querySelector('a[href="https://example.com/evidence"]')?.getAttribute("rel"), "noreferrer")
  })
})

test("patch history can compare published unscoped baselines without offering drafts, future or archived spells", async () => {
  await withWarehouseUi(
    async ({ document, client, render }) => {
      const { WarehouseChangeHistory } =
        await import("../src/features/warehouse/components/history/warehouse-change-history")
      const baseline = {
        ...fixtureRevision("baseline"),
        id: "baseline",
        ownerId: "spell",
        code: "spell",
        state: "PUBLISHED" as const,
        archived: false,
      }
      const revisions: WarehouseRevision[] = [
        baseline,
        { ...baseline, id: "correction", cause: "CONTENT_CORRECTION", sourceRevisionId: "baseline", revisionNo: 2 },
        { ...baseline, id: "draft", state: "DRAFT" },
        { ...baseline, id: "archived", archived: true },
        { ...baseline, id: "another-ruleset", rulesetId: "regional" },
        { ...baseline, id: "earlier", cause: "GAME_PATCH", effectiveFromPatchVariantId: "earlier-patch" },
        { ...baseline, id: "target", cause: "GAME_PATCH", effectiveFromPatchVariantId: "patch-fixture" },
        { ...baseline, id: "future", cause: "GAME_PATCH", effectiveFromPatchVariantId: "future-patch" },
      ]
      client.setQueryDefaults(["warehouse", "history"], { staleTime: Infinity })
      client.setQueryDefaults(["publication-overview"], { staleTime: Infinity })
      client.setQueryData(["warehouse", "history", "spells", "spell"], revisions)
      client.setQueryData(["warehouse", "changes", "spells", "standard", "vi-VN"], [])
      client.setQueryData(["publication-overview"], {
        seasons: [],
        variants: [
          { id: "earlier-patch", patchCode: "Trước", rulesetId: "standard", rulesetOrdinal: 1, status: "PUBLISHED" },
          { id: "patch-fixture", patchCode: "Hiện tại", rulesetId: "standard", rulesetOrdinal: 2, status: "PUBLISHED" },
          { id: "future-patch", patchCode: "Sau", rulesetId: "standard", rulesetOrdinal: 3, status: "PUBLISHED" },
        ],
      })
      await render(<WarehouseChangeHistory kind="spells" entryId="spell" rulesetId="standard" locale="vi-VN" />)
      // One timeline node per patch, newest first; versions without a patch come last.
      const nodes = [...document.querySelectorAll<HTMLElement>('[aria-label="Dòng thời gian theo patch"] > li')]
      assert.deepEqual(
        nodes.map((node) => node.querySelector("p")?.textContent),
        ["Sau", "Hiện tại", "Trước", "Chưa rõ patch"],
      )
      const current = nodes.find((node) => node.textContent?.includes("Hiện tại"))!
      await act(async () =>
        [...current.querySelectorAll("button")]
          .find((button) => button.textContent?.includes("Ghi nhận thay đổi"))!
          .click(),
      )
      assert.equal(document.querySelector<HTMLSelectElement>('[aria-label="Bản dữ liệu đã xuất bản"]')?.value, "target")
      const choose = async (label: string, value: string) =>
        act(async () => {
          const select = document.querySelector<HTMLSelectElement>(`[aria-label="${label}"]`)!
          select.value = value
          select.dispatchEvent(new window.Event("change", { bubbles: true }))
        })
      await choose("Bản dữ liệu đã xuất bản", "target")
      const options = () => [
        ...document.querySelectorAll<HTMLOptionElement>('[aria-label="Bản trước để đối chiếu"] option'),
      ]
      assert.deepEqual(
        options().map((option) => option.value),
        ["", "baseline", "correction", "earlier"],
      )
      assert.match(
        options().find((option) => option.value === "baseline")?.textContent ?? "",
        /v1: Nhập dữ liệu, chưa rõ patch/,
      )

      await choose("Bản dữ liệu đã xuất bản", "baseline")
      assert.equal(
        options().some((option) => option.value === "baseline"),
        false,
      )
    },
    ["spell:write", "spell:publish", "patch:write"],
  )
})
