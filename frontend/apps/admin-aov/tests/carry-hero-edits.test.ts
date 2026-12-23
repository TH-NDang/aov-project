import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import "fake-indexeddb/auto"
import { draftRepository, type DraftValue } from "../src/app/drafts/draft-store"
import { carryHeroEdits } from "../src/features/publishing/api/send-hero-draft"
import type { HeroWorkingCopy } from "../src/features/publishing/model/hero-working-copy"
import { fixtureContent } from "./fixtures/hero-workspace-data"

const copy = (name: string): HeroWorkingCopy => {
  const content = structuredClone(fixtureContent)
  content.PROFILE!.translations[0]!.name = name
  return { content, notes: {} }
}
const kept = (key: string) =>
  (draftRepository.slot(key).record?.value as unknown as HeroWorkingCopy | undefined)?.content.PROFILE!.translations[0]!
    .name

beforeEach(async () => {
  for (const key of ["published", "draft"]) await draftRepository.remove(key)
})

test("edits made on the published version move to its draft", async () => {
  await carryHeroEdits({ from: "published", to: "draft", base: copy("Airi"), edited: copy("Airi mine"), version: 4 })

  assert.deepEqual([kept("published"), kept("draft")], [undefined, "Airi mine"])
  assert.equal(draftRepository.slot("draft").record?.baseVersion, 4)
  await draftRepository.flush("draft")
})

test("a draft with edits of its own on this device keeps them, and so does the published version", async () => {
  const put = (key: string, name: string) =>
    draftRepository.put(key, copy("Airi") as unknown as DraftValue, copy(name) as unknown as DraftValue, 1)
  put("draft", "Airi in the draft")
  put("published", "Airi mine")

  await carryHeroEdits({ from: "published", to: "draft", base: copy("Airi"), edited: copy("Airi mine"), version: 4 })

  assert.deepEqual([kept("published"), kept("draft")], ["Airi mine", "Airi in the draft"])
  for (const key of ["published", "draft"]) await draftRepository.flush(key)
})
