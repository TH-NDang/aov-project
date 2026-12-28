import assert from "node:assert/strict"
import { test } from "node:test"
import type { CommunityProfile, PersonRole } from "@aov/community-contracts"
import {
  exploreTarget,
  inFeedPlace,
  inPeoplePlace,
  inTournamentPlace,
  oldCreatorsTarget,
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

test("an old Explore search opens the bar's search with its words, and anything else the channels", () => {
  assert.deepEqual(at("q=%20airi%20"), { to: "/", search: "airi" })
  assert.deepEqual(at("kind=ORGANIZATION&q=garena"), { to: "/", search: "garena" })
  assert.deepEqual(at(""), { to: "/channels" })
  assert.deepEqual(at("kind=CIRCUIT"), { to: "/channels" })
})

test("the old lists of creators open the channels, keeping what they were narrowed to", () => {
  assert.deepEqual(at("kind=PERSON&personRole=CREATOR"), { to: "/channels" })
  assert.deepEqual(at("kind=PERSON&personRole=CREATOR&q=kary"), { to: "/channels?name=kary" })
  assert.deepEqual(oldCreatorsTarget(new URLSearchParams("")), { to: "/channels" })
  assert.deepEqual(oldCreatorsTarget(new URLSearchParams("region=TH&name=kary")), {
    to: "/channels?region=TH&name=kary",
  })
})

test("a person's page is known by a competition role before content creation", () => {
  assert.equal(pageRoleOf(page("PERSON", ["CREATOR", "CASTER"])), "CASTER")
  assert.equal(pageRoleOf(page("PERSON", ["CREATOR"])), "CREATOR")
  assert.equal(pageRoleOf(page("PERSON")), null)
  assert.equal(pageRoleOf(page("TEAM", ["COACH"])), null)
})

test("a page sits under the list of its kind: who plays with the teams, creators and organizations with the channels", () => {
  assert.equal(profileListPath(page("TEAM")), "/teams")
  assert.equal(profileListPath(page("PLAYER")), "/teams")
  assert.equal(profileListPath(page("PERSON", ["COACH"])), "/teams")
  assert.equal(profileListPath(page("PERSON", ["CREATOR", "CASTER"])), "/teams")
  assert.equal(profileListPath(page("PERSON", ["CREATOR"])), "/channels")
  assert.equal(profileListPath(page("ORGANIZATION")), "/channels")
  assert.equal(profileListPath(page("CIRCUIT")), "/competitions")
})

test("every address belongs to one main place: the teams and their people to the tournaments", () => {
  const places = {
    feed: ["/", "/posts/1", "/members/1", "/live", "/official", "/videos/1", "/shorts/1"],
    channels: ["/channels", "/pages/garena"],
    tournaments: [
      "/competitions",
      "/competitions/1",
      "/matches/1",
      "/games/1",
      "/teams",
      "/teams/1",
      "/players/1",
      "/people/1",
    ],
    none: ["/pagesx", "/channelsx", "/teamsx", "/team-map"],
  }
  for (const [place, paths] of Object.entries(places))
    for (const path of paths) {
      assert.equal(inFeedPlace(path), place === "feed", path)
      assert.equal(inPeoplePlace(path), place === "channels", path)
      assert.equal(inTournamentPlace(path), place === "tournaments", path)
    }
})
