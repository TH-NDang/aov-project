import assert from "node:assert/strict"
import { test } from "node:test"
import "fake-indexeddb/auto"
import { act } from "react"
import { button, click, flush, type, waitFor } from "./fixtures/dom"
import { heroPageTests } from "./fixtures/hero-page"

const heroes = heroPageTests()

const editor = () => document.querySelector<HTMLElement>('[aria-label="Chỉnh sửa nội dung"]')
const nameField = () =>
  editor()!.querySelector<HTMLInputElement>('input[data-edit-field="name"], [data-edit-field="name"] input')!
const heading = () => document.querySelector("header[data-revision] h2")?.textContent
const focusedField = () => document.activeElement?.closest<HTMLElement>("[data-edit-field]")?.dataset.editField
const review = () => document.querySelector<HTMLElement>('[aria-label="Đối chiếu cảnh báo nguồn"]')
const warnings = () => document.querySelector<HTMLElement>('button[aria-label*="cảnh báo cần đối chiếu"]')

/** A hero whose first skill was imported with a doubtful description, and whose level was never confirmed. */
function leaveWarnings() {
  const content = heroes.content("tulen")
  const skillFlag = { field: "hero.skills[1].description", note: "Ảnh thiếu phần cuối mô tả." }
  const heroReviewFlags = [{ field: "heroLevel", note: "Cần xác nhận cấp tướng." }, skillFlag]
  const passive = content.SKILLS!.skills[0]!
  passive.effects = [{ effectType: "SOURCE_SNAPSHOT", metadata: { heroReviewFlags } }]
  content.SKILLS!.skills.push({
    ...passive,
    skillKey: "skill-1-1",
    displayOrder: 1,
    kind: "ACTIVE",
    translations: [{ locale: "vi-VN", name: "Kiếm khí", description: "Mô tả cần kiểm tra." }],
    effects: [{ effectType: "SOURCE_SNAPSHOT", metadata: { heroReviewFlags, reviewFlags: [skillFlag] } }],
  })
}

test("clicking the title opens the editor with the caret in the title", async () => {
  await heroes.openHero("airi")
  const title = [...document.querySelectorAll("[data-edit-on-click]")].find((text) => text.textContent === "Ninja rồng")

  await click(title, "the title")

  assert.ok(editor())
  assert.equal(focusedField(), "title")
})

test("done closes the editor and keeps the edit for later", async () => {
  await heroes.openHero("airi")
  await click(document.querySelector('button[aria-label="Chỉnh sửa Thông tin"]'), "the pencil")
  await type(nameField(), "Airi mới")

  await click(button("Xong"), "done")

  assert.equal(editor(), null)
  assert.equal(heading(), "Airi mới")
  assert.deepEqual(heroes.writes(), [])
})

test("a link to a part to fix opens that part's editor once", async () => {
  const page = await heroes.openHero(
    "tulen",
    "?revision=tulen-2&view=overview&section=OVERVIEW_RATINGS&fix=OVERVIEW_RATINGS",
  )

  await waitFor(editor, "The editor opens")
  assert.deepEqual([page.param("fix"), page.param("section")], [null, "OVERVIEW_RATINGS"])
  assert.match(document.getElementById("hero-content-overview")!.textContent!, /Đang sửa: Đánh giá/)
})

test("without the right to write, a link to a part to fix leads to that part", async () => {
  heroes.state.capabilities = ["catalog:read"]
  await heroes.openHero("tulen", "?revision=tulen-2&section=OVERVIEW_RATINGS&fix=OVERVIEW_RATINGS")

  await waitFor(() => document.activeElement?.id === "hero-OVERVIEW_RATINGS", "The part takes the focus")
  assert.equal(editor(), null)
})

test("what stops publishing opens the part to complete", async () => {
  heroes.content("tulen").OVERVIEW_RATINGS = null
  await heroes.openHero("tulen")

  await click(button("Xuất bản, còn thiếu 1 mục"), "publish")
  await click(document.querySelector('[aria-label="Điều kiện xuất bản"] li button'), "what is missing")

  assert.match(document.getElementById("hero-content-overview")!.textContent!, /Đang sửa: Đánh giá/)
  assert.deepEqual(heroes.writes(), [])
})

test("an address names the version and the part it shows, and an older version stays read as it was", async () => {
  heroes.content("tulen").PROFILE!.translations[0]!.name = "Tulen nháp"
  const page = await heroes.openHero("tulen", "?revision=tulen-1&tab=media")

  assert.equal(heading(), "tulen")
  assert.deepEqual([page.param("revision"), page.param("tab")], ["tulen-1", "media"])
})

test("a hero with a draft opens on the draft", async () => {
  const page = await heroes.openHero("tulen")

  assert.equal(page.param("revision"), "tulen-2")
})

test("a warning leads to the skill it is about", async () => {
  leaveWarnings()
  const page = await heroes.openHero("tulen")

  await click(warnings(), "the warnings")
  await click(button("Đến Chiêu 1: Kiếm khí"), "the skill's warning")

  await waitFor(() => document.querySelector('[data-review-skill="skill-1-1"] details[open]'), "The skill opens")
  assert.equal(page.param("skill"), "skill-1-1")
})

test("a warning about the hero's numbers opens the window with all of them", async () => {
  leaveWarnings()
  await heroes.openHero("tulen")

  await click(warnings(), "the warnings")
  await click(button("Đến Thuộc tính chiến đấu"), "the level's warning")

  await waitFor(
    () => document.querySelector("[data-attributes-window]")?.textContent?.includes("Giáp"),
    "The numbers open",
  )
})

test("the skill being read and how skills are laid out stay in the address", async () => {
  leaveWarnings()
  const page = await heroes.openHero("tulen")

  await click(document.querySelectorAll('[aria-label="Chọn kỹ năng"] button')[1], "the first skill")
  assert.equal(page.param("skill"), "skill-1-1")
  await click(document.querySelector('[aria-label="Cách hiển thị kỹ năng"] button:nth-child(2)'), "all at once")
  assert.equal(page.param("skillLayout"), "flat")
})

test("a warning marked as checked stays an unsent edit until the draft is kept", async () => {
  leaveWarnings()
  await heroes.openHero("tulen")
  await click(warnings(), "the warnings")
  await click(button("Xử lý cảnh báo"), "check them")
  const sheet = await waitFor(review, "The warnings open beside the skills")

  await click(
    [...sheet.querySelectorAll("li")].find((row) => /Ảnh thiếu/.test(row.textContent!))?.querySelector("button"),
  )
  assert.deepEqual(heroes.writes(), [])
  assert.match(warnings()!.getAttribute("aria-label")!, /^Xem 1 /)
  await click(document.querySelector('[aria-label="Đóng đối chiếu cảnh báo"]'), "close")
  await click(button("Lưu nháp"), "save")

  await waitFor(() => heroes.writes().length === 1 && !editor(), "The skills are saved")
  for (const skill of heroes.content("tulen").SKILLS!.skills) {
    const flags = skill.effects[0]!.metadata!.heroReviewFlags as Record<string, unknown>[]
    assert.equal(flags.find(({ note }) => /Ảnh thiếu/.test(String(note)))?.reviewResolution, "RESOLVED")
  }
})

test("leaving while an edit is not on the device yet asks the browser to stay", async () => {
  await heroes.openHero("airi")
  await click(document.querySelector('button[aria-label="Chỉnh sửa Thông tin"]'), "the pencil")
  await type(nameField(), "Mới")

  // Asked at once: an edit is at risk only until the device has it, half a second later.
  const unload = new window.Event("beforeunload", { cancelable: true })
  await act(async () => window.dispatchEvent(unload))
  await flush()

  assert.equal(unload.defaultPrevented, true)
})
