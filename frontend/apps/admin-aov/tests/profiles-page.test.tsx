import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { button, choose, click, flush, type, waitFor } from "./fixtures/dom"
import { profile, profilesPageTests } from "./fixtures/profiles-page"

const profiles = profilesPageTests()

const heading = () => document.querySelector("h1.etp-name")?.textContent
const opened = (name: string) => waitFor(() => heading() === name, `${name} is open`)
const listed = () => [...document.querySelectorAll("[data-entry] .type-label")].map((name) => name.textContent)
const linkOf = (name: string) =>
  [...document.querySelectorAll<HTMLElement>("[data-entry]")].find((link) => link.textContent!.includes(name))
const labelled = <E extends HTMLElement>(label: string) => document.querySelector<E>(`[aria-label="${label}"]`)!
const menuItem = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => item.textContent === label)
async function openMenu(trigger: Element | undefined) {
  await act(async () => trigger!.dispatchEvent(new window.MouseEvent("pointerdown", { bubbles: true, button: 0 })))
  await flush()
}

test("a wide page opens the first profile beside the list", async () => {
  const page = await profiles.open()

  await opened("Team Flash")
  assert.equal(page.address(), "/teams?open=page-flash")
})

test("a phone shows the list first and opens nothing by itself", async () => {
  const page = await profiles.open("/teams", { phone: true })

  assert.equal(page.param("open"), null)
  assert.equal(heading(), undefined)
})

test("the people are the players, then those with another work", async () => {
  await profiles.open("/players")

  await waitFor(() => listed().length === 3, "Both kinds are listed")
  assert.deepEqual(listed(), ["FISH", "MYRA", "Coach"])
  assert.deepEqual(
    [...document.querySelectorAll(".pfl-title")].map((title) => title.textContent),
    ["Tuyển thủ", "Huấn luyện, bình luận, sáng tạo"],
  )
})

test("a role narrows the people, and an older link names one role of its group", async () => {
  await profiles.open("/players?role=COACH")

  assert.deepEqual(listed(), ["Coach"])
  assert.ok(profiles.reads().some((path) => /kind=PERSON/.test(path) && /personRole=COACHING/.test(path)))
})

test("the units are the organizations and the circuits", async () => {
  await profiles.open("/organizations")

  assert.deepEqual(listed(), ["Garena", "Arena of Glory"])
  await choose(labelled<HTMLSelectElement>("Loại đơn vị"), "CIRCUIT")
  assert.deepEqual(listed(), ["Arena of Glory"])
})

test("the teams without a logo are asked of their records, those without a channel of their pages", async () => {
  await profiles.open("/teams?show=logo")
  assert.deepEqual(listed(), ["SOLYX"])

  await choose(labelled<HTMLSelectElement>("Còn thiếu gì"), "links")
  await waitFor(() => profiles.reads().some((path) => /missing=LINKS/.test(path)), "The pages are asked")
  await waitFor(() => listed().join() === "SOLYX", "The team without a channel is listed")
})

test("the search is kept in the address with the open profile", async () => {
  const page = await profiles.open("/organizations?open=page-garena")

  await type(labelled<HTMLInputElement>("Tìm hồ sơ"), "glory")

  await waitFor(() => page.param("q") === "glory", "The search is in the address")
  await waitFor(() => listed().join() === "Arena of Glory", "Only what matches stays")
  assert.equal(page.param("open"), "page-garena")
})

test("a player who has no page yet can be given one", async () => {
  const page = await profiles.open("/players?record=myra")

  await waitFor(() => button("Tạo trang"), "The page can be started")
  await click(button("Tạo trang"))

  await opened("MYRA")
  assert.equal(page.address(), "/players?open=page-myra")
  assert.equal(profiles.state.pages.at(-1)?.entityId, "myra")
  assert.equal(linkOf("MYRA")?.getAttribute("aria-current"), "page")
})

test("a profile named by its record opens by its page", async () => {
  const page = await profiles.open("/teams?record=solyx")

  await opened("SOLYX")
  assert.equal(page.address(), "/teams?open=page-solyx")
})

test("the address of a page alone goes to the list that holds it", async () => {
  const page = await profiles.open("/pages/page-coach?tab=roster")

  await opened("Coach")
  assert.equal(page.address(), "/players?tab=roster&open=page-coach")
})

test("a profile opened from a tournament shows the way back to it", async () => {
  await profiles.open("/pages/page-flash", { from: { label: "AIC 2026", to: "/tournaments/aic?step=teams" } })

  await opened("Team Flash")
  const back = document.querySelector<HTMLAnchorElement>(".etp-notice a")
  assert.equal(back?.textContent, "AIC 2026")
  assert.equal(back?.getAttribute("href"), "/tournaments/aic?step=teams")
})

test("a new person is asked for by what they do", async () => {
  await profiles.open("/players")

  await openMenu(button("Thêm"))
  assert.deepEqual(
    [...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent),
    ["Tuyển thủ", "Huấn luyện viên", "Bình luận viên", "Nhà sáng tạo"],
  )
  await click(menuItem("Bình luận viên"))
  assert.match((await waitFor(() => document.querySelector('[role="dialog"]'))).textContent!, /Bình luận viên/)
})

test("a reader finds nothing to add or change", async () => {
  await profiles.open("/teams?open=page-solyx", { readOnly: true })

  await opened("SOLYX")
  assert.equal(button("Thêm"), undefined)
  assert.equal(document.querySelector(".fct-edit, .fct-add, .pfe-gaps"), null)
  assert.equal(button("Xuất bản"), undefined)
})

test("an organization lists the teams it owns, and nothing while it owns none", async () => {
  await profiles.open("/organizations?open=page-garena")
  await opened("Garena")
  assert.doesNotMatch(document.body.textContent!, /Đội chủ quản/)
})

test("a team an organization owns leads to the team", async () => {
  profiles.state.pages.push(profile("page-own", "TEAM", "Garena Team", { organizationId: "page-garena" }))
  await profiles.open("/organizations?open=page-garena")

  const team = await waitFor(() => document.querySelector<HTMLAnchorElement>('.etp-body a[href*="page-own"]'))
  assert.equal(team.getAttribute("href"), "/teams?open=page-own")
})
