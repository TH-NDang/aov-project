import assert from "node:assert/strict"
import { test } from "node:test"
import type { ChannelCheck } from "@aov/community-contracts"
import { needlessChannel } from "../src/features/community/model/channel-check.ts"

const answer = (more: Partial<ChannelCheck> = {}): ChannelCheck => ({
  exists: true,
  channel: null,
  listedOn: [],
  ...more,
})
const neil = { pageId: "neil", code: "neil", kind: "PLAYER" as const, name: "Neil" }

test("nobody is nominated whose channel a page has", () => {
  assert.equal(needlessChannel(answer({ listedOn: [neil] }), null), true)
  assert.equal(needlessChannel(answer(), null), false)
})

test("a page is not sent the channel it has, yet may take one over from another page", () => {
  assert.equal(needlessChannel(answer({ listedOn: [neil] }), "neil"), true)
  assert.equal(needlessChannel(answer({ listedOn: [neil] }), "kawhi"), false)
})

test("a link YouTube has no channel at is not sent, one it could not be asked about is", () => {
  assert.equal(needlessChannel(answer({ exists: false }), null), true)
  assert.equal(needlessChannel(answer({ exists: null }), null), false)
  assert.equal(needlessChannel(undefined, null), false)
})
