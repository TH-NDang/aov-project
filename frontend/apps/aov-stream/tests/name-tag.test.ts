import assert from "node:assert/strict"
import { test } from "node:test"
import { nameTag } from "../src/lib/name-tag.ts"

test("a short name stands beside the whole one as a tag", () => {
  assert.equal(nameTag("Saigon Phantom", "SGP"), "SGP")
  assert.equal(nameTag("Arena of Valor International Championship 2026", "AIC"), "AIC")
})

test("a tag that only repeats the name is left out", () => {
  assert.equal(nameTag("GAM Esports", "GAM"), null)
  assert.equal(nameTag("Huế", "HUE"), null)
  assert.equal(nameTag("HTiM", "HTIM"), null)
  assert.equal(nameTag("Hydra Esports", null), null)
  assert.equal(nameTag("Hydra Esports", " "), null)
})
