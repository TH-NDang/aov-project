import assert from "node:assert/strict"
import { test } from "node:test"
import { standingAt } from "../src/lib/battle-map.ts"
import { drawFrom, outcomes, settled } from "../src/lib/map-draw.ts"

const epic = (code, more = {}) => ({
  code,
  name: code,
  category: "EPIC",
  tags: [],
  sections: [],
  positions: [],
  firstSpawn: { seconds: 900 },
  leaves: { seconds: 1140 },
  ...more,
})
const content = {
  areas: [],
  lanes: [],
  tempo: [],
  objects: [
    epic("dragon", {
      firstSpawn: { seconds: 120 },
      leaves: { seconds: 840 },
      positions: [{ key: "low", x: 67, y: 72 }],
    }),
    epic("tyrant", {
      positions: [
        { key: "high", x: 33, y: 28 },
        { key: "low", x: 67, y: 72 },
      ],
      patrol: {
        seconds: 1200,
        path: [
          { x: 5, y: 5 },
          { x: 95, y: 95 },
        ],
      },
    }),
    epic("wyrm", { family: "tyrant" }),
    epic("ape", { family: "tyrant" }),
  ],
}
const all = outcomes(content)
const seen = (seconds, draw) =>
  settled(standingAt(content, seconds), draw, seconds).map(({ forms, spot, patrol }) => [
    forms.map(({ code }) => code).join(),
    patrol ? "walks" : spot.key,
  ])

test("each kind can come to each pit, and nothing is picked on a map where all is certain", () => {
  assert.equal(all.length, 6)
  assert.deepEqual(outcomes({ ...content, objects: content.objects.slice(0, 1) }), [])
  assert.equal(drawFrom([], null), null)
})

test("every pick but the last one can come next", () => {
  const next = [0, 0.3, 0.5, 0.7, 0.99].map((share) => drawFrom(all, all[2], () => share))
  assert.ok(!next.includes(all[2]))
  assert.equal(new Set(next).size, 5)
})

test("once picked, one monster stands in one pit and the other pit is empty", () => {
  const ape = all.find(({ form, spot }) => form.code === "ape" && spot.key === "low")
  assert.deepEqual(seen(900, ape), [["ape", "low"]])
})

test("the one picked at 15:00 is the one that walks the river from 20:00 on", () => {
  for (const draw of all) assert.deepEqual(seen(1200, draw), [[draw.form.code, "walks"]])
})

test("a pick changes nothing before its time has come", () => {
  const before = standingAt(content, 120)
  assert.deepEqual(settled(before, all[0], 120), before)
})
