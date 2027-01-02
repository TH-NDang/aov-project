import assert from "node:assert/strict"
import { test } from "node:test"
import { channelActivity, silence } from "../src/features/community/model/channel-activity.ts"

const NOW = Date.parse("2027-01-02T12:00:00Z")
const at = (daysAgo: number) => new Date(NOW - daysAgo * 86_400_000).toISOString()
type Upload = Parameters<typeof channelActivity>[0][number]
const upload = (daysAgo: number, more: Partial<Upload> = {}): Upload => ({
  publishedAt: at(daysAgo),
  broadcast: null,
  ...more,
})
const activity = (...videos: Upload[]) => channelActivity(videos, NOW)

test("a channel is quiet after half a year without a video and has stopped after a year", () => {
  assert.equal(activity(upload(179), upload(400))?.state, "active")
  assert.deepEqual(activity(upload(180), upload(400)), { state: "quiet", since: at(180), otherGame: false })
  assert.equal(activity(upload(364))?.state, "quiet")
  assert.equal(activity(upload(365))?.state, "stopped")
})

test("the last video decides, in whatever order they come", () => {
  assert.equal(activity(upload(400), upload(3))?.since, at(3))
})

test("a channel that only makes videos about another game now has moved on", () => {
  const other = { otherGame: true }
  assert.deepEqual(activity(upload(1, other), upload(200)), { state: "elsewhere", since: at(200), otherGame: true })
  assert.deepEqual(activity(upload(1, other)), { state: "elsewhere", since: null, otherGame: true })
  assert.equal(activity(upload(1, other), upload(20))?.state, "active")
})

test("a channel that stopped with another game says both", () => {
  assert.deepEqual(activity(upload(800, { otherGame: true })), { state: "stopped", since: at(800), otherGame: true })
})

test("an announced broadcast is no sign of life, one that is on is", () => {
  assert.equal(activity(upload(0, { broadcast: "UPCOMING" })), null)
  assert.equal(activity(upload(0, { broadcast: "UPCOMING" }), upload(400))?.state, "stopped")
  assert.equal(activity(upload(400, { broadcast: "LIVE" }))?.state, "active")
})

test("silence is told in months, then in whole years", () => {
  assert.deepEqual(silence(at(180), NOW), { months: 6 })
  assert.deepEqual(silence(at(364), NOW), { months: 11 })
  assert.deepEqual(silence(at(365), NOW), { years: 1 })
  assert.deepEqual(silence(at(1173), NOW), { years: 3 })
})
