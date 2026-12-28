import assert from "node:assert/strict"
import { test } from "node:test"
import { circuitNamed, circuitShortName } from "../src/lib/season-name.ts"

const aic = { name: "Arena of Valor International Championship", shortName: "AIC" }
const aog = { name: "Đấu Trường Danh Vọng", shortName: "AOG" }

test("a competition reads by its circuit's short name and the season", () => {
  assert.equal(circuitShortName("Arena of Valor International Championship 2026", aic), "AIC 2026")
  assert.equal(circuitShortName("Arena of Valor International Championship 2026 - Wildcard", aic), "AIC 2026 Wildcard")
  assert.equal(circuitShortName("Arena of Valor International Championship", aic), "AIC")
})

test("a circuit named in one language opens the seasons named in the other", () => {
  const seriesB = { name: "Arena of Glory Series B", shortName: "AOG Series B" }
  assert.equal(circuitShortName("Đấu Trường Danh Vọng Series B Mùa Xuân 2021", seriesB), "AOG Series B Mùa Xuân 2021")
  assert.equal(circuitShortName("Đấu Trường Danh Vọng Series B", seriesB), "AOG Series B")
})

test("a name the circuit does not open, or a circuit without a short name, keeps the whole name", () => {
  assert.equal(circuitShortName("AOV Crown Series 2026", aic), "AOV Crown Series 2026")
  assert.equal(
    circuitShortName("Đấu Trường Danh Vọng Mùa Đông 2026", { name: "Đấu Trường Danh Vọng" }),
    "Đấu Trường Danh Vọng Mùa Đông 2026",
  )
  assert.equal(circuitShortName("Giải lẻ", null), "Giải lẻ")
})

test("a competition known by its name alone belongs to the circuit its name starts with", () => {
  const campus = { name: "Arena of Valor", shortName: "AOV" }
  assert.equal(circuitNamed("Arena of Valor International Championship 2019", [campus, aic, aog]), aic)
  assert.equal(circuitNamed("Throne of Glory 2017", [aic, aog]), undefined)
})
