import assert from "node:assert/strict"
import { test } from "node:test"
import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { heroReviewNotes, SkillSourceDetails } from "../src/features/publishing/components/import/hero-source-details"
import { withGlobals } from "./fixtures/dom"
import { fixtureContent } from "./fixtures/hero-workspace-data"

test("the source of a skill keeps labels that do not fit, and marks them as unchecked", async () => {
  const skill = structuredClone(fixtureContent.SKILLS!.skills[0])
  const note = "Giữ nguyên nhãn ST gốc; không đổi thành hồi chiêu."
  skill.effects = [
    {
      effectType: "SOURCE_SNAPSHOT",
      metadata: {
        cooldown: { seconds: 8 },
        energyCost: { value: 0 },
        levelTable: {
          column_labels: ["Lv 1", "Lv 2"],
          rows: [{ label: "ST gốc", display_values: ["8", "7.6"], review_required: true }],
        },
        reviewFlags: [{ note }],
        heroReviewFlags: [{ status: "unresolved", note }],
      },
    },
  ]
  const html = await withGlobals({ React }, async () => renderToStaticMarkup(<SkillSourceDetails skill={skill} />))
  assert.match(html, /ST gốc/)
  assert.match(html, /7\.6/)
  assert.match(html, /Tiêu hao: 0/)
  assert.match(html, /Cần đối chiếu/)
  assert.deepEqual(heroReviewNotes([skill, skill]), [note])
})
