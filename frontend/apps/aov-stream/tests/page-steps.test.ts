import assert from "node:assert/strict"
import { test } from "node:test"
import { addsEntry, holdsPlace } from "../src/lib/page-steps.ts"

const page = (pathname: string, search = "") => ({ pathname, search })

test("another page adds an entry to the history", () => {
  assert.equal(addsEntry(page("/competitions"), page("/competitions/aog")), true)
  assert.equal(addsEntry(page("/competitions/aog", "?tab=matches"), page("/competitions/aog/matches/m1")), true)
})

test("another tab of the page in view adds an entry, so Back comes back to the tab before", () => {
  assert.equal(addsEntry(page("/competitions/aog"), page("/competitions/aog", "?tab=matches")), true)
  assert.equal(addsEntry(page("/competitions/aog", "?tab=matches"), page("/competitions/aog", "?tab=stats")), true)
  assert.equal(addsEntry(page("/competitions/aog", "?tab=matches"), page("/competitions/aog")), true)
  assert.equal(addsEntry(page("/competitions/aog"), { search: "?tab=matches" }), true)
  assert.equal(addsEntry(page("/competitions/aog", "?tab=matches"), page("/competitions/aog", "?tab=matches")), false)
})

test("another filter or order of the tab in view takes the place of its entry", () => {
  assert.equal(
    addsEntry(page("/competitions/aog", "?tab=matches"), page("/competitions/aog", "?tab=matches&team=t")),
    false,
  )
  assert.equal(
    addsEntry(page("/competitions/aog", "?tab=stats"), page("/competitions/aog", "?tab=stats&view=teams")),
    false,
  )
  assert.equal(addsEntry(page("/explore", "?q=flash"), page("/explore", "?q=saigon")), false)
})

test("a step that gives only its query stays on the page in view", () => {
  assert.equal(addsEntry(page("/competitions/aog", "?tab=matches"), { search: "?tab=matches&team=t" }), false)
})

test("a post opened over the page adds an entry, so Back closes it", () => {
  assert.equal(addsEntry(page("/"), page("/", "?post=p1")), true)
  assert.equal(addsEntry(page("/", "?post=p1"), page("/", "?post=p2")), true)
  assert.equal(addsEntry(page("/", "?post=p1"), page("/", "?post=p1&sort=new")), false)
  assert.equal(addsEntry(page("/", "?post=p1"), page("/")), false)
})

test("a panel opened over the statistics adds an entry, so Back closes it", () => {
  const stats = (search: string) => page("/competitions/aog", `?tab=stats${search}`)
  assert.equal(addsEntry(stats(""), stats("&hero=rouie")), true)
  assert.equal(addsEntry(stats(""), stats("&view=heroes")), true)
  assert.equal(addsEntry(stats(""), stats("&view=mvps")), true)
  assert.equal(addsEntry(stats(""), stats("&view=tiers")), true)
  assert.equal(addsEntry(stats("&view=heroes&lane=MID"), stats("&hero=rouie")), true)
  assert.equal(addsEntry(stats(""), stats("&view=games")), true)
  assert.equal(addsEntry(stats("&hero=rouie"), stats("&view=found&pick=rouie")), true)
  assert.equal(addsEntry(stats("&view=found&pick=rouie"), stats("&view=games&pick=rouie")), true)
  assert.equal(addsEntry(stats("&hero=rouie"), stats("&view=teams&club=fl")), true)
  assert.equal(addsEntry(stats("&hero=rouie"), stats("&profile=p1&row=hero-rouie")), true)
  assert.equal(addsEntry(stats("&view=teams&club=fl"), stats("&profile=p1")), true)
  assert.equal(addsEntry(page("/competitions/aog", "?tab=matches"), stats("&hero=rouie")), true)
})

test("the games of one link are a page apart from those of another, not from themselves in another order", () => {
  const stats = (search: string) => page("/competitions/aog", `?tab=stats${search}`)
  assert.equal(addsEntry(stats("&view=found&player=p1"), stats("&view=found&player=p1&mvp=1")), true)
  assert.equal(addsEntry(stats("&view=found&player=p1"), stats("&view=found&player=p1&sort=long")), false)
})

test("another hero, player, team or filter beside the page of the statistics in view takes the place of its entry", () => {
  const stats = (search: string) => page("/competitions/aog", `?tab=stats${search}`)
  assert.equal(addsEntry(stats("&hero=rouie"), stats("&hero=tamyn")), false)
  assert.equal(addsEntry(stats("&profile=p1"), stats("&profile=p2")), false)
  assert.equal(addsEntry(stats("&hero=rouie"), stats("&hero=rouie&list=bans")), false)
  assert.equal(addsEntry(stats("&view=games"), stats("&view=games&win=fl")), false)
  assert.equal(addsEntry(stats("&hero=rouie"), stats("")), false)
  assert.equal(addsEntry(stats("&view=heroes"), stats("&view=heroes&lane=MID&by=bans")), false)
  assert.equal(addsEntry(stats("&view=tiers"), stats("&view=tiers&in=GROUP&lane=MID")), false)
  assert.equal(
    addsEntry(page("/competitions/aog", "?tab=matches&hero=rouie"), page("/competitions/aog", "?tab=matches")),
    false,
  )
})

test("an entry holds the part of a page an address leads to, whatever filter or order it had", () => {
  assert.equal(
    holdsPlace("/competitions/aog?tab=stats&view=heroes&order=bans", "/competitions/aog?tab=stats&view=heroes"),
    true,
  )
  assert.equal(holdsPlace("/competitions/aog?tab=stats&in=s1", "/competitions/aog?tab=stats"), true)
  assert.equal(holdsPlace("/competitions/aog?tab=stats&hero=rouie", "/competitions/aog?tab=stats"), false)
  assert.equal(holdsPlace("/competitions/aog?tab=stats&profile=p1", "/competitions/aog?tab=stats"), false)
  assert.equal(holdsPlace("/competitions/aog?tab=stats", "/competitions/apl?tab=stats"), false)
})
