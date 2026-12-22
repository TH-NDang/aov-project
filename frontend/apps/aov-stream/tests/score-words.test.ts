import assert from "node:assert/strict"
import { test } from "node:test"
import { emptyTally } from "../src/lib/end-stats.ts"
import {
  damageShareTold,
  damageTold,
  kdaTold,
  killShareTold,
  scoreParts,
  scoreTold,
  winsTold,
} from "../src/lib/score-words.ts"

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

const career = { games: 905, wins: 561, ...numbers(47, 78, 58, 119) }

test("kills, deaths, assists and KDA each say what they mean and the counts they come from", () => {
  assert.deepEqual(
    scoreParts(career, vi, "vi-VN").map(({ name, value, told }) => [name, value, told.label, told.line]),
    [
      ["hạ gục / ván", "1,7", "Trung bình hạ gục 1,7 lần mỗi ván", "78 hạ gục ÷ 47 ván có số cuối ván"],
      ["chết / ván", "1,2", "Trung bình chết 1,2 lần mỗi ván", "58 lần chết ÷ 47 ván có số cuối ván"],
      ["hỗ trợ / ván", "2,5", "Trung bình hỗ trợ 2,5 lần mỗi ván", "119 hỗ trợ ÷ 47 ván có số cuối ván"],
      [
        "KDA",
        "3,4",
        "Mỗi lần chết góp được 3,4 hạ gục hoặc hỗ trợ",
        "(78 hạ gục + 119 hỗ trợ) ÷ 58 lần chết, trong 47 ván",
      ],
    ],
  )
  assert.deepEqual(scoreParts({ games: 3, ...numbers(0, 0, 0, 0) }, vi, "vi-VN"), [])
})

test("games all read are only counted", () => {
  assert.equal(scoreParts({ games: 2, ...numbers(2, 3, 1, 4) }, en, "en-US")[0]!.told.line, "3 kills ÷ 2 games")
})

test("three numbers in one place are told together", () => {
  assert.deepEqual(scoreTold(career, vi, "vi-VN"), {
    label: "Mỗi ván hạ gục 1,7, chết 1,2, hỗ trợ 2,5",
    line: "78 hạ gục, 58 lần chết, 119 hỗ trợ, chia cho 47 ván có số cuối ván",
  })
})

test("the win rate and the damage name their counts", () => {
  assert.deepEqual(winsTold(career, vi, "vi-VN"), {
    label: "Thắng 62% số ván đã chơi",
    line: "561 ván thắng ÷ 905 ván",
  })
  const damage = { games: 2, dealtGames: 2, damageDealt: 250_001, takenGames: 0, damageTaken: 0 }
  assert.deepEqual(damageTold(damage, "dealt", vi, "vi-VN"), {
    label: "Trung bình gây 125.001 sát thương mỗi ván",
    line: "250.001 sát thương ÷ 2 ván",
  })
  assert.equal(damageTold(damage, "taken", vi, "vi-VN"), null)
})

test("the shares of a team name what they are out of", () => {
  const tally = {
    ...emptyTally(),
    ...career,
    teamed: 40,
    involved: 150,
    teamKills: 300,
    shared: 40,
    damageShare: 10,
  }
  assert.deepEqual(killShareTold(tally, vi, "vi-VN"), {
    label: "Góp mặt trong 50% số hạ gục của đội",
    line: "150 hạ gục và hỗ trợ ÷ 300 hạ gục của đội, trong 40 ván có số cuối ván",
  })
  assert.deepEqual(damageShareTold(tally, en, "en-US"), {
    label: "Dealt 25% of the team's damage",
    line: "The share in each game, averaged over 40 games with end of game numbers",
  })
})
