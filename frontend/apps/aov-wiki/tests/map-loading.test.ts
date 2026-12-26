import assert from "node:assert/strict"
import { test } from "node:test"
import { counted, tally } from "../src/features/modes/map/relief/load-progress.ts"

test("the parts of a wait count by their weight", () => {
  const heard: number[] = []
  const [code, picture] = tally([1, 3], (share) => heard.push(share))
  code!(1)
  picture!(0.5)
  picture!(1)
  assert.deepEqual(heard, [0.25, 0.625, 1])
})

test("a part never goes back or past its end", () => {
  const heard: number[] = []
  const [part] = tally([2], (share) => heard.push(share))
  part!(0.6)
  part!(0.2)
  part!(1.4)
  assert.deepEqual(heard, [0.6, 0.6, 1])
})

test("a response tells how much of it has come and keeps its bytes and its kind", async () => {
  const heard: number[] = []
  const pieces = [new Uint8Array([1]), new Uint8Array([2, 3, 4])]
  const body = new ReadableStream<Uint8Array>({
    pull: (on) => (pieces.length ? on.enqueue(pieces.shift()!) : on.close()),
  })
  const headers = { "content-length": "4", "content-type": "image/webp" }
  const blob = await counted(new Response(body, { headers }), (share) => heard.push(share)).blob()
  assert.deepEqual(heard, [0.25, 1, 1])
  assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())], [1, 2, 3, 4])
  assert.equal(blob.type, "image/webp")
})

test("a response of unknown length tells of its end alone", async () => {
  const heard: number[] = []
  await counted(new Response(new Uint8Array([1, 2])), (share) => heard.push(share)).blob()
  assert.deepEqual(heard, [1])
})
