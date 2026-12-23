import assert from "node:assert/strict"
import { test } from "node:test"
import { emptyProfile, type PlayerContent, type TeamContent } from "@aov/community-contracts"
import {
  editedDocuments,
  openedProfile,
  profileGaps,
  profileIssue,
} from "../src/features/community/model/profile-draft-model"

const page = { ...emptyProfile("Solyx"), shortName: "SLX", country: "TH", avatarUrl: "https://img.example/page.png" }
const team: TeamContent = {
  code: "solyx",
  name: "SOLYX",
  shortName: "SLX",
  country: "TH",
  logoUrl: "https://img.example/record.png",
}
const player: PlayerContent = { code: "fish", nickname: "Fish", country: "VN", lane: "MID", careerStatus: "ACTIVE" }

test("a profile opens with what the tournaments call and draw it by", () => {
  const opened = openedProfile(page, team)

  assert.equal(opened.name, "SOLYX")
  assert.equal(opened.avatarUrl, "https://img.example/record.png")
})

test("a profile without a record opens as its page is", () => {
  assert.equal(openedProfile(page), page)
})

test("a new name is written to the page and to the record", () => {
  const { content, record } = editedDocuments(page, team, { page: { name: "Solyx Esports " }, record: {} })

  assert.equal(content?.name, "Solyx Esports ")
  assert.equal((record as TeamContent).name, "Solyx Esports")
})

test("what only the page holds leaves the record alone", () => {
  const same = openedProfile(page, team)
  const { content, record } = editedDocuments(same, team, { page: { biography: "Đội Thái Lan" }, record: {} })

  assert.equal(content?.biography, "Đội Thái Lan")
  assert.equal(record, null)
})

test("what only the record holds leaves the page alone", () => {
  const { content, record } = editedDocuments({ ...emptyProfile("Fish"), country: "VN" }, player, {
    page: {},
    record: { lane: "JUNGLE" },
  })

  assert.equal(content, null)
  assert.deepEqual(record, { ...player, lane: "JUNGLE" })
})

test("a field of the record that was cleared goes from it", () => {
  const { record } = editedDocuments({ ...emptyProfile("Fish"), country: "VN" }, player, {
    page: {},
    record: { lane: null, aliases: [] },
  })

  assert.deepEqual(record, { code: "fish", nickname: "Fish", country: "VN", careerStatus: "ACTIVE" })
})

test("an edit put back to what it was leaves nothing to write", () => {
  const same = openedProfile(page, team)

  assert.deepEqual(editedDocuments(same, team, { page: { name: "SOLYX" }, record: { aliases: [] } }), {
    content: null,
    record: null,
  })
})

test("a save is held by the first thing that is not complete", () => {
  const profile = emptyProfile("Fish")

  assert.equal(profileIssue("PLAYER", profile), null)
  assert.equal(profileIssue("PLAYER", emptyProfile(" "))?.spot, "name")
  assert.equal(profileIssue("PERSON", profile)?.spot, "roles")
  assert.equal(profileIssue("PLAYER", profile, { aliases: ["x".repeat(101)] })?.spot, "aliases")
  assert.equal(profileIssue("TEAM", { ...profile, links: [{ label: "Facebook", url: "fb" }] })?.spot, "links")
  assert.equal(profileIssue("TEAM", { ...profile, history: [{ title: "" }] })?.spot, "history")
  assert.equal(
    profileIssue("TEAM", { ...profile, achievements: [{ title: "AIC", placement: "" }] })?.spot,
    "achievements",
  )
  assert.equal(profileIssue("TEAM", { ...profile, sources: [{ label: "", url: "" }] })?.spot, "sources")
})

const gapsOf = (...of: Parameters<typeof profileGaps>) => profileGaps(...of).map((gap) => gap.label)

test("a team says it lacks a logo, a person does not", () => {
  const profile = emptyProfile("Fish")

  assert.deepEqual(gapsOf({ kind: "TEAM", published: true, code: "a" }, profile), ["logo", "quốc gia", "mạng xã hội"])
  assert.deepEqual(gapsOf({ kind: "PERSON", published: true, code: "a" }, profile), ["quốc gia", "mạng xã hội"])
})

test("a player says what its record does not know yet", () => {
  const profile = { ...emptyProfile("Fish"), country: "VN" }

  assert.deepEqual(gapsOf({ kind: "PLAYER", published: true, code: "a" }, profile, { careerStatus: "UNKNOWN" }), [
    "vị trí",
    "trạng thái thi đấu",
    "mạng xã hội",
  ])
})

test("a circuit drawn by its mark lacks no logo, and none needs a country", () => {
  const circuit = { kind: "CIRCUIT", published: true } as const

  assert.deepEqual(gapsOf({ ...circuit, code: "dau-truong-danh-vong" }, emptyProfile("AOG")), ["mạng xã hội"])
  assert.deepEqual(gapsOf({ ...circuit, code: "other" }, emptyProfile("Cup")), ["logo", "mạng xã hội"])
})

test("a source is asked for only until the profile is published", () => {
  const profile = { ...emptyProfile("Fish"), country: "VN", links: [{ label: "Facebook", url: "https://fb.com/fish" }] }

  assert.deepEqual(gapsOf({ kind: "PERSON", published: false, code: "a" }, profile), ["nguồn"])
  assert.deepEqual(gapsOf({ kind: "PERSON", published: true, code: "a" }, profile), [])
})
