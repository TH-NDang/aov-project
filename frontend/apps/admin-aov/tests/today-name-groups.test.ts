import assert from "node:assert/strict"
import { test } from "node:test"
import type { LinkMention } from "@aov/community-contracts"
import { mentionNames, type LinkCandidate } from "../src/features/tournaments/model/link-suggestion-model"
import { groupNames, nameSlots, sureCandidate, sureChoices } from "../src/features/today/name-groups"

const mention = (recordId: string, text: string, kind: LinkMention["kind"] = "GAME_MVP") =>
  ({ kind, recordId, text, tournamentId: "aog", tournamentName: "AOG" }) as LinkMention
const candidate = (id: string, inside: boolean, exact = true): LinkCandidate => ({
  id,
  name: id,
  detail: inside ? "Trong đội" : "Ngoài đội hình",
  exact,
  inside,
})
/** What each place offers for each name it writes. */
const offers = (rows: Record<string, Record<string, LinkCandidate[]>>) => (place: LinkMention) => ({
  names: mentionNames(place).map((name) => ({ ...name, candidates: rows[place.recordId]?.[name.name] ?? [] })),
  certain: null,
})

test("one name in many places is one entry, the one written most often first", () => {
  const groups = groupNames([
    mention("g1", "Fish"),
    mention("g2", "Starkk"),
    mention("g3", "starkk"),
    mention("g4", "Mico"),
  ])
  assert.deepEqual(
    groups.map((group) => [group.name, group.mentions.length]),
    [
      ["Starkk", 2],
      ["Fish", 1],
      ["Mico", 1],
    ],
  )
})

test("a player on the line-up of every place is sure and needs no look", () => {
  const [group] = groupNames([mention("g1", "Fish"), mention("g2", "Fish")])
  const inside = { Fish: [candidate("fish", true), candidate("namesake", false)] }
  const slots = nameSlots(group!, offers({ g1: inside, g2: inside }))
  assert.deepEqual(
    sureChoices(group!, slots)?.map((choice) => choice.id),
    ["fish"],
  )
})

test("a player sure for some places is chosen but the name still asks for a look", () => {
  const [group] = groupNames([mention("g1", "Fish"), mention("g2", "Fish")])
  const slots = nameSlots(
    group!,
    offers({ g1: { Fish: [candidate("fish", true)] }, g2: { Fish: [candidate("fish", false)] } }),
  )
  assert.equal(sureCandidate(slots[0]!)?.id, "fish")
  assert.equal(sureChoices(group!, slots), null)
})

test("two players of one name on different teams leave the choice open", () => {
  const [group] = groupNames([mention("g1", "Fish"), mention("g2", "Fish")])
  const slots = nameSlots(
    group!,
    offers({ g1: { Fish: [candidate("first", true)] }, g2: { Fish: [candidate("second", true)] } }),
  )
  assert.equal(sureCandidate(slots[0]!), null)
})

test("casters are chosen one by one, while several names for one MVP share a single choice", () => {
  const [casters] = groupNames([mention("s1", "An, Bình", "SERIES_BROADCAST")])
  assert.deepEqual(
    nameSlots(casters!, () => null).map((slot) => slot.name),
    ["An", "Bình"],
  )
  const [mvp] = groupNames([mention("s1", "An, Bình", "SERIES_MVP")])
  const slots = nameSlots(mvp!, offers({ s1: { An: [candidate("an", true)], Bình: [candidate("binh", true)] } }))
  assert.equal(slots.length, 1)
  assert.equal(slots[0]!.candidates.length, 2)
  assert.equal(sureChoices(mvp!, slots), null)
})
