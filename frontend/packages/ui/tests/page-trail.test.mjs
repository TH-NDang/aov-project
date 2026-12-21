import assert from "node:assert/strict"
import { test } from "node:test"
import { pathOf, standsAt, trailMemory } from "../src/lib/page-trail.ts"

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

test("the way up compares paths, whatever query or fragment the address carries", () => {
  assert.equal(pathOf("/hero?role=mage#top"), "/hero")
  assert.equal(pathOf("/modes"), "/modes")
})

test("a page can be wanted by its whole address, and the entry before the one in view is known", () => {
  const trail = trailMemory()
  trail.visit(0, "/competitions/aog?tab=stats", true)
  trail.visit(1, "/competitions/aog?tab=stats&view=heroes", true)
  trail.visit(2, "/competitions/aog?tab=stats&hero=rouie", true)
  assert.equal(
    trail.back(2, (address) => !address.includes("view=") && address.endsWith("?tab=stats")),
    -2,
  )
  assert.equal(trail.back(2, "/competitions/aog"), -1)
  assert.equal(trail.at(1), "/competitions/aog?tab=stats&view=heroes")
  assert.equal(trail.at(5), null)
})

test("a page stands at an address when its path, its query in any order and its fragment are the same", () => {
  const page = (address) => {
    const url = new URL(address, "https://page.invalid")
    return { pathname: url.pathname, search: url.search, hash: url.hash }
  }
  assert.equal(standsAt(page("/hero"), "/hero"), true)
  assert.equal(standsAt(page("/hero?season=s2&region=vn"), "/hero?region=vn&season=s2"), true)
  assert.equal(standsAt(page("/hero?role=mage"), "/hero"), false)
  assert.equal(standsAt(page("/hero#top"), "/hero"), false)
  assert.equal(standsAt(page("/hero/violet"), "/hero"), false)
})
