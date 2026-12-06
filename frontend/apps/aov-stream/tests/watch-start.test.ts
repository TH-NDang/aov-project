import assert from "node:assert/strict"
import { test } from "node:test"
import type { WatchStop } from "../src/lib/watch-memory.ts"
import { readWatch, targetOf } from "../src/lib/watch-routes.ts"
import { openingOf } from "../src/lib/watch-start.ts"
import { CLOSED } from "../src/lib/watch-store.ts"
import { storyOf } from "../src/lib/watch-story.ts"
import type { WatchMatch } from "../src/lib/watch-types.ts"
import { BRU_EA, FPL_1S, HKA_LIT, matchOf, SGP_BME, UNTIMED, viewAt, watchMatch } from "./fixtures/watch.ts"

const sgp = watchMatch(SGP_BME, 7)
const bru = watchMatch(BRU_EA, 7)
const fpl = watchMatch(FPL_1S, 5)
const hka = watchMatch(HKA_LIT, 5)

const stopAt = (second: number, known: Partial<WatchStop> = {}, match: WatchMatch = sgp): WatchStop => ({
  video: match.story.videos[0]!,
  second,
  length: "whole",
  reached: 3000,
  done: false,
  ...known,
})
const shared = (search: string, match: WatchMatch = sgp) => ({ address: targetOf(match, readWatch(search), "whole") })

type Opening = Parameters<typeof openingOf>[1]
const BASE: Opening = { view: CLOSED, stop: null, address: null, asked: undefined, kept: "whole" }
/** The second the video stands at as the page opens, and the length it is in. */
const opening = (match: WatchMatch, now: Partial<Opening> = {}) => {
  const found = openingOf(match, { ...BASE, ...now })
  return found && [found.target.second, found.length]
}

test("a first visit begins the match in the length chosen last", () => {
  assert.deepEqual(opening(sgp), [662, "whole"])
  assert.deepEqual(opening(sgp, { kept: "games" }), [1541, "games"])
  assert.deepEqual(opening(sgp, { kept: "all" }), [662, "all"])
})

test("a length the match is not offered in gives way to the whole match", () => {
  assert.deepEqual(opening(bru, { kept: "games" }), [31139, "whole"])
})

test("who stopped part way goes on there", () => {
  assert.deepEqual(opening(sgp, { stop: stopAt(6208) }), [6208, "whole"])
})

test("who stopped in a break goes on with the next game, as the length begins it", () => {
  assert.deepEqual(opening(sgp, { kept: "games", stop: stopAt(4900, { length: "games" }) }), [5870, "games"])
})

test("who watched the short cut part way goes on with it", () => {
  assert.deepEqual(opening(sgp, { stop: stopAt(6240, { length: "quick" }) }), [6240, "quick"])
})

test("who saw the end, or left in the first seconds, begins again", () => {
  assert.deepEqual(opening(sgp, { stop: stopAt(12300, { done: true }) }), [662, "whole"])
  assert.deepEqual(opening(sgp, { stop: stopAt(680, { reached: 23 }) }), [662, "whole"])
})

test("an address that names a place comes before where the reader stopped", () => {
  assert.deepEqual(opening(sgp, { ...shared("?game=3&at=333"), stop: stopAt(9930) }), [6208, "whole"])
})

test("a match with an untimed game begins at its video", () => {
  assert.deepEqual(opening(fpl), [0, "whole"])
})

test("a match that is on is joined at its live edge", () => {
  const live = matchOf(storyOf([], "https://youtu.be/j8AvYygkzm4"), { live: true, finished: false })
  assert.deepEqual(opening(live), [0, "all"])
  assert.deepEqual(opening({ ...hka, live: true }), [0, "all"])
})

test("a match that is on in its second video is joined in that one", () => {
  const games = UNTIMED.slice(0, 2).map((game, index) => ({ ...game, link: `https://youtu.be/abcdefghij${index}` }))
  assert.deepEqual(openingOf(watchMatch(games, 3, { live: true, finished: false }), BASE), {
    target: { video: "abcdefghij1", second: 0 },
    length: "all",
  })
})

test("a match that is on with a timed game begins as a match", () => {
  assert.deepEqual(opening({ ...sgp, live: true }), [662, "whole"])
})

test("a match that is asked for in a length begins in it", () => {
  assert.deepEqual(opening(sgp, { asked: "quick" }), [967, "quick"])
  assert.deepEqual(opening(sgp, { asked: "all", stop: stopAt(6208) }), [662, "all"])
})

test("a length the match is not offered in is not played", () => {
  assert.deepEqual(opening(bru, { asked: "quick" }), [31139, "whole"])
})

test("an address wins over the length that is asked for", () => {
  assert.deepEqual(opening(sgp, { asked: "quick", ...shared("?game=3&at=333") }), [6208, "whole"])
})

test("the match that is open goes on where it is, in its own length", () => {
  const view = { ...viewAt(sgp, 9930), length: "games" as const }
  assert.deepEqual(opening(sgp, { view, asked: "quick" }), [9930, "games"])
})

test("an address wins over the place of the match that is open", () => {
  assert.deepEqual(opening(sgp, { view: viewAt(sgp, 9930), ...shared("?game=3&at=333") }), [6208, "whole"])
})

test("a match whose video has failed is begun as any other", () => {
  assert.deepEqual(opening(sgp, { view: viewAt(sgp, 9930, { player: "CLOSED", failure: "FAILED" }) }), [662, "whole"])
})

test("the place of another match that is open does not count", () => {
  assert.deepEqual(opening({ ...hka, seriesId: "hka" }, { view: viewAt(sgp, 9930) }), [2776, "whole"])
})

test("a match that is on is joined, in whatever length the one before it was watched", () => {
  const live = { ...hka, live: true }
  for (const asked of ["all", "whole", "quick"] as const) assert.deepEqual(opening(live, { asked }), [0, "all"])
})

test("a page without a video plays nothing", () => {
  assert.equal(opening(matchOf(storyOf([]))), null)
  assert.equal(opening(matchOf(storyOf([], "https://liquipedia.net/x"))), null)
})
