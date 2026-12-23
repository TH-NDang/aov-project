import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { button, click, flush, type, waitFor } from "./fixtures/dom"
import { json } from "./fixtures/network"
import { patchPageTests, recorded } from "./fixtures/patch-page"

const patch = patchPageTests()

const list = () => document.querySelector<HTMLElement>('[aria-label="Tướng trong patch"]')!
const opened = () => document.querySelector<HTMLElement>('[aria-label="Tướng đang mở"]')!
const heading = () => opened()?.querySelector("h2")?.textContent
const groups = () =>
  [...list().querySelectorAll("section")].map((group) => [
    group.getAttribute("aria-label"),
    [...group.querySelectorAll("[data-hero] .type-label")].map((name) => name.textContent),
  ])
const field = (label: string) => {
  const name = [...opened().querySelectorAll("label")].find((item) => item.textContent === label)
  return document.getElementById(name?.htmlFor ?? "") as HTMLTextAreaElement
}
const kind = (label: string) =>
  [...opened().querySelectorAll<HTMLInputElement>("input[type=radio]")].find(
    (radio) => radio.closest("label")?.textContent?.trim() === label,
  )
const press = async (key: string, target: Element = document.body, ctrlKey = false) => {
  await act(async () =>
    target.dispatchEvent(new window.KeyboardEvent("keydown", { key, ctrlKey, bubbles: true, cancelable: true })),
  )
  await flush()
}
const ready = (hero: string) => waitFor(() => heading() === hero && field("Tóm tắt"), `${hero} opens`)

test("heroes are listed under what the patch did to them and the first one is open", async () => {
  await patch.open()

  await ready("Airi")
  assert.deepEqual(groups(), [
    ["Tăng sức mạnh", ["Airi"]],
    ["Giảm sức mạnh", ["Violet"]],
  ])
})

test("one button saves everything about a hero, sends only what changed and opens the next hero", async () => {
  await patch.open()
  await ready("Airi")

  await type(field("Tóm tắt"), "Tăng máu cơ bản")
  await type(field("Lý do của nhà phát triển"), "Airi cần trụ lâu hơn.")
  await click(button("Lưu, sang Violet"), "save")

  await waitFor(() => heading() === "Violet", "The next hero opens at once")
  await waitFor(() => patch.writes().length === 2, "Both parts are written")
  assert.deepEqual(patch.writes(), [
    {
      method: "PUT",
      pathname: "/admin/hero-changes/change-airi",
      body: {
        summaryTranslations: [{ locale: "vi-VN", summary: "Tăng máu cơ bản" }],
        changes: [{ type: "STAT", changeKind: "BUFF", statKey: "HP", unit: "FLAT", oldValue: 3000, newValue: 3200 }],
      },
    },
    {
      method: "PUT",
      pathname: "/admin/hero-changes/change-airi/reasons/vi-VN",
      body: { reason: "Airi cần trụ lâu hơn.", expectedVersion: 0 },
    },
  ])
})

test("another assessment moves the hero to its group once it is saved", async () => {
  await patch.open()
  await ready("Airi")

  await click(kind("Giảm sức mạnh"), "assessment")
  assert.deepEqual(groups()[0], ["Tăng sức mạnh", ["Airi"]], "Nothing moves while it is being edited")
  await click(button("Lưu, sang Violet"), "save")

  await waitFor(() => groups().length === 1, "The hero joins the other group")
  assert.deepEqual(patch.writes(), [
    {
      method: "PUT",
      pathname: "/admin/hero-changes/change-airi/assessment",
      body: { kind: "NERF", expectedVersion: 1 },
    },
  ])
})

test("Ctrl Enter saves while typing, and the arrows move on when nothing is being typed", async () => {
  await patch.open()
  await ready("Airi")

  await type(field("Tóm tắt"), "Tăng máu cơ bản")
  await press("ArrowDown", field("Tóm tắt"))
  assert.equal(heading(), "Airi", "The arrows stay in the text")
  await press("Enter", field("Tóm tắt"), true)
  await waitFor(() => heading() === "Violet", "The next hero opens")
  await press("ArrowUp")
  assert.equal(heading(), "Airi")
})

test("what was typed about a hero is kept while another one is open", async () => {
  await patch.open()
  await ready("Airi")

  await type(field("Tóm tắt"), "Đang viết dở")
  await click(list().querySelector('[data-hero="violet"]'), "other hero")
  await ready("Violet")
  assert.ok(list().querySelector('[data-hero="airi"] [aria-label="Chưa lưu"]'))
  await click(list().querySelector('[data-hero="airi"]'), "first hero")
  await ready("Airi")
  assert.equal(field("Tóm tắt").value, "Đang viết dở")
  await click(button("Bỏ thay đổi"), "drop")
  assert.equal(field("Tóm tắt").value, "Tăng máu")
  assert.equal(patch.writes().length, 0)
})

test("a save that is refused keeps the text, marks the hero and says why", async () => {
  patch.state.refuse = () => json({ code: "HERO_PATCH_CHANGE_CONFLICT", detail: "Changed." }, 409)
  await patch.open()
  await ready("Airi")

  await type(field("Tóm tắt"), "Tăng máu cơ bản")
  await click(button("Lưu, sang Violet"), "save")
  const mark = await waitFor(() => list().querySelector('[data-hero="airi"] [aria-label="Chưa lưu được"]'))
  await click(mark.closest("button"), "marked hero")
  await ready("Airi")
  assert.equal(field("Tóm tắt").value, "Tăng máu cơ bản")
  assert.match(opened().querySelector("[role=alert]")?.textContent ?? "", /Vừa có người sửa tướng này/)

  patch.state.refuse = undefined
  await click(button("Lưu, sang Violet"), "save again")
  await waitFor(() => patch.state.changes[0]?.summary === "Tăng máu cơ bản", "The second save goes through")
})

test("a hero the patch does not hold yet is found by name, written and saved with its label read from the numbers", async () => {
  await patch.open()
  await ready("Airi")

  await click(button("Thêm tướng", list()), "add")
  const search = await waitFor(() => document.querySelector<HTMLInputElement>('input[aria-label="Thêm tướng"]'))
  await type(search, "zuka")
  await click(await waitFor(() => document.querySelector('[role="option"]')), "Zuka")
  await ready("Zuka")
  assert.deepEqual(groups()[0], ["Chưa lưu", ["Zuka"]])

  await type(field("Tóm tắt"), "Giảm hồi chiêu 1")
  await click(button("Chiêu 1: Phi tiêu", opened()) ?? button("Chiêu 1", opened()), "line about skill 1")
  const part = (name: string) => opened().querySelector<HTMLInputElement>(`[aria-label="Dòng 1: ${name}"]`)!
  await type(part("thông số"), "cooldown")
  await type(part("trước"), "10")
  await type(part("sau"), "8")
  await click(button("Lưu, thêm tướng"), "save")

  await waitFor(() => patch.writes().length === 2, "The change and its assessment are written")
  assert.deepEqual(patch.writes()[0], {
    method: "POST",
    pathname: "/admin/patch-variants/new/hero-changes",
    body: {
      heroId: "zuka",
      sourceKind: "PATCH_NOTES",
      fromHeroRevisionId: null,
      toHeroRevisionId: null,
      introducesHero: false,
      summaryTranslations: [{ locale: "vi-VN", summary: "Giảm hồi chiêu 1" }],
      changes: [
        {
          type: "SKILL",
          changeKind: "BUFF",
          skillKey: "skill-1-1",
          fieldKey: "cooldown",
          oldValue: "10",
          newValue: "8",
        },
      ],
    },
  })
  assert.deepEqual(patch.writes()[1]?.body, { kind: "BUFF", expectedVersion: 0 })
  await waitFor(() => document.querySelector('input[aria-label="Thêm tướng"]'), "The next hero can be picked at once")
})

test("a new hero without a summary or a line is not sent and each gap is named beside its field", async () => {
  await patch.open("/game-configuration?hero=zuka")
  await ready("Zuka")

  await click(button("Lưu, thêm tướng"), "save")
  const problems = [...opened().querySelectorAll("[role=alert]")].map((alert) => alert.textContent)
  assert.deepEqual(problems, ["Viết một câu tóm tắt.", "Thêm ít nhất một dòng thay đổi."])
  assert.equal(document.activeElement, field("Tóm tắt"))
  assert.equal(patch.writes().length, 0)
})

test("a patch without a source link asks for one before a hero is saved", async () => {
  patch.state.sources = []
  await patch.open()
  await ready("Airi")

  await type(field("Tóm tắt"), "Tăng máu cơ bản")
  await click(button("Lưu, sang Violet"), "save")
  assert.match(opened().querySelector("[role=alert]")?.textContent ?? "", /Patch chưa có link nguồn/)
  await click(button("Thêm link nguồn", opened()), "add link")
  assert.ok(document.querySelector('[role="dialog"] [aria-label="Link 1: địa chỉ"]'))
  assert.equal(patch.writes().length, 0)
})

test("the Wiki's card beside the form follows what is typed", async () => {
  await patch.open()
  await ready("Airi")

  await type(field("Tóm tắt"), "Tăng máu cơ bản")
  await waitFor(() =>
    document.querySelector('article[aria-label="Airi trên Wiki"]')?.textContent?.includes("Tăng máu cơ bản"),
  )
})

test("readers see the heroes and their cards without anything to edit", async () => {
  await patch.open("/game-configuration", { readOnly: true })

  await waitFor(() => document.querySelector('article[aria-label="Airi trên Wiki"]'))
  assert.equal(document.querySelector("textarea"), null)
  assert.equal(button("Thêm tướng"), undefined)
  assert.equal(button("Sắp xếp tướng"), undefined)
  await press("ArrowDown")
  assert.ok(document.querySelector('article[aria-label="Violet trên Wiki"]'))
})

test("on a phone the list comes first, a hero takes the screen and the next one follows from there", async () => {
  await patch.open("/game-configuration", { phone: true })

  await waitFor(() => groups().length === 2)
  assert.equal(opened(), null)
  await click(list().querySelector('[data-hero="airi"]'), "hero")
  await ready("Airi")
  await click(button("Sang Violet"), "next")
  await ready("Violet")
  await click(button("Các tướng"), "back to the list")
  await waitFor(() => !opened(), "The list is back")
})

test("an editor arranges the heroes and every change set is sent in the new order", async () => {
  await patch.open()
  await ready("Airi")

  await click(button("Sắp xếp tướng"), "order")
  await click(await waitFor(() => button("Đưa Airi xuống")), "move down")
  await click(button("Lưu thứ tự"), "save")
  await waitFor(() => !document.querySelector('[role="dialog"]'), "The dialog closes after saving")
  assert.deepEqual(patch.writes(), [
    {
      method: "PUT",
      pathname: "/admin/patch-variants/new/hero-changes/order",
      body: { changeSetIds: ["change-violet", "change-airi"] },
    },
  ])
})

test("a patch that changed meanwhile asks to reopen the order from the new list", async () => {
  patch.state.refuse = () => json({ code: "HERO_PATCH_CHANGE_CONFLICT", detail: "Changed." }, 409)
  await patch.open()
  await ready("Airi")

  await click(button("Sắp xếp tướng"), "order")
  await click(await waitFor(() => button("Đưa Airi xuống")), "move down")
  await click(button("Lưu thứ tự"), "save")
  const alert = await waitFor(() => document.querySelector('[role="dialog"] [role="alert"]'))
  assert.match(alert.textContent ?? "", /vừa đổi/)
})

test("a form of a hero and the part its forms share say so in the list", async () => {
  patch.state.changes = [recorded("airi", { holderId: "lorion" }), recorded("lorion")]
  await patch.open()
  await ready("Airi")

  assert.match(list().querySelector('[data-hero="airi"]')?.textContent ?? "", /Dạng của Lorion/)
  assert.match(list().querySelector('[data-hero="lorion"]')?.textContent ?? "", /Phần chung của các dạng/)
})
