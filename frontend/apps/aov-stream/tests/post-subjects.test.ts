import assert from "node:assert/strict"
import { test } from "node:test"
import type { EntityReference, RichTextNode } from "@aov/ui/lib/entity-rich-text"
import { markedSubjects, namedInText, withMarked } from "../src/features/community/model/post-subjects.ts"
import { postsAboutPath } from "../src/lib/posts-about.ts"

const hero = "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0"
const team = "1f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0"
const entity = (kind: EntityReference["kind"], id: string): EntityReference => ({ kind, id, translations: [] })
const named = (kind: EntityReference["kind"], id: string, manual: boolean): RichTextNode => ({
  type: "reference",
  entity: entity(kind, id),
  label: id,
  actualLocale: "vi-VN",
  manual,
})

test("a name picked with @ becomes a subject, one found in the text waits to be added", () => {
  const nodes: RichTextNode[] = [
    named("team", team, true),
    { type: "text", text: " và " },
    named("hero", hero, false),
    named("team", team, false),
    named("skill", "x.chieu-1", false),
  ]
  const { chosen, found } = namedInText(nodes)
  assert.deepEqual(
    chosen.map((item) => item.id),
    [team],
  )
  assert.deepEqual(
    found.map((item) => item.id),
    [hero],
  )
})

test("the subjects written in a text are read from its markup, each once", () => {
  const text = `<ref=team:${team}>Box</ref> gặp <ref=term:x>bùa</ref> và lại <ref=team:${team}>BOX</ref>`
  assert.deepEqual(markedSubjects(text), [`team:${team}`])
})

test("a name just picked with @ joins the subjects, one taken off before stays off", () => {
  const before = `Ra mắt <ref=team:${team}>Box</ref>`
  const after = `${before} cùng <ref=hero:${hero}>Lauriel</ref>`
  assert.deepEqual(withMarked([], before, after), [`hero:${hero}`])
  assert.deepEqual(withMarked([`hero:${hero}`], before, after), [`hero:${hero}`])
  assert.deepEqual(withMarked(["mode:a"], after, `${after}!`), ["mode:a"])
})

test("more posts about a subject open the feed narrowed to it", () => {
  assert.equal(postsAboutPath(`hero:${hero}`), `/?about=hero%3A${hero}`)
})
