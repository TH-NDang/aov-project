import assert from "node:assert/strict"
import { test } from "node:test"
import {
  heroContentSectionId,
  heroContentTabs,
} from "../src/features/publishing/components/workspace/hero-content-tabs"

test("a saved hero shows every content part in reading order, a new one has no moments or videos yet", () => {
  assert.deepEqual(heroContentTabs(true), ["overview", "skills", "evaluation", "skins", "media", "moments", "videos"])
  assert.deepEqual(heroContentTabs(false), ["overview", "skills", "evaluation", "skins", "media"])
})

test("each content part has the element id that links and the tab address land on", () => {
  assert.deepEqual(
    heroContentTabs(true).map(heroContentSectionId),
    ["overview", "skills", "evaluation", "skins", "media", "moments", "videos"].map((tab) => `hero-content-${tab}`),
  )
})
