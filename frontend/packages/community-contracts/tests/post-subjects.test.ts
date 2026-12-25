import assert from "node:assert/strict"
import { test } from "node:test"
import { postSubjectKey, readPostSubject, readPostSubjects } from "../src/post-subjects.ts"

const id = "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0"

test("a subject reads back as the key it was written with", () => {
  assert.deepEqual(readPostSubject(`team:${id}`), { kind: "team", id })
  assert.equal(postSubjectKey({ kind: "hero", id }), `hero:${id}`)
})

test("a key of an unknown kind or without an id is no subject", () => {
  for (const key of [`planet:${id}`, "hero:abc", `:${id}`, "hero", ""]) assert.equal(readPostSubject(key), null, key)
})

test("a post's subjects keep their order and drop what the app cannot tell", () => {
  assert.deepEqual(readPostSubjects([`item:${id}`, `mode:${id}`, "term:x", `person:${id}`]), [
    { kind: "item", id },
    { kind: "person", id },
  ])
  assert.deepEqual(readPostSubjects(undefined), [])
})
