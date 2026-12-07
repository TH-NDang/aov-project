import assert from "node:assert/strict"
import { test } from "node:test"
import { addsEntry, trailMemory } from "../src/lib/page-steps.ts"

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

test("the way back to a page goes to the last entry that holds it, however many pages were read since", () => {
  const trail = trailMemory()
  trail.visit(0, "/competitions", true)
  trail.visit(1, "/competitions/aog", true)
  trail.visit(2, "/teams/fl", true)
  trail.visit(3, "/competitions/aog/matches/m1", true)
  assert.equal(trail.back(3, "/competitions/aog"), -2)
  assert.equal(trail.back(3, "/competitions"), -3)
  assert.equal(trail.back(3, "/explore"), null)
})

test("a page opened after going back drops the entries the browser let go; going back keeps them", () => {
  const trail = trailMemory()
  trail.visit(0, "/competitions", true)
  trail.visit(1, "/competitions/aog", true)
  trail.visit(2, "/competitions/aog/matches/m1", true)
  trail.visit(1, "/competitions/aog", false)
  assert.equal(trail.back(3, "/competitions/aog/matches/m1"), -1)
  trail.visit(2, "/teams/fl", true)
  assert.equal(trail.back(3, "/competitions/aog/matches/m1"), null)
  assert.equal(trail.back(2, "/competitions/aog"), -1)
})

test("the pages of a visit outlast a reload, and what does not read is forgotten", () => {
  const trail = trailMemory()
  trail.visit(0, "/competitions/aog", true)
  assert.equal(trailMemory(trail.save()).back(1, "/competitions/aog"), -1)
  assert.equal(trailMemory("not json").back(1, "/competitions/aog"), null)
})
