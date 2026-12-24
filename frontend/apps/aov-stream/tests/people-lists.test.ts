import assert from "node:assert/strict"
import { test } from "node:test"
import type { CommunityProfile, PersonRole } from "@aov/community-contracts"
import {
  exploreTarget,
  FEED_PAGES_PATH,
  inFeedPlace,
  oldPeopleTarget,
  pageRoleOf,
  profileListPath,
} from "../src/lib/people-lists.ts"

const at = (query: string) => exploreTarget(new URLSearchParams(query))
const page = (kind: CommunityProfile["kind"], personRoles?: PersonRole[]) =>
  ({ kind, content: { name: "x", personRoles } }) as Pick<CommunityProfile, "kind" | "content">

test("an old Explore kind of team, player or staff opens the teams of its region and searches for the name", () => {
  assert.deepEqual(at("kind=TEAM"), { to: "/teams" })
  assert.deepEqual(at("kind=PLAYER&region=VN"), { to: "/teams?region=VN" })
  assert.deepEqual(at("kind=PERSON&q=lai"), { to: "/teams", search: "lai" })
  assert.deepEqual(at("kind=PLAYER&name=ANNE&region=TH"), { to: "/teams?region=TH", search: "ANNE" })
})

test("the old lists of players and staff open the teams, keeping the region and what was looked for", () => {
  const old = (query: string) => oldPeopleTarget(new URLSearchParams(query))
  assert.deepEqual(old(""), { to: "/teams" })
  assert.deepEqual(old("region=VN&role=COACH"), { to: "/teams?region=VN" })
  assert.deepEqual(old("name=%20nunu%20"), { to: "/teams", search: "nunu" })
})

test("an old Explore search opens the bar's search with its words, and anything else the pages to follow", () => {
  assert.deepEqual(at("q=%20airi%20"), { to: "/", search: "airi" })
  assert.deepEqual(at("kind=ORGANIZATION&q=garena"), { to: "/", search: "garena" })
  assert.deepEqual(at(""), { to: FEED_PAGES_PATH })
  assert.deepEqual(at("kind=CIRCUIT"), { to: FEED_PAGES_PATH })
})

test("an old Explore kind of creators opens their list, keeping the name", () => {
  assert.deepEqual(at("kind=PERSON&personRole=CREATOR"), { to: "/creators" })
  assert.deepEqual(at("kind=PERSON&personRole=CREATOR&q=kary"), { to: "/creators?name=kary" })
})

test("a person's page is known by a competition role before content creation", () => {
  assert.equal(pageRoleOf(page("PERSON", ["CREATOR", "CASTER"])), "CASTER")
  assert.equal(pageRoleOf(page("PERSON", ["CREATOR"])), "CREATOR")
  assert.equal(pageRoleOf(page("PERSON")), null)
  assert.equal(pageRoleOf(page("TEAM", ["COACH"])), null)
})

test("a page sits under the list of its kind: people and creators in their place, organizations with the pages to follow", () => {
  assert.equal(profileListPath(page("TEAM")), "/teams")
  assert.equal(profileListPath(page("PLAYER")), "/teams")
  assert.equal(profileListPath(page("PERSON", ["COACH"])), "/teams")
  assert.equal(profileListPath(page("PERSON", ["CREATOR", "CASTER"])), "/teams")
  assert.equal(profileListPath(page("PERSON", ["CREATOR"])), "/creators")
  assert.equal(profileListPath(page("ORGANIZATION")), FEED_PAGES_PATH)
  assert.equal(profileListPath(page("CIRCUIT")), "/competitions")
})

test("the feed's place holds its pages, posts, members and videos, and nothing else", () => {
  for (const path of ["/", "/pages", "/pages/garena", "/posts/1", "/members/1", "/videos/1", "/shorts/1"])
    assert.equal(inFeedPlace(path), true, path)
  for (const path of ["/creators", "/competitions/1", "/players", "/pagesx"])
    assert.equal(inFeedPlace(path), false, path)
})
