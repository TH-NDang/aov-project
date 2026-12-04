import assert from "node:assert/strict"
import { test } from "node:test"
import { createEntityIndex, type EntityReference } from "@aov/ui/lib/entity-rich-text"
import { click, render, withDom } from "./fixtures/dom"

withDom()

const { MemoryRouter } = await import("react-router")
const { TermCards } = await import("../src/features/terminology/term-cards")

const term = (
  id: string,
  name: string,
  description: string,
  extra: Partial<EntityReference> = {},
): EntityReference => ({
  id,
  kind: "term",
  translations: [{ locale: "vi-VN", name, aliases: [], description }],
  ...extra,
})
const sword: EntityReference = {
  id: "kiem-qa",
  kind: "item",
  translations: [{ locale: "vi-VN", name: "Kiếm QA", aliases: [], description: "" }],
}
const terms = [
  term("toc-chay", "Tốc chạy", "Tướng đi nhanh hay chậm. Giày như <ref=item:kiem-qa>Kiếm QA</ref> cộng thêm."),
  term("bua-do", "Bùa đỏ", "Bùa của quái rừng đỏ.", { inGlossary: false, autoMatch: false }),
  term("chi-mang", "Chí mạng", "x".repeat(400)),
  term("bua-xanh", "Bùa xanh", "Bùa của quái rừng xanh.", { inGlossary: false, autoMatch: false }),
]

async function show(onSelect: (key: string) => void = () => {}, shown = terms) {
  const index = createEntityIndex([...shown, sword], "vi-VN", "vi-VN")
  const view = await render(
    <MemoryRouter>
      <TermCards terms={shown} locale="vi-VN" fallbackLocale="vi-VN" index={index} selected="" onSelect={onSelect} />
    </MemoryRouter>,
  )
  const list = (label: string) =>
    [...view.container.querySelectorAll(`ul[aria-label="${label}"] > li h4`)].map((name) => name.textContent)
  return { container: view.container, list }
}

test("the glossary reads as on the Wiki, short terms first, and translation-only terms follow on their own", async () => {
  const { container, list } = await show()
  assert.deepEqual(
    [...container.querySelectorAll("section h3")].map((title) => title.textContent),
    ["Trên Wiki", "Chỉ dùng khi dịch"],
  )
  assert.deepEqual(list("Thuật ngữ trên Wiki"), ["Tốc chạy", "Chí mạng"])
  assert.deepEqual(list("Thuật ngữ chỉ dùng khi dịch"), ["Bùa đỏ", "Bùa xanh"])
})

test("a reference in a term's explanation shows its name, not its markup", async () => {
  const { container } = await show()
  const card = container.querySelector('ul[aria-label="Thuật ngữ trên Wiki"] article')!
  assert.match(card.textContent!, /Giày như Kiếm QA cộng thêm/)
  assert.doesNotMatch(card.textContent!, /<ref=/)
})

test("a term's pencil opens that term's editor", async () => {
  const opened: string[] = []
  const { container } = await show((key) => opened.push(key))
  await click(container.querySelector<HTMLButtonElement>('button[aria-label="Sửa Bùa xanh"]')!)
  assert.deepEqual(opened, ["term:bua-xanh"])
})

test("translation-only terms all picked by @ say so once, a glossary term picked by @ says so on its card", async () => {
  const picked = [...terms, term("cap-chieu", "Cấp chiêu", "Mỗi cấp.", { autoMatch: false })]
  const { container } = await show(undefined, picked)
  const marks = [...container.querySelectorAll("article")].filter((card) => card.textContent!.includes("Chọn bằng @"))
  assert.deepEqual(
    marks.map((card) => card.querySelector("h4")!.textContent),
    ["Cấp chiêu"],
  )
  assert.match(container.querySelectorAll("section")[1]!.textContent!, /Gắn vào mô tả bằng @/)
})
