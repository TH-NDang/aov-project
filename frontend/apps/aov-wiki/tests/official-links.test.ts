import assert from "node:assert/strict"
import { test } from "node:test"
import {
  allListedLinks,
  lastOpened,
  linkAddress,
  linkMarket,
  linkStanding,
  OFFICIAL_LINKS,
  LINK_MARKETS,
  OUTSIDE_STORE,
  type ListedLink,
} from "../src/lib/official-links.ts"
import { registeredDomain, siteAddress } from "../src/lib/site-address.ts"

const link: ListedLink = {
  url: "https://giftcode.example.vn/",
  name: ["Nhận mã", "Redeem"],
  openedOn: "2026-12-23",
}
const statusOf = (row: object) => ({ checkedAt: "2026-12-30T00:00:00Z", links: { [link.url]: row } }) as never

test("every market has its app stores, top-up, support, news, social accounts and a test server", () => {
  for (const market of LINK_MARKETS)
    for (const need of ["download", "topUp", "support", "social", "news", "testServer"] as const)
      assert.ok(OFFICIAL_LINKS[market][need]?.length, `${market} ${need}`)
})

test("a market lists an address once under each need", () => {
  for (const market of LINK_MARKETS)
    for (const [need, links] of Object.entries(OFFICIAL_LINKS[market])) {
      const urls = links.map(({ url }) => url.toLowerCase().replace(/\/$/, ""))
      assert.equal(new Set(urls).size, urls.length, `${market} ${need}`)
    }
})

test("each page is listed over https, with a name in both languages", () => {
  for (const { url, name } of allListedLinks()) {
    assert.equal(new URL(url).protocol, "https:", url)
    assert.ok(name[0] && name[1], url)
  }
})

test("a page two markets share is checked once", () => {
  const urls = allListedLinks().map(({ url }) => url)
  assert.equal(urls.filter((url) => url === "https://mctn.lienquan.garena.vn/").length, 1)
})

test("the outside store is listed apart from the official pages, for other markets than Vietnam, and is checked too", () => {
  assert.deepEqual(Object.keys(OUTSIDE_STORE).sort(), ["ID", "TH", "TW"])
  const official = JSON.stringify(OFFICIAL_LINKS)
  const checked = allListedLinks()
  for (const store of Object.values(OUTSIDE_STORE)) {
    assert.ok(!official.includes(store.url), store.url)
    assert.ok(checked.includes(store), store.url)
  }
})

test("the registered domain leaves out subdomains and keeps a country's second level", () => {
  assert.equal(registeredDomain("giftcode.lienquan.garena.vn"), "garena.vn")
  assert.equal(registeredDomain("help.garena.co.id"), "garena.co.id")
  assert.equal(registeredDomain("www.rov.in.th"), "rov.in.th")
  assert.equal(registeredDomain("x.com"), "x.com")
  assert.equal(registeredDomain("garena.vn.example.com"), "example.com")
})

test("an address is split around the domain, without www, the query and the last slash", () => {
  assert.deepEqual(siteAddress("https://www.shop.garena.tw/pay/?app=1").parts, {
    before: "shop.",
    own: "garena.tw",
    after: "/pay",
  })
})

test("a social account stands out by its own name, since the network's domain says nothing about it", () => {
  const account: ListedLink = { ...link, url: "https://www.facebook.com/AoVTW/" }
  assert.equal(linkAddress(account, "social").own, "AoVTW")
  assert.equal(linkAddress(account, "esports").own, "facebook.com")
})

test("the address picks the market, then the market the reader browses, then Vietnam", () => {
  assert.equal(linkMarket("th", "TW"), "TH")
  assert.equal(linkMarket("atlantis", "TW"), "TW")
  assert.equal(linkMarket(undefined, "GLOBAL"), "VN")
})

test("a link shows the later of the listed day and the day the check saw it open", () => {
  assert.deepEqual(linkStanding(link, undefined), { broken: false, day: "2026-12-23" })
  assert.deepEqual(linkStanding(link, statusOf({ openedOn: "2026-12-30" })), { broken: false, day: "2026-12-30" })
  assert.deepEqual(linkStanding(link, statusOf({ openedOn: "2026-12-01" })), { broken: false, day: "2026-12-23" })
})

test("a group's day is the latest its links opened on, and a link left behind is not among them", () => {
  const behind = { ...link, url: "https://social.example.vn/" }
  assert.deepEqual(lastOpened([link, behind], statusOf({ openedOn: "2026-12-30" })), [link])
  assert.deepEqual(lastOpened([link, behind], undefined), [link, behind])
  const failing = { since: "2026-12-31", reason: "HTTP 404", broken: true }
  assert.deepEqual(lastOpened([link, behind], statusOf({ openedOn: "2026-12-30", failing })), [behind])
})

test("a link is shown as broken only once the check is certain of it", () => {
  const failing = { since: "2026-12-28", reason: "HTTP 503", broken: false }
  assert.equal(linkStanding(link, statusOf({ openedOn: "2026-12-27", failing })).broken, false)
  assert.deepEqual(linkStanding(link, statusOf({ openedOn: "2026-12-27", failing: { ...failing, broken: true } })), {
    broken: true,
    day: "2026-12-28",
  })
})
