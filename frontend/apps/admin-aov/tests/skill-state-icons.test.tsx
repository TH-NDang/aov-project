import assert from "node:assert/strict"
import { test } from "node:test"
import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { heroWorkingSchema } from "../src/features/publishing/model/hero-working-copy"
import {
  SkillStateIconsEditor,
  SkillStateSwitch,
  ownStateOf,
  skillInState,
} from "../src/features/publishing/components/skills/skill-state-icons"
import { withStateText } from "../src/features/publishing/components/skills/skill-state-row"
import type { Skill, SkillStateIcon } from "@/lib/hero-types"
import { fixtureContent } from "./fixtures/hero-workspace-data"
import { installGlobals, parseHtml } from "./fixtures/dom"

// Source files compile with the classic JSX runtime in tests, as in the other rendering tests.
installGlobals({ React })

const states: SkillStateIcon[] = [
  {
    assetId: null,
    label: "Trên đường",
    translations: [{ locale: "vi-VN", condition: "Đứng trên đường", effect: null }],
  },
  {
    assetId: "brush",
    label: "Bụi cỏ",
    translations: [{ locale: "vi-VN", condition: "Đứng trong bụi", effect: "Làm chậm mục tiêu." }],
  },
]
const skill = (stateIcons: SkillStateIcon[]): Skill => ({
  skillKey: "skill-1-1",
  kind: "ACTIVE",
  formKey: null,
  displayOrder: 1,
  iconAssetId: "own",
  translations: [{ locale: "vi-VN", name: "Chiêu", description: "Mô tả" }],
  effects: [],
  stateIcons,
})
const page = (node: React.ReactNode) =>
  parseHtml(renderToStaticMarkup(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>))

test("writing one text of a state keeps its other text and the other languages", () => {
  const english = withStateText(states[1]!, "en-US", { condition: "In brush" })
  assert.deepEqual(english, [
    { locale: "vi-VN", condition: "Đứng trong bụi", effect: "Làm chậm mục tiêu." },
    { locale: "en-US", condition: "In brush", effect: null },
  ])
  assert.deepEqual(withStateText(states[1]!, "vi-VN", { condition: "Trong bụi" }), [
    { locale: "vi-VN", condition: "Trong bụi", effect: "Làm chậm mục tiêu." },
  ])
})

test("a language left without any text of a state is not stored", () => {
  assert.deepEqual(withStateText(states[0]!, "vi-VN", { condition: null }), [])
  assert.deepEqual(withStateText(states[0]!, "en-US", { effect: null }), states[0]!.translations)
  assert.deepEqual(withStateText({ assetId: "a", label: "A" }, "en-US", { effect: "Slows." }), [
    { locale: "en-US", condition: null, effect: "Slows." },
  ])
})

test("the unsaved copy of a hero keeps the texts of a state and a state without a picture", () => {
  const content = { ...fixtureContent, SKILLS: { skills: [skill(states)], sources: [] } }
  const read = heroWorkingSchema.parse(JSON.parse(JSON.stringify({ content, notes: {} })))
  assert.deepEqual(read.content.SKILLS?.skills[0]?.stateIcons, states)
})

test("a state is edited in the language at hand, with the Vietnamese as a hint where that has nothing", () => {
  const editor = (locale: string) =>
    page(<SkillStateIconsEditor skill={skill(states)} locale={locale} suggestions={[]} onChange={() => {}} />)
  const values = (document: Document) =>
    [...document.querySelectorAll("li")].map((row) =>
      [...row.querySelectorAll("input, textarea")].map((field) => field.getAttribute("value") ?? field.textContent),
    )
  assert.deepEqual(values(editor("vi-VN")), [
    ["Trên đường", "Đứng trên đường", ""],
    ["Bụi cỏ", "Đứng trong bụi", "Làm chậm mục tiêu."],
  ])
  const english = editor("en-US")
  assert.deepEqual(values(english), [
    ["Trên đường", "", ""],
    ["Bụi cỏ", "", ""],
  ])
  assert.equal(
    english.querySelectorAll("li")[1]?.querySelector("textarea")?.getAttribute("placeholder"),
    "Làm chậm mục tiêu.",
  )
})

test("one state at most stands for the ability with its own picture", () => {
  const offers = (stateIcons: SkillStateIcon[]) =>
    page(
      <SkillStateIconsEditor skill={skill(stateIcons)} locale="vi-VN" suggestions={[]} onChange={() => {}} />,
    ).body.textContent!.includes("Đặt tên trạng thái thường")
  assert.equal(offers([]), false)
  assert.equal(offers([states[1]!]), true)
  assert.equal(offers(states), false)
})

test("the switch names the normal state after the one that keeps the picture", () => {
  assert.equal(ownStateOf(states), 0)
  assert.equal(skillInState(skill(states), 0).iconAssetId, "own")
  assert.equal(skillInState(skill(states), 1).iconAssetId, "brush")
  const names = (stateIcons: SkillStateIcon[]) =>
    [
      ...page(<SkillStateSwitch skill={skill(stateIcons)} state={null} onState={() => {}} />).querySelectorAll(
        "button",
      ),
    ].map((button) => button.textContent)
  assert.deepEqual(names(states), ["Trên đường", "Bụi cỏ"])
  assert.deepEqual(names([states[1]!]), ["Thường", "Bụi cỏ"])
})
