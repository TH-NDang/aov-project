import assert from "node:assert/strict"
import { test } from "node:test"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import { heroOf, searchShortcuts } from "../src/lib/search-shortcuts.ts"

const hero = (id: string, vi: string, en: string = vi, aliases: string[] = []): EntityReference => ({
  id,
  kind: "hero",
  translations: [
    { locale: "vi-VN", name: vi, aliases, description: "" },
    { locale: "en-US", name: en, aliases: [], description: "" },
  ],
})
const heroes = [hero("raz", "Raz"), hero("nakroth", "Nakroth"), hero("wukong", "Ngộ Không", "Wukong", ["Khỉ"])]

test("a hero is found by its name in either language, or by a name standing whole among other words", () => {
  assert.deepEqual(heroOf(heroes, "raz", "vi-VN"), { id: "raz", name: "Raz" })
  assert.deepEqual(heroOf(heroes, "nakrot", "vi-VN"), { id: "nakroth", name: "Nakroth" })
  assert.deepEqual(heroOf(heroes, "wukong", "vi-VN"), { id: "wukong", name: "Ngộ Không" })
  assert.deepEqual(heroOf(heroes, "ngo khong", "en-US"), { id: "wukong", name: "Wukong" })
  assert.deepEqual(heroOf(heroes, "build raz", "vi-VN"), { id: "raz", name: "Raz" })
  assert.equal(heroOf(heroes, "ra", "vi-VN"), null)
  assert.equal(heroOf(heroes, "razor", "vi-VN"), null)
  assert.equal(heroOf(heroes, "saigon phantom", "vi-VN"), null)
})

test("a search offers the page it asks for, the hero it names and the Wiki's search for words about the game", () => {
  assert.deepEqual(searchShortcuts("lịch thi đấu", heroes, "vi-VN"), [
    { kind: "SCHEDULE", to: "/competitions?tab=schedule", rest: "" },
  ])
  assert.deepEqual(searchShortcuts("raz", heroes, "vi-VN"), [{ kind: "HERO", wiki: "/hero/raz", name: "Raz" }])
  assert.deepEqual(searchShortcuts("build raz", heroes, "vi-VN"), [
    { kind: "HERO", wiki: "/hero/raz", name: "Raz" },
    { kind: "WIKI", wiki: "/hero?q=build%20raz", search: "build raz" },
  ])
  assert.deepEqual(searchShortcuts("items new beta update", heroes, "vi-VN"), [
    { kind: "WIKI", wiki: "/hero?q=items%20new%20beta%20update", search: "items new beta update" },
  ])
  assert.deepEqual(searchShortcuts("talon", heroes, "vi-VN"), [])
})
