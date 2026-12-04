import assert from "node:assert/strict"
import { test } from "node:test"
import { lastRowShare, readsInParts, readsWide, shownLength } from "../src/lib/term-layout.ts"

const giapPhep =
  "Giảm sát thương phép phải nhận. Có thêm từ <ref=item:31657ff9-45e6-4efd-9617-1ae7be6910cd>Giáp Gaia</ref>, " +
  "<ref=item:7424e7be-cefc-42b9-96af-24f3cf3187e2>Huân chương Troy</ref> hay " +
  "<ref=item:4cb9192e-057c-43a2-8b94-dc9dc2e903fc>Phù chú trường sinh</ref>."

test("a reference counts only its label towards the length of an explanation", () => {
  assert.equal(
    shownLength(giapPhep),
    "Giảm sát thương phép phải nhận. Có thêm từ Giáp Gaia, Huân chương Troy hay Phù chú trường sinh.".length,
  )
})

test("an explanation that looks short to the reader keeps a card of normal width however many references it has", () => {
  const manyReferences = `${giapPhep} ${giapPhep}`.replaceAll("Giảm sát thương phép phải nhận. ", "")
  assert.ok(manyReferences.length > 320)
  assert.equal(readsWide(manyReferences), false)
})

test("an explanation with an example table or more than 320 shown characters takes a row of its own", () => {
  assert.equal(readsWide("<exampletable>Cấp|1;Giá trị|10</exampletable>"), true)
  assert.equal(readsWide("a".repeat(321)), true)
})

test("only an explanation made of parts alone has its parts set side by side", () => {
  assert.equal(
    readsInParts("<info>Quy tắc.</info>\n<exampletable>Cấp|1;Giá trị|10</exampletable>\n<note>Ghi chú.</note>"),
    true,
  )
  assert.equal(readsInParts(giapPhep), false)
  assert.equal(readsInParts("Quy tắc chạy chữ.\n<note>Ghi chú.</note>"), false)
  assert.equal(readsInParts(""), false)
})

test("the last short terms share their rows so none is left alone", () => {
  assert.deepEqual(lastRowShare(5, 1), { two: "full", three: "half" })
  assert.deepEqual(lastRowShare(4, 1), { two: undefined, three: "half" })
  assert.deepEqual(lastRowShare(4, 5), { two: undefined, three: undefined })
  assert.deepEqual(lastRowShare(1, 1), { two: "full", three: "full" })
})
