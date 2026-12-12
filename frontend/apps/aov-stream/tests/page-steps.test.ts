import assert from "node:assert/strict"
import { test } from "node:test"
import { addsEntry } from "../src/lib/page-steps.ts"

const page = (pathname: string, search = "") => ({ pathname, search })

test("another page adds an entry to the history", () => {
  assert.equal(addsEntry(page("/competitions"), page("/competitions/aog")), true)
  assert.equal(addsEntry(page("/competitions/aog", "?tab=matches"), page("/competitions/aog/matches/m1")), true)
})

test("another tab, filter or order of the page in view takes the place of its entry", () => {
  assert.equal(addsEntry(page("/competitions/aog"), page("/competitions/aog", "?tab=matches")), false)
  assert.equal(
    addsEntry(page("/competitions/aog", "?tab=stats"), page("/competitions/aog", "?tab=stats&view=teams")),
    false,
  )
  assert.equal(addsEntry(page("/competitions/aog", "?tab=matches"), page("/competitions/aog")), false)
  assert.equal(addsEntry(page("/explore", "?q=flash"), page("/explore", "?q=saigon")), false)
})

test("a step that gives only its query stays on the page in view", () => {
  assert.equal(addsEntry(page("/competitions/aog"), { search: "?tab=matches" }), false)
  assert.equal(addsEntry(page("/competitions/aog", "?tab=matches"), {}), false)
})

test("a post opened over the page adds an entry, so Back closes it", () => {
  assert.equal(addsEntry(page("/"), page("/", "?post=p1")), true)
  assert.equal(addsEntry(page("/", "?post=p1"), page("/", "?post=p2")), true)
  assert.equal(addsEntry(page("/", "?post=p1"), page("/", "?post=p1&sort=new")), false)
  assert.equal(addsEntry(page("/", "?post=p1"), page("/")), false)
})
