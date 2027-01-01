import assert from "node:assert/strict"
import { test } from "node:test"
import type { ClaudeUse, Spent } from "../src/model/project.ts"
import { addUp, modelsOf, stepRows } from "../src/summary/summary.ts"

const use = (change: Partial<ClaudeUse> = {}): ClaudeUse => ({
  model: "claude-opus-5-6",
  asked: 1000,
  answered: 200,
  usd: 0.01,
  ...change,
})
const row = (stage: string, change: Partial<Spent> = {}): Spent => ({
  stage,
  lang: "",
  voice: "",
  seconds: 10,
  claude: [],
  ...change,
})

test("the steps stand in the order they are done, one language after the other", () => {
  const rows = stepRows([
    row("speak", { lang: "th", voice: "clone" }),
    row("speak", { lang: "vi", voice: "light:truc-ly" }),
    row("translate", { lang: "vi", claude: [use()] }),
    row("listen"),
    row("separate"),
    row("open", { seconds: 0.4 }),
  ])
  assert.deepEqual(
    rows.map(({ name }) => name),
    ["Tách giọng khỏi nền", "Ghi lời", "Dịch sang tiếng Việt", "Giọng Việt: Trúc Ly", "Giọng Thái: Giống người nói"],
  )
})

test("time, tokens and money are added up", () => {
  const rows = stepRows([row("sentences", { claude: [use(), use({ usd: 0.02 })] }), row("listen")])
  assert.deepEqual(addUp(rows), { seconds: 20, tokens: 2400, usd: 0.03 })
})

test("without a price for a part there is none for the whole", () => {
  const rows = stepRows([row("sentences", { claude: [use(), use({ model: "other", usd: null })] })])
  assert.deepEqual([rows[0]!.usd, addUp(rows).usd, addUp(rows).tokens], [null, null, 2400])
})

test("each model tells how much it read and wrote", () => {
  const spent = [row("sentences", { claude: [use()] }), row("translate", { lang: "en", claude: [use()] })]
  assert.deepEqual(modelsOf(spent), [["claude-opus-5-6", { asked: 2000, answered: 400 }]])
})
