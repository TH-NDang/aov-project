import assert from "node:assert/strict"
import { test } from "node:test"
import { eventSpan, expectedMonths, expectedMonthsText } from "../src/event-dates.ts"

test("a competition known by its months takes them whole", () => {
  assert.deepEqual(eventSpan({ expectedFrom: "2027-02", expectedUntil: "2027-04" }), {
    from: "2027-02-01",
    until: "2027-04-30",
    exact: false,
  })
  assert.deepEqual(eventSpan({ expectedFrom: "2028-02" }), { from: "2028-02-01", until: "2028-02-29", exact: false })
})

test("a day that is set counts instead of the months", () => {
  const dates = { startsOn: "2027-02-20", expectedFrom: "2027-02", expectedUntil: "2027-04" }

  assert.deepEqual(eventSpan(dates), { from: "2027-02-20", until: "2027-02-20", exact: true })
  assert.equal(expectedMonths(dates), null)
  assert.equal(expectedMonthsText(dates), null)
})

test("a competition without a day or a month has no place in time", () => {
  assert.equal(eventSpan({}), null)
  assert.equal(eventSpan({ expectedFrom: "soon" }), null)
})

test("expected months are written with their year once, unless they run into the next one", () => {
  assert.equal(expectedMonthsText({ expectedFrom: "2027-07" }), "Dự kiến tháng 7/2027")
  assert.equal(expectedMonthsText({ expectedFrom: "2027-02", expectedUntil: "2027-04" }), "Dự kiến tháng 2 – 4/2027")
  assert.equal(
    expectedMonthsText({ expectedFrom: "2027-12", expectedUntil: "2028-01" }),
    "Dự kiến tháng 12/2027 – 1/2028",
  )
  assert.equal(expectedMonthsText({ expectedFrom: "2027-07" }, "en-GB"), "Expected Jul 2027")
  assert.equal(
    expectedMonthsText({ expectedFrom: "2027-02", expectedUntil: "2027-04" }, "en"),
    "Expected Feb – Apr 2027",
  )
  assert.equal(
    expectedMonthsText({ expectedFrom: "2027-12", expectedUntil: "2028-01" }, "en"),
    "Expected Dec 2027 – Jan 2028",
  )
})
