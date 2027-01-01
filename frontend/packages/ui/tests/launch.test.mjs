import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import { LAUNCH_DAY } from "../src/lib/launch.ts"

const kept = new Map()
globalThis.localStorage = {
  getItem: (key) => kept.get(key) ?? null,
  setItem: (key, value) => void kept.set(key, value),
}

/** The module as a page loads it anew, with what the browser kept. */
let loads = 0
const visit = () => import(`../src/lib/launch.ts?visit=${++loads}`)

/** A moment of the launch day in Vietnam, `hours` from its first minute. */
const fromLaunch = (hours) => new Date(Date.parse(`${LAUNCH_DAY}T00:00:00+07:00`) + hours * 3_600_000)

beforeEach(() => kept.clear())

test("the launch day begins with the day in Vietnam", async () => {
  const { beforeLaunch } = await visit()
  assert.equal(beforeLaunch(fromLaunch(-0.01)), true)
  assert.equal(beforeLaunch(fromLaunch(0)), false)
})

test("the bar shows until the launch day and goes by itself on it", async (context) => {
  context.mock.timers.enable({ apis: ["Date"], now: fromLaunch(-24) })
  const { betaBar } = await visit()
  assert.equal(betaBar.shows(), true)
  context.mock.timers.setTime(fromLaunch(1).getTime())
  assert.equal(betaBar.shows(), false)
})

test("a closed bar tells the page and stays closed on the next visit", async (context) => {
  context.mock.timers.enable({ apis: ["Date"], now: fromLaunch(-24) })
  const { betaBar } = await visit()
  let told = 0
  betaBar.subscribe(() => told++)
  betaBar.close()
  assert.equal(told, 1)
  assert.equal(betaBar.shows(), false)
  assert.equal((await visit()).betaBar.shows(), false)
})

test("a launch moved to another day shows the bar again", async (context) => {
  context.mock.timers.enable({ apis: ["Date"], now: fromLaunch(-24) })
  kept.set("aov-beta-bar-closed", "2026-12-31")
  assert.equal((await visit()).betaBar.shows(), true)
})
