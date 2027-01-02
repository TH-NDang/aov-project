import assert from "node:assert/strict"
import { test } from "node:test"
import { homeVersion, playedSince, versionNamed, versionRead } from "../src/lib/home-version.ts"

const s1 = {
  variantId: "s1",
  markets: [
    { region: "TW", timeZone: "Asia/Taipei", effectiveOn: "2027-01-06" },
    { region: "ID", timeZone: "Asia/Jakarta", effectiveOn: "2026-12-30" },
  ],
}
const at = (moment: string) => new Date(moment)

test("a market plays a version from its day on, on its own calendar", () => {
  assert.equal(playedSince(s1, "ID", at("2027-01-02T05:00:00Z")), "2026-12-30")
  assert.equal(playedSince(s1, "TW", at("2027-01-05T15:59:00Z")), undefined)
  // Midnight of the sixth in Taipei is still the afternoon of the fifth in London.
  assert.equal(playedSince(s1, "TW", at("2027-01-05T16:00:00Z")), "2027-01-06")
  assert.equal(playedSince(s1, "TH", at("2027-01-07T00:00:00Z")), undefined)
})

test("a market with a known hour plays the version from that hour", () => {
  const release = { markets: [{ region: "TW", timeZone: "Asia/Taipei", effectiveAt: "2027-01-05T20:00:00Z" }] }
  assert.equal(playedSince(release, "TW", at("2027-01-05T19:59:00Z")), undefined)
  assert.equal(playedSince(release, "TW", at("2027-01-05T20:00:00Z")), "2027-01-06")
})

test("the newest version a market already plays is the reader's own", () => {
  const s2 = { variantId: "s2", markets: [{ region: "ID", timeZone: "Asia/Jakarta", effectiveOn: "2027-04-01" }] }
  assert.equal(homeVersion([s2, s1], "ID", at("2027-01-02T00:00:00Z"))?.variantId, "s1")
  assert.equal(homeVersion([s2, s1], "ID", at("2027-04-02T00:00:00Z"))?.variantId, "s2")
  assert.equal(homeVersion([s2, s1], "TH", at("2027-04-02T00:00:00Z")), undefined)
  assert.equal(homeVersion([{ variantId: "old" } as typeof s1], "ID"), undefined)
})

const vietnam = { current: "now", home: undefined }
const indonesia = { current: "now", home: "s1" }

test("an address without a version is read at each reader's own", () => {
  assert.equal(versionRead({ season: "", patch: "" }, vietnam), "")
  assert.equal(versionRead({ season: "", patch: "" }, indonesia), "s1")
  assert.equal(versionRead({ season: "s4", patch: "" }, indonesia), "")
})

test("a version named in the address is read by everyone, the one in force as such", () => {
  assert.equal(versionRead({ season: "", patch: "old" }, indonesia), "old")
  assert.equal(versionRead({ season: "", patch: "now" }, indonesia), "")
  assert.equal(versionRead({ season: "", patch: "now" }, vietnam), "")
})

test("the address names a version only when it is not the reader's own", () => {
  assert.equal(versionNamed({ season: "", patch: "" }, vietnam), "")
  assert.equal(versionNamed({ season: "", patch: "now" }, vietnam), "")
  assert.equal(versionNamed({ season: "", patch: "s1" }, vietnam), "s1")
  assert.equal(versionNamed({ season: "", patch: "s1" }, indonesia), "")
  assert.equal(versionNamed({ season: "", patch: "" }, indonesia), "now")
  assert.equal(versionNamed({ season: "s4", patch: "old" }, indonesia), "old")
  assert.equal(versionNamed({ season: "s4", patch: "" }, indonesia), "")
})
