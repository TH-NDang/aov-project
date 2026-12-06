import assert from "node:assert/strict"
import { test } from "node:test"
import { addsEntry, nameMemory, pageName } from "../src/lib/page-steps.ts"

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

test("a page is named by what stands before the name of the site", () => {
  assert.equal(pageName("Giải đấu — AOV Stream", "Bảng tin"), "Giải đấu")
  assert.equal(pageName("SGP 4–2 BOX — AOG — AOV Stream", "Bảng tin"), "SGP 4–2 BOX — AOG")
  assert.equal(pageName("A page of its own", "Bảng tin"), "A page of its own")
})

test("the feed, whose title is the site's own, takes the name it is given", () => {
  assert.equal(pageName("AOV Stream", "Feed"), "Feed")
  assert.equal(pageName("AOV Stream — Tin mới về Liên Quân", "Bảng tin"), "Bảng tin")
})

test("a page with no title has no name", () => {
  assert.equal(pageName("", "Bảng tin"), null)
  assert.equal(pageName("   ", "Bảng tin"), null)
})

test("names are kept by the place of their entry, the last name written winning", () => {
  const memory = nameMemory()
  memory.remember(0, "Bảng tin")
  memory.remember(1, "Giải đấu")
  memory.remember(1, "AOG Mùa Đông 2026")
  assert.equal(memory.recall(0), "Bảng tin")
  assert.equal(memory.recall(1), "AOG Mùa Đông 2026")
  assert.equal(memory.recall(2), null)
})

test("names come back from what was saved, and what cannot be read is left out", () => {
  const first = nameMemory()
  first.remember(3, "Giải đấu")
  assert.equal(nameMemory(first.save()).recall(3), "Giải đấu")
  assert.equal(nameMemory("not json").recall(3), null)
  assert.equal(nameMemory('{"3":"Giải đấu"}').recall(3), null)
  assert.equal(nameMemory('[[3,"Giải đấu"],["4",5]]').recall(3), "Giải đấu")
  assert.equal(nameMemory(null).recall(0), null)
})

test("only the names of the last eighty entries are kept", () => {
  const memory = nameMemory()
  for (let index = 0; index < 90; index++) memory.remember(index, `Page ${index}`)
  assert.equal(memory.recall(9), null)
  assert.equal(memory.recall(10), "Page 10")
  assert.equal(memory.recall(89), "Page 89")
})
