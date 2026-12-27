import assert from "node:assert/strict"
import { test } from "node:test"
import {
  clock,
  day,
  dollars,
  dong,
  failure,
  jobFailure,
  lasting,
  modelName,
  readTime,
  size,
  timeLeft,
} from "../src/model/words.ts"

test("a moment is written in minutes, with hours only once there are some", () => {
  assert.equal(clock(67.9), "1:07")
  assert.equal(clock(3723), "1:02:03")
})

test("a moment set by hand shows tenths and never sixty seconds", () => {
  assert.equal(clock(59.96, true), "1:00.0")
})

test("a time reads back as it is written, with a point or a comma", () => {
  assert.equal(readTime("1:05.3"), 65.3)
  assert.equal(readTime("65,3"), 65.3)
})

test("what is no time is not read as one", () => {
  assert.equal(readTime("soon"), null)
  assert.equal(readTime("1:-2"), null)
})

test("time left is rounded up to what a person would say", () => {
  assert.equal(timeLeft(12), "còn 15 giây")
  assert.equal(timeLeft(61), "còn 2 phút")
})

test("a size keeps one decimal only while it is small", () => {
  assert.equal(size(2_827_049_792), "2,8 GB")
  assert.equal(size(128_774_318), "129 MB")
})

test("a model is called as people call it", () => {
  assert.equal(modelName("claude-opus-5-6"), "Opus 5.6")
  assert.equal(modelName("other"), "other")
})

test("out of memory while speaking, a lighter voice is named as a way on", () => {
  assert.equal(jobFailure({ code: "NO_MEMORY", stage: "separate", detail: "" }), failure("NO_MEMORY"))
  assert.match(jobFailure({ code: "NO_MEMORY", stage: "speak", detail: "" }), /chọn giọng khác/)
})

test("a failure nobody named still says what to do", () => {
  assert.equal(failure("SOMETHING"), "Có lỗi, chưa làm được. Thử lại.")
  assert.equal(jobFailure({ code: "NO_SPEECH", stage: "listen", detail: "x" }), failure("NO_SPEECH"))
  assert.equal(
    jobFailure({ code: "FAILED", stage: "listen", detail: "RuntimeError: x" }),
    "Lỗi khi ghi lời: RuntimeError: x",
  )
})

test("how long something took is told in the two largest units", () => {
  assert.equal(lasting(39.4), "39 giây")
  assert.equal(lasting(432), "7 phút 12 giây")
  assert.equal(lasting(3900), "1 giờ 5 phút")
})

test("an estimate in đồng is no finer than it can be", () => {
  const rate = { dong: 26_270 }
  assert.equal(dong(0.16, rate), "4.200 đ")
  assert.equal(dong(1.98, rate), "52.000 đ")
  assert.equal(dong(0.001, rate), "dưới 100 đ")
  assert.equal(dollars(0.156), "0,16 US$")
  assert.equal(dollars(0.001), "dưới 0,01 US$")
  assert.equal(day("2026-12-07"), "7/12/2026")
})
