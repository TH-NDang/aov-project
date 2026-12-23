import assert from "node:assert/strict"
import { test } from "node:test"
import "fake-indexeddb/auto"
import { act } from "react"
import { answerConfirm, button, choose, click, flush, render, type, waitFor } from "./fixtures/dom"
import { heroPageTests } from "./fixtures/hero-page"
import { json } from "./fixtures/network"

const heroes = heroPageTests()

const editor = () => document.querySelector<HTMLElement>('[aria-label="Chỉnh sửa nội dung"]')
const bar = () => document.querySelector<HTMLElement>('[aria-label="Thay đổi chưa xuất bản"]')
const note = () => document.querySelector<HTMLInputElement>('[aria-label="Ghi chú thay đổi"]')!
const field = (label: string) => {
  const name = [...document.querySelectorAll("label")].find((item) => item.textContent?.startsWith(label))
  assert.ok(name, `the field ${label}`)
  return (name.control ?? name.querySelector("input")) as HTMLInputElement
}
const heading = () => document.querySelector("header[data-revision] h2")?.textContent
const pencil = (part: string) => document.querySelector(`button[aria-label^="Chỉnh sửa ${part}"]`)
const rename = async (name: string) => {
  if (!editor()) await click(pencil("Thông tin"), "the pencil")
  await type(field("Tên tướng"), name)
}
const rate = async (value: string) => {
  if (editor()) await click(button("Xong"), "done")
  await click(pencil("Đánh giá"), "the ratings' pencil")
  await type(editor()!.querySelector<HTMLInputElement>('input[type="number"]')!, value)
}
const sent = () => heroes.writes().map(({ method, pathname }) => `${method} ${pathname.replace("/admin/heroes/", "")}`)
const press = async (key: string) => {
  await act(async () =>
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key, ctrlKey: true, bubbles: true })),
  )
  await flush()
}

test("a published hero is edited at once, and nothing is sent before it is asked for", async () => {
  await heroes.openHero("airi")
  assert.equal(bar(), null)

  await rename("Airi mới")

  assert.equal(heading(), "Airi mới")
  assert.match(bar()!.textContent!, /1 phần chưa lưu/)
  assert.deepEqual(sent(), [])
})

test("keeping a draft makes it with the chosen reason and sends every edited part with the note", async () => {
  await heroes.openHero("airi")
  await rename("Airi mới")
  await rate("1.5")

  await choose(document.querySelector<HTMLSelectElement>('[aria-label="Lý do thay đổi"]')!, "GAME_PATCH:new")
  await type(note(), "Theo bản cập nhật")
  await click(button("Lưu nháp"), "save")

  await waitFor(() => /Bản nháp #2/.test(bar()?.textContent ?? ""), "The draft is open")
  assert.deepEqual(sent(), [
    "POST airi/drafts",
    "PUT airi/drafts/airi-2/profile",
    "PUT airi/drafts/airi-2/overview-ratings",
  ])
  const [made, profile, ratings] = heroes.writes().map(({ body }) => body)
  assert.deepEqual([made!.cause, made!.effectiveFromPatchVariantId], ["GAME_PATCH", "new"])
  assert.deepEqual([profile!.changeNote, ratings!.changeNote], ["Theo bản cập nhật", "Theo bản cập nhật"])
  assert.equal(ratings!.survivability, 3)
  assert.equal(editor(), null)
})

test("publishing sends the edits first, then shows the published version without a bar", async () => {
  const page = await heroes.openHero("airi")
  await rename("Airi mới")
  await type(note(), "Sửa tên")

  await click(button("Xuất bản"), "publish")

  await waitFor(() => heroes.state.heroes[0]!.versions[0]!.revision.state === "PUBLISHED" && !bar(), "It is published")
  assert.deepEqual(sent(), ["POST airi/drafts", "PUT airi/drafts/airi-2/profile", "POST airi/drafts/airi-2/publish"])
  assert.equal(heroes.writes()[2]!.body.changeNote, "Sửa tên")
  assert.equal(heroes.content("airi").PROFILE!.translations[0]!.name, "Airi mới")
  assert.equal(page.param("revision"), "airi-2")
})

test("Ctrl Enter publishes, also while a field has the caret", async () => {
  await heroes.openHero("airi")
  await rename("Airi mới")

  await press("Enter")

  await waitFor(() => sent().includes("POST airi/drafts/airi-2/publish") && !bar(), "It is published")
})

test("an edit survives leaving the hero and coming back", async () => {
  const page = await heroes.openHero("airi")
  await rename("Airi mới")

  await page.go("/hero/zuka")
  await waitFor(() => heading() === "zuka", "The other hero opens")
  assert.equal(document.querySelector("[role=alertdialog]"), null)
  await page.go("/hero/airi")

  await waitFor(() => heading() === "Airi mới", "The edit is still there")
  assert.match(bar()!.textContent!, /1 phần chưa lưu/)
  assert.deepEqual(sent(), [])
})

test("undoing one part keeps the edits of the others", async () => {
  await heroes.openHero("airi")
  await rename("Airi mới")
  await rate("1.5")
  assert.match(bar()!.textContent!, /2 phần chưa lưu/)

  await click(button("Hoàn tác phần này"), "undo")

  assert.match(bar()!.textContent!, /1 phần chưa lưu/)
  assert.equal(heading(), "Airi mới")
})

test("dropping the edits puts the published page back and can be undone", async () => {
  const { Toaster } = await import("sonner")
  await render(<Toaster />)
  await heroes.openHero("airi")
  await rename("Airi mới")

  await click(button("Bỏ"), "drop")
  await waitFor(() => heading() === "airi" && !bar(), "The edits are gone")

  await click(await waitFor(() => button("Hoàn tác"), "The way back shows"), "undo")
  await waitFor(() => heading() === "Airi mới", "The edits are back")
})

test("a part the server refuses is named, and its edit stays", async () => {
  await heroes.openHero("airi")
  heroes.state.refuse = ({ method }) => (method === "PUT" ? json({ code: "INVALID_REQUEST" }, 422) : undefined)
  await rename("Airi mới")

  await click(button("Lưu nháp"), "save")

  const alert = await waitFor(() => document.querySelector('[role="alert"]'), "The refusal shows")
  assert.match(alert.textContent!, /^Thông tin: /)
  assert.match(alert.textContent!, /vẫn được giữ trên thiết bị này/)
  assert.equal(heading(), "Airi mới")
  assert.match(bar()!.textContent!, /1 phần chưa lưu/)
})

test("sending again after a refusal goes on in the draft that was already made", async () => {
  await heroes.openHero("airi")
  let refused = false
  heroes.state.refuse = ({ method, pathname }) => {
    if (method !== "PUT" || refused || !pathname.endsWith("/overview-ratings")) return undefined
    refused = true
    return json({ code: "INVALID_REQUEST" }, 422)
  }
  await rename("Airi mới")
  await rate("1.5")
  await click(button("Lưu nháp"), "save")
  await waitFor(() => refused && !button("Lưu nháp")?.disabled, "The first try ends")

  await click(button("Lưu nháp"), "save again")

  await waitFor(() => /Bản nháp #2/.test(bar()?.textContent ?? ""), "The rest is saved")
  assert.deepEqual(sent(), [
    "POST airi/drafts",
    "PUT airi/drafts/airi-2/profile",
    "PUT airi/drafts/airi-2/overview-ratings",
    "PUT airi/drafts/airi-2/overview-ratings",
  ])
})

test("a part someone else saved meanwhile keeps the edit and asks to look at both", async () => {
  await heroes.openHero("tulen")
  await rename("Tulen của tôi")
  const theirs = heroes.state.heroes[1]!.versions[0]!
  theirs.revision = { ...theirs.revision, version: 2 }
  theirs.content.PROFILE = structuredClone(theirs.content.PROFILE)
  theirs.content.PROFILE!.translations[0]!.name = "Tulen của người khác"

  await click(button("Lưu nháp"), "save")

  await waitFor(() => /Cần xem lại bản sửa/.test(bar()!.textContent!), "The bar asks for a look")
  assert.equal(heading(), "Tulen của tôi")
  assert.equal(button("Lưu nháp")!.disabled, true)
  assert.equal(heroes.content("tulen").PROFILE!.translations[0]!.name, "Tulen của người khác")
})

test("a draft with nothing unsaved can be thrown away after a question", async () => {
  await heroes.openHero("tulen")
  assert.match(bar()!.textContent!, /Bản nháp #2/)
  assert.equal(button("Lưu nháp")!.disabled, true)

  await click(button("Hủy bản nháp"), "discard")
  await answerConfirm("Hủy bản nháp")

  await waitFor(() => !bar(), "The draft is gone")
  assert.deepEqual(sent(), ["POST tulen/drafts/tulen-2/discard"])
})

test("a change started from the published page goes into the draft that is already open", async () => {
  const page = await heroes.openHero("tulen", "?revision=tulen-1")

  await rename("Tulen mới")

  assert.equal(page.param("revision"), "tulen-2")
  await click(button("Lưu nháp"), "save")
  await waitFor(() => sent().length === 1, "The part is saved")
  assert.deepEqual(sent(), ["PUT tulen/drafts/tulen-2/profile"])
})

test("without the right to write there is nothing to edit", async () => {
  heroes.state.capabilities = ["catalog:read"]
  await heroes.openHero("airi")

  assert.equal(pencil("Thông tin"), null)
  assert.equal(document.querySelector("[data-edit-on-click]"), null)
})
