import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import type { ProfileContent } from "@aov/community-contracts"
import { answerConfirm, button, choose, click, confirmDialog, flush, type, waitFor } from "./fixtures/dom"
import { json } from "./fixtures/network"
import { profilesPageTests } from "./fixtures/profiles-page"

const profiles = profilesPageTests()

const heading = () => document.querySelector("h1.etp-name")?.textContent
const labelled = <E extends HTMLElement>(label: string) => document.querySelector<E>(`[aria-label="${label}"]`)!
const starting = (label: string) => document.querySelector<HTMLElement>(`[aria-label^="${label}"]`)
const bar = () => document.querySelector<HTMLElement>('[aria-label="Thay đổi chưa xuất bản"]')
const linkOf = (id: string) => document.querySelector<HTMLElement>(`[data-entry="${id}"]`)
const content = (at: number) => profiles.writes()[at]!.body.content as ProfileContent
const sent = () => profiles.writes().map((write) => write.to)
async function open(address: string, name: string, options?: Parameters<typeof profiles.open>[1]) {
  const page = await profiles.open(address, options)
  await waitFor(() => heading() === name, `${name} is open`)
  await flush()
  return page
}
async function press(target: Element | null, key: string, init: KeyboardEventInit = {}) {
  await act(async () => target!.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, ...init })))
  await flush()
}
async function write(fact: string, value: string) {
  await click(starting(`Sửa ${fact.toLowerCase()}`) ?? labelled(`Thêm ${fact.toLowerCase()}`), fact)
  await type(document.querySelector<HTMLInputElement>(`input[aria-label="${fact}"]`)!, value)
}
async function choice(menu: string, item: string) {
  await act(async () =>
    labelled(menu).dispatchEvent(new window.MouseEvent("pointerdown", { bubbles: true, button: 0 })),
  )
  await flush()
  await click(
    [...document.querySelectorAll('[role="menuitem"]')].find((entry) => entry.textContent!.trim() === item),
    item,
  )
}

test("a click on a fact turns it into its field and nothing is sent", async () => {
  await open("/teams", "Team Flash")

  await write("Tên", "Flash")

  assert.equal(heading(), "Flash")
  assert.match(bar()!.textContent!, /Chưa lưu/)
  assert.deepEqual(profiles.writes(), [])
})

test("Escape puts a fact back to what it was", async () => {
  await open("/teams", "Team Flash")
  await write("Tên", "Flash")

  await press(document.activeElement, "Escape")

  assert.equal(heading(), "Team Flash")
  assert.equal(bar(), null)
})

test("a name on Stream is saved to the record and the page, and published, in one step", async () => {
  await open("/teams", "Team Flash")
  await write("Tên", "Flash")

  await click(button("Xuất bản", bar()!))

  await waitFor(() => !bar(), "Everything is saved")
  assert.deepEqual(sent(), [
    "PUT /admin/teams/flash",
    "PUT /admin/pages/page-flash",
    "POST /admin/pages/page-flash/publish",
  ])
  assert.deepEqual(profiles.writes()[0]!.body, {
    version: 7,
    content: { code: "flash", name: "Flash", country: "VN", logoUrl: "https://img.example/flash.png" },
  })
  assert.equal(content(1).name, "Flash")
})

test("a change may be kept as a draft beside what is on Stream", async () => {
  await open("/organizations", "Garena")
  await write("Tên", "Garena VN")

  await click(button("Lưu nháp", bar()!))

  await waitFor(() => !bar(), "The draft is saved")
  assert.deepEqual(sent(), ["PUT /admin/pages/page-garena"])
  assert.equal(content(0).biography, "kept")
})

test("what only the record holds needs nothing published", async () => {
  await open("/players", "FISH")

  await choose(labelled<HTMLSelectElement>("Trạng thái"), "ACTIVE")
  await click(button("Lưu", bar()!))

  await waitFor(() => !bar(), "The record is saved")
  assert.deepEqual(sent(), ["PUT /admin/players/fish"])
})

test("Ctrl Enter saves while a field is still being typed in", async () => {
  await open("/teams?open=page-solyx", "SOLYX")
  await write("Tên viết tắt", "SLX")

  await press(document.activeElement, "Enter", { ctrlKey: true })

  await waitFor(() => !bar(), "It is saved")
  assert.deepEqual(sent(), ["PUT /admin/teams/solyx", "PUT /admin/pages/page-solyx"])
  assert.equal(document.querySelector('input[aria-label="Tên viết tắt"]'), null)
})

test("what a profile lacks leads to where it is filled in", async () => {
  await open("/teams?open=page-solyx", "SOLYX")
  assert.equal(document.querySelector(".pfe-gaps")!.textContent, "Còn thiếu logo, mạng xã hội")

  await click(button("mạng xã hội"))

  assert.equal(document.activeElement, labelled("Dán liên kết kênh"))
})

test("a pasted address becomes a channel named after where it leads", async () => {
  await open("/teams?open=page-solyx", "SOLYX")
  const field = labelled<HTMLInputElement>("Dán liên kết kênh")

  await type(field, "https://www.youtube.com/@solyx")
  await press(field, "Enter")
  await click(button("Lưu nháp", bar()!) ?? button("Lưu", bar()!))

  await waitFor(() => !bar(), "It is saved")
  assert.deepEqual(content(0).links, [
    { url: "https://www.youtube.com/@solyx", label: "YouTube SOLYX", official: false },
  ])
})

test("a profile is not saved with a channel that leads nowhere", async () => {
  await open("/teams", "Team Flash")
  await click(document.querySelector('[data-spot="links"] button'), "the channel")
  const address = [...document.querySelectorAll("label")].find((label) => label.textContent === "Đường dẫn")!
  await type(address.querySelector("input")!, "facebook")

  await click(button("Xuất bản", bar()!))

  assert.deepEqual(profiles.writes(), [])
  assert.ok(bar(), "The change is still there")
})

test("a draft without a source is not published, and its sources open", async () => {
  profiles.state.pages.find((page) => page.id === "page-solyx")!.content!.sources = []
  await open("/teams?open=page-solyx", "SOLYX")

  await click(button("Xuất bản"))

  assert.deepEqual(profiles.writes(), [])
  assert.ok(document.querySelector('[data-spot="sources"] input'), "The form of a source is open")
})

test("a complete draft is published with one click", async () => {
  await open("/teams?open=page-solyx", "SOLYX")

  await click(button("Xuất bản"))

  await waitFor(() => sent().length === 1)
  assert.deepEqual(sent(), ["POST /admin/pages/page-solyx/publish"])
})

test("the line-up of the latest tournament becomes the roster", async () => {
  profiles.state.lineup = [
    { playerId: "fish", name: "Fish", lane: "MID", status: "ACTIVE" },
    { playerId: "myra", name: "Myra", lane: "JUNGLE", status: "SUBSTITUTE" },
  ]
  await open("/teams", "Team Flash")

  await click(await waitFor(() => button("Dùng làm đội hình"), "The line-up is shown"))
  await click(button("Lưu nháp", bar()!))

  await waitFor(() => !bar(), "It is saved")
  assert.deepEqual(
    content(0).roster.map(({ pageId, name, lane, standing }) => [pageId, name, lane, standing]),
    [
      ["page-fish", "Fish", "MID", "ACTIVE"],
      [null, "Myra", "JUNGLE", "SUBSTITUTE"],
    ],
  )
})

test("a part that says nothing opens at its first entry", async () => {
  await open("/teams", "Team Flash")

  await click(button("Lịch sử"))
  await type(document.activeElement as HTMLInputElement, "Thành lập đội")
  await click(button("Lưu nháp", bar()!))

  await waitFor(() => !bar(), "It is saved")
  assert.deepEqual(content(0).history, [{ title: "Thành lập đội" }])
})

test("another profile is not opened over a change without asking", async () => {
  const page = await open("/teams", "Team Flash")
  await write("Tên", "Flash")

  await click(linkOf("solyx"), "the other team")
  await answerConfirm("Ở lại chỉnh sửa")
  assert.equal(page.param("open"), "page-flash")
  assert.equal(heading(), "Flash")

  await click(linkOf("solyx"), "the other team")
  await answerConfirm("Bỏ thay đổi")
  await waitFor(() => heading() === "SOLYX", "The other team is open")
  assert.deepEqual(profiles.writes(), [])
})

test("a refused save keeps the change and says why", async () => {
  profiles.state.refuse = () => json({ code: "CONFLICT", detail: "changed" }, 409)
  await open("/teams", "Team Flash")
  await write("Tên", "Flash")

  await click(button("Xuất bản", bar()!))

  await waitFor(() => document.querySelector('.etp-body > [role="alert"]'), "The reason is shown")
  assert.equal(heading(), "Flash")
  assert.ok(bar())
})

test("a profile is taken off Stream after a question", async () => {
  await open("/organizations", "Garena")

  await choice("Thao tác hồ sơ", "Ngừng xuất bản")
  await waitFor(confirmDialog, "It asks first")
  await answerConfirm("Ngừng xuất bản")

  await waitFor(() => sent().length === 1)
  assert.deepEqual(sent(), ["POST /admin/pages/page-garena/withdraw"])
})

test("a deleted draft leaves the page at the next profile", async () => {
  const page = await open("/teams?open=page-solyx", "SOLYX")

  await choice("Thao tác hồ sơ", "Xóa bản nháp")
  await answerConfirm("Xóa bản nháp")

  await waitFor(() => heading() === "Team Flash", "The first team is open")
  assert.equal(page.param("open"), "page-flash")
})

test("a player may be folded into another profile", async () => {
  await open("/players", "FISH")

  await choice("Thao tác hồ sơ", "Gộp vào hồ sơ khác")

  assert.match((await waitFor(() => document.querySelector('[role="dialog"]'))).textContent!, /Hồ sơ được giữ/)
})
