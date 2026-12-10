import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView } from "@aov/community-contracts"
import { eventCount, eventFamilies, partTitle } from "../src/lib/event-families.ts"
import { competition } from "./fixtures/competition.ts"

const event = (id: string, tournament: object): CompetitionView =>
  competition([{ key: "f", a: id, b: "z", score: [3, 0] }], { id, tournament })
const self = (view: CompetitionView) => view

const apl = event("apl", { name: "Arena of Valor Premier League 2026", year: 2026, startsOn: "2026-06-18" })
const aplWildcard = event("apl-wc", {
  name: "Arena of Valor Premier League 2026 - Wildcard",
  startsOn: "2026-05-21",
  parentTournamentId: "apl",
})
const aplSolo = event("apl-1v1", {
  name: "Arena of Valor Premier League 2026 - 1v1 Tournament",
  startsOn: "2026-06-13",
  parentTournamentId: "apl",
})
const aic = event("aic", { name: "Arena of Valor International Championship 2026", startsOn: "2026-12-03" })
const aicWildcard = event("aic-wc", {
  name: "Arena of Valor International Championship 2026 - Wildcard",
  startsOn: "2026-11-16",
  parentTournamentId: "aic",
})

test("parts go with their main event in playing order, the newest event first", () => {
  const families = eventFamilies([aplSolo, apl, aicWildcard, aplWildcard, aic], self)

  assert.deepEqual(
    families.map(({ head, parts }) => [head.id, parts.map((part) => part.id)]),
    [
      ["aic", ["aic-wc"]],
      ["apl", ["apl-wc", "apl-1v1"]],
    ],
  )
})

test("a part whose main event is not in the list stands on its own", () => {
  const families = eventFamilies([aicWildcard, apl], self)

  assert.deepEqual(
    families.map(({ head, parts }) => [head.id, parts.length]),
    [
      ["aic-wc", 0],
      ["apl", 0],
    ],
  )
})

test("an event counts its parts with it, and a part still waiting for its main event counts alone", () => {
  assert.equal(eventCount(5, [apl, aplWildcard, aplSolo, aic, aicWildcard]), 2)
  assert.equal(eventCount(5, [apl, aplWildcard, aicWildcard]), 4, "the AIC itself is on a page not read yet")
})

test("a part under its main event is named by what it adds", () => {
  assert.equal(partTitle(aplWildcard, apl), "Wildcard")
  assert.equal(partTitle(aplSolo, apl), "1v1 Tournament")
})
