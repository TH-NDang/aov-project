import assert from "node:assert/strict"
import { test } from "node:test"
import { ApiError, type ProblemDetail } from "../src/lib/api/errors"
import { SLUG_MAX_LENGTH, slugErrorMessage, slugProblem } from "../src/features/public-slugs/public-slug-model"

const refused = (code: string, context?: Record<string, unknown>) =>
  new ApiError({ status: 400, code, context } as ProblemDetail)

test("a slug is checked the way the backend checks it before it is sent", () => {
  assert.equal(slugProblem("ngo-khong"), undefined)
  assert.equal(slugProblem("heal-2"), undefined)
  assert.match(slugProblem("Ngo Khong") ?? "", /chữ thường/)
  assert.match(slugProblem("ngô-không") ?? "", /chữ thường/)
  assert.match(slugProblem("-heal") ?? "", /chữ thường/)
  assert.match(slugProblem("heal--2") ?? "", /chữ thường/)
  assert.match(slugProblem("1bca4c6c-88a3-476c-a3aa-4bb206837745") ?? "", /UUID/)
  assert.match(slugProblem("a".repeat(SLUG_MAX_LENGTH + 1)) ?? "", /Tối đa/)
  assert.equal(slugProblem("a".repeat(SLUG_MAX_LENGTH)), undefined)
})

test("a refused change says why, the same way for every kind of entry", () => {
  assert.match(slugErrorMessage(refused("HERO_SLUG_INVALID", { violation: "UUID_SHAPED" })), /UUID/)
  assert.match(slugErrorMessage(refused("ITEM_SLUG_INVALID", { violation: "TOO_LONG" })), /Tối đa/)
  assert.match(slugErrorMessage(refused("SPELL_SLUG_INVALID")), /chữ thường/)
  assert.equal(slugErrorMessage(refused("HERO_SLUG_TAKEN", { takenBy: "airi" })), "Mục “airi” đang giữ đường dẫn này.")
  assert.equal(slugErrorMessage(refused("REFERENCE_SLUG_TAKEN")), "Mục khác đang giữ đường dẫn này.")
  assert.match(slugErrorMessage(refused("HERO_INVALID_CONTENT")), /đã xuất bản/)
  assert.match(slugErrorMessage(refused("REFERENCE_INVALID_SETTINGS")), /Thuật ngữ/)
  assert.equal(slugErrorMessage(refused("GAMEMODE_NOT_FOUND")), "Lưu mục này trước.")
})
