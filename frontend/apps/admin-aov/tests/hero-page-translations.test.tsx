import assert from "node:assert/strict"
import { test } from "node:test"
import "fake-indexeddb/auto"
import { act } from "react"
import { button, click, flush, type, waitFor } from "./fixtures/dom"
import { heroPageTests } from "./fixtures/hero-page"

const heroes = heroPageTests()

const header = () => document.querySelector<HTMLElement>("header[data-reading-locale]")!
const translating = () => document.querySelector('[aria-label="Đối chiếu bản dịch"]')
const target = () => document.querySelector<HTMLButtonElement>('[aria-label="Ngôn ngữ đích"]')!
const field = (label: string) =>
  [...document.querySelectorAll("label")].find((item) => item.textContent === label)!.querySelector("input")!
const keyboardOpen = async (element: Element) => {
  await act(async () => element.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })))
  await flush()
}
const openLanguages = async () => {
  await keyboardOpen(button("Thao tác tướng")!)
  await click(document.querySelector("[data-language-menu-item]"), "the languages")
}
const readIn = async (locale: string) => {
  await openLanguages()
  await click(document.querySelector(`[role="radio"][data-locale="${locale}"]`), locale)
}
const translateInto = async (locale: string) => {
  await keyboardOpen(target())
  await click(document.querySelector(`[role="menuitemradio"][data-locale="${locale}"]`), locale)
}
const focused = () => {
  const { translationField } = document.activeElement?.closest<HTMLElement>("[data-translation-field]")?.dataset ?? {}
  const { translationKey } = document.activeElement?.closest<HTMLElement>("[data-translation-key]")?.dataset ?? {}
  return [translationKey, translationField]
}

test("another language is read from the menu, and what it misses opens as a translation", async () => {
  await heroes.openHero("airi")
  await readIn("en-US")
  assert.deepEqual([header().dataset.readingLocale, /Chưa có/.test(header().dataset.readingStatus!)], ["en-US", true])

  await click(button("Xem 3 mục chưa dịch"), "what is missing")
  await click(button("Dịch phần này: Giới thiệu"), "the tip")

  assert.equal(target().value, "en-US")
  assert.deepEqual(focused(), ["profile", "summary"])
})

test("the pencil of a text shown in another language opens its translation, never the source", async () => {
  await heroes.openHero("airi")
  await readIn("en-US")

  await click(document.querySelector('button[aria-label="Chỉnh sửa Thông tin"]'), "the pencil")

  assert.ok(translating())
  assert.equal(target().value, "en-US")
})

test("translating into one language leaves the reading language and the other languages alone", async () => {
  await heroes.openHero("airi")
  await openLanguages()
  await click(button("Dịch sang Tiếng Anh (Mỹ)"), "translate")
  await type(field("Tên bằng Tiếng Anh (Mỹ)"), "Airi English")
  await translateInto("th-TH")
  await type(field("Tên bằng Tiếng Thái (Thái Lan)"), "Airi Thai")

  assert.equal(header().dataset.readingLocale, "vi-VN")
  const before = structuredClone(heroes.content("airi").PROFILE!)
  await click(button("Lưu nháp"), "save")

  await waitFor(() => heroes.writes().length === 2, "The profile is saved")
  assert.equal(heroes.writes()[0]!.body.cause, "TRANSLATION")
  const { translations, roles } = heroes.content("airi").PROFILE!
  assert.deepEqual([translations[0], roles], [before.translations[0], before.roles])
  assert.deepEqual(
    translations.map(({ locale, name }) => [locale, name]),
    [
      ["vi-VN", "airi"],
      ["en-US", "Airi English"],
      ["th-TH", "Airi Thai"],
    ],
  )
})

test("a link to a translation opens on its language and part, and coming back restores it", async () => {
  const address = "/hero/airi?view=translations&section=SKILLS&target=th-TH&source=vi-VN&readLocale=vi-VN"
  const page = await heroes.open(address)
  await waitFor(translating, "The translation opens")
  assert.equal(target().value, "th-TH")

  await page.go("/hero/zuka")
  await waitFor(() => header()?.closest("[data-open]") && /zuka/.test(header().textContent!), "The other hero opens")
  await page.go(address)

  await waitFor(translating, "The translation opens again")
  assert.deepEqual([target().value, page.param("section")], ["th-TH", "SKILLS"])
})

test("the old translation address keeps the language it asked for", async () => {
  await heroes.open("/hero/airi/translations?locale=en-US")

  await waitFor(translating, "The translation opens")
  assert.deepEqual([target().value, header().dataset.readingLocale], ["en-US", "vi-VN"])
})
