import assert from "node:assert/strict"
import { test } from "node:test"
import { kdaTold, scoreParts } from "../src/lib/score-words.ts"

const vi = (words: string) => words
const en = (_: string, words: string) => words
const numbers = (scored: number, kills: number, deaths: number, assists: number) => ({ scored, kills, deaths, assists })

test("a KDA tells what it means and the counts it comes from", () => {
  assert.deepEqual(kdaTold(numbers(47, 78, 58, 119), vi, "vi-VN"), {
    label: "Mỗi lần chết góp được 3,4 hạ gục hoặc hỗ trợ",
    line: "(78 hạ gục + 119 hỗ trợ) ÷ 58 lần chết, trong 47 ván",
  })
  assert.deepEqual(kdaTold(numbers(1, 1, 1, 6), en, "en-US"), {
    label: "7.0 kills or assists for every death",
    line: "(1 kill + 6 assists) ÷ 1 death",
  })
})

test("without a death the counts are divided by one, and the words say why", () => {
  assert.deepEqual(kdaTold(numbers(2, 3, 0, 4), vi, "vi-VN"), {
    label: "Không chết lần nào, nên tính như chết 1 lần",
    line: "(3 hạ gục + 4 hỗ trợ) ÷ 1, trong 2 ván",
  })
})

test("no game read, no KDA to tell", () => {
  assert.equal(kdaTold(numbers(0, 0, 0, 0), vi, "vi-VN"), null)
})

test("kills, deaths and assists per game each name the count they are an average of", () => {
  assert.deepEqual(
    scoreParts(numbers(47, 78, 58, 119), vi, "vi-VN").map(({ name, value, tip }) => [name, value, tip]),
    [
      ["hạ gục / ván", "1,7", "78 hạ gục trong 47 ván có số cuối ván"],
      ["chết / ván", "1,2", "58 lần chết trong 47 ván có số cuối ván"],
      ["hỗ trợ / ván", "2,5", "119 hỗ trợ trong 47 ván có số cuối ván"],
    ],
  )
})
