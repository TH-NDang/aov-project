import assert from "node:assert/strict"
import { test } from "node:test"
import { brokenLinks, checkOfficialLinks, nextStatus, visit } from "../scripts/official-links-check.mts"
import { allOfficialLinks, type OfficialLink } from "../src/lib/official-links.ts"

const link: OfficialLink = { url: "https://game.example.vn/", name: ["Trang", "Page"], openedOn: "2026-12-23" }

/** A fetch that answers with this status, from this address when the page moved. */
const answering = (status: number, url = link.url) =>
  (async () => Object.defineProperty(new Response(null, { status }), "url", { value: url })) as typeof fetch
const failingWith = (code: string) =>
  (async () => {
    throw new TypeError("fetch failed", { cause: { code } })
  }) as typeof fetch

test("a page that answers is open", async () => {
  assert.deepEqual(await visit(link.url, answering(200)), { found: "open" })
})

test("a missing page, a lost name and a wrong certificate are gone", async () => {
  assert.deepEqual(await visit(link.url, answering(404)), { found: "gone", reason: "HTTP 404" })
  for (const code of ["ENOTFOUND", "CERT_HAS_EXPIRED", "ERR_TLS_CERT_ALTNAME_INVALID"])
    assert.deepEqual(await visit(link.url, failingWith(code)), { found: "gone", reason: code })
})

test("a page that leads to someone else's domain is gone, one that moves within Garena's is open", async () => {
  assert.deepEqual(await visit(link.url, answering(200, "https://parking.example.com/")), {
    found: "gone",
    reason: "leads to example.com",
  })
  assert.deepEqual(await visit(link.url, answering(200, "https://sso.garena.com/login")), { found: "open" })
})

test("a server fault or no answer is silence, and a refusal to a program says nothing", async () => {
  assert.equal((await visit(link.url, answering(503))).found, "silent")
  assert.equal((await visit(link.url, failingWith("ECONNRESET"))).found, "silent")
  assert.equal((await visit(link.url, answering(403))).found, "guarded")
  assert.equal((await visit(link.url, failingWith("UNABLE_TO_VERIFY_LEAF_SIGNATURE"))).found, "guarded")
})

test("a page that is gone breaks its link at once, and keeps the day it last opened", () => {
  const row = nextStatus(link, { openedOn: "2026-12-29" }, { found: "gone", reason: "HTTP 404" }, "2026-12-30")
  assert.deepEqual(row, {
    openedOn: "2026-12-29",
    failing: { since: "2026-12-30", reason: "HTTP 404", broken: true },
  })
})

test("silence breaks a link after three days in a row", () => {
  const silent = { found: "silent", reason: "HTTP 503" } as const
  const first = nextStatus(link, undefined, silent, "2026-12-30")
  assert.equal(first.failing?.broken, false)
  assert.equal(nextStatus(link, first, silent, "2027-01-01").failing?.broken, false)
  assert.equal(nextStatus(link, first, silent, "2027-01-02").failing?.broken, true)
})

test("a link that opens again has no fault left", () => {
  const broken = { openedOn: "2026-12-29", failing: { since: "2026-12-30", reason: "HTTP 404", broken: true } }
  assert.deepEqual(nextStatus(link, broken, { found: "open" }, "2027-01-02"), { openedOn: "2027-01-02" })
})

test("a refusal keeps the day the page last opened", () => {
  assert.deepEqual(nextStatus(link, { openedOn: "2026-12-29" }, { found: "guarded" }, "2027-01-02"), {
    openedOn: "2026-12-29",
  })
})

test("a failed visit gets a second try before it counts", async () => {
  let tries = 0
  const fetcher = (async (...request: Parameters<typeof fetch>) =>
    answering(tries++ === 0 ? 503 : 200)(...request)) as typeof fetch
  const status = await checkOfficialLinks(undefined, {
    fetcher,
    now: Date.parse("2026-12-30T01:00:00Z"),
    retryDelayMs: 0,
    links: [link],
  })
  assert.deepEqual(status, { checkedAt: "2026-12-30T01:00:00.000Z", links: { [link.url]: { openedOn: "2026-12-30" } } })
})

test("a run in which nothing opens changes nothing", async () => {
  const run = { fetcher: failingWith("ENOTFOUND"), retryDelayMs: 0, links: [link] }
  assert.equal(await checkOfficialLinks(undefined, run), undefined)
})

test("the report has a line for each broken page of the list and none for the others", () => {
  const [first, second] = allOfficialLinks()
  const status = {
    checkedAt: "2026-12-30T01:00:00Z",
    links: {
      [first!.url]: { openedOn: "2026-12-29", failing: { since: "2026-12-30", reason: "HTTP 404", broken: true } },
      [second!.url]: { openedOn: "2026-12-29", failing: { since: "2026-12-30", reason: "HTTP 503", broken: false } },
    },
  }
  assert.deepEqual(brokenLinks(status), [`${first!.url} (HTTP 404, since 2026-12-30)`])
})
