import assert from "node:assert/strict"
import { test } from "node:test"
import { validateRichTextSettings, type EntityReference } from "@aov/ui/lib/entity-rich-text"

const settings = (entity: Partial<EntityReference> | { inGlossary: null }) => ({
  schemaVersion: 1 as const,
  autoRecognize: true,
  fallbackLocale: "vi-VN",
  entities: [
    {
      id: "ba-dao",
      kind: "term" as const,
      translations: [{ locale: "vi-VN", name: "Bá đạo", aliases: [], description: "Từ lóng: quá mạnh." }],
      ...entity,
    } as EntityReference,
  ],
})

test("a term the glossary leaves out keeps that choice when Admin saves the settings", () => {
  assert.equal(validateRichTextSettings(settings({ inGlossary: false })).entities[0]!.inGlossary, false)
})

test("a term with no choice stays listed in the glossary", () => {
  assert.equal("inGlossary" in validateRichTextSettings(settings({})).entities[0]!, false)
  assert.equal("inGlossary" in validateRichTextSettings(settings({ inGlossary: null })).entities[0]!, false)
})
