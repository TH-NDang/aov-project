import assert from "node:assert/strict"
import { test } from "node:test"
import type { DocumentView, GameContent } from "@aov/community-contracts"
import { gameNeeds } from "../src/features/esports/model/game-needs"
import { recordingProgress } from "../src/features/esports/model/recording-progress"
import { completeGame, game, seat } from "./fixtures/match-records"

const needsOf = (entry: DocumentView<GameContent>, year = 2026) => gameNeeds(recordingProgress(entry, year))
const withoutSpell = seat(completeGame(1, "a"), "RED", "TOP", { spell: { id: null, name: null } })

test("a game names each part it lacks with how much of it is there", () => {
  const spell = needsOf(withoutSpell).find(({ step }) => step.id === "spells")

  assert.deepEqual([spell?.label, spell?.count, spell?.required], ["Phụ trợ", "9/10", true])
})

test("a part that is welcome and not needed is told apart", () => {
  const arcana = needsOf(withoutSpell).find(({ step }) => step.id === "arcana")

  assert.equal(arcana?.required, false)
})

test("before the line-ups are known only the bans and the heroes are asked for", () => {
  const steps = needsOf(game(1)).map(({ step }) => step.target)

  assert.ok(steps.length > 0)
  assert.deepEqual([...new Set(steps)], ["draft"])
})

test("parts the period of the tournament does not record are not asked for", () => {
  const steps = needsOf(withoutSpell, 2019).map(({ step }) => step.id)

  assert.ok(!steps.some((id) => ["spells", "enchantments", "arcana", "items"].includes(id)))
})
