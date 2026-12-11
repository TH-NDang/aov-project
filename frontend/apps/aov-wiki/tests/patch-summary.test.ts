import assert from "node:assert/strict"
import test from "node:test"
import { releaseSummary } from "../src/lib/patch-summary.ts"

test("the page an update was checked against becomes its source and leaves the summary", () => {
  assert.deepEqual(
    releaseSummary("Nguồn đối chiếu: https://lienquan.garena.vn/tin-tuc/1 (cần kiểm tra lại phần trang bị)"),
    { text: "", source: "https://lienquan.garena.vn/tin-tuc/1" },
  )
})

test("an update's own sentence stays as written beside a source line", () => {
  assert.deepEqual(releaseSummary("Ra mắt Tamyn, cân bằng 10 tướng.\nNguồn: https://example.com/notes"), {
    text: "Ra mắt Tamyn, cân bằng 10 tướng.",
    source: "https://example.com/notes",
  })
})
