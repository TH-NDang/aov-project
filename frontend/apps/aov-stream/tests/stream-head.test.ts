import assert from "node:assert/strict"
import { test } from "node:test"
import {
  pageSummary,
  streamCanonical,
  streamHeadTags,
  streamImageUrl,
  streamOrigin,
  streamSiteUrl,
  streamStructuredData,
} from "../src/lib/stream-head.ts"

const SITE = "https://athahub.com/stream"

test("Stream reads its public origin from the Wiki address and has none without a real one", () => {
  assert.equal(streamOrigin("https://athahub.com/"), "https://athahub.com")
  assert.equal(streamOrigin(" https://athahub.com/wiki "), "https://athahub.com")
  assert.equal(streamOrigin(""), null)
  assert.equal(streamOrigin(undefined), null)
  assert.equal(streamOrigin("not a url"), null)
  assert.equal(streamOrigin("ftp://athahub.com"), null)
})

test("a canonical address keeps the app's base path, and home ends with a slash", () => {
  assert.equal(streamCanonical("https://athahub.com", "/stream/", "/"), "https://athahub.com/stream/")
  assert.equal(streamCanonical("https://athahub.com", "/stream/", "/teams/t1"), "https://athahub.com/stream/teams/t1")
  assert.equal(streamCanonical("https://athahub.com", "/", "/credits"), "https://athahub.com/credits")
  assert.equal(streamCanonical(null, "/stream/", "/credits"), null)
  assert.equal(streamSiteUrl("https://athahub.com", "/stream/"), SITE)
  assert.equal(streamSiteUrl("https://athahub.com", "/"), "https://athahub.com")
  assert.equal(streamSiteUrl(null, "/stream/"), null)
})

test("a public page names its canonical address, describes itself and is indexed", () => {
  const tags = streamHeadTags(
    { title: "Saigon Phantom — AOV Stream", description: "Đội tuyển", path: "/teams/t1", locale: "vi-VN" },
    SITE,
  )
  const find = (key: string) => tags.find(({ attrs }) => (attrs.rel ?? attrs.name ?? attrs.property) === key)
  assert.equal(find("canonical")?.attrs.href, "https://athahub.com/stream/teams/t1")
  assert.equal(find("og:url")?.attrs.content, "https://athahub.com/stream/teams/t1")
  assert.equal(find("og:title")?.attrs.content, "Saigon Phantom — AOV Stream")
  assert.equal(find("og:locale")?.attrs.content, "vi_VN")
  assert.equal(find("description")?.attrs.content, "Đội tuyển")
  assert.equal(find("og:description")?.attrs.content, "Đội tuyển")
  assert.equal(find("robots"), undefined)
})

test("an account page, a missing page and a build without a public address are not indexed", () => {
  const page = { title: "Tài khoản — AOV Stream", path: "/account", locale: "vi-VN", noindex: true }
  for (const tags of [streamHeadTags(page, SITE), streamHeadTags({ ...page, noindex: false }, null)]) {
    const keys = tags.map(({ attrs }) => attrs.rel ?? attrs.name ?? attrs.property)
    assert.ok(keys.includes("robots"))
    assert.ok(!keys.includes("canonical"))
    assert.ok(!keys.includes("og:url"))
    assert.ok(!keys.includes("description"))
    assert.ok(!tags.some(({ tag }) => tag === "script"), "nothing describes a page that is not indexed")
  }
})

test("a picture of the site is made absolute on the site's origin, and only http(s) is kept", () => {
  assert.equal(streamImageUrl("/media/logo.png", SITE), "https://athahub.com/media/logo.png")
  assert.equal(streamImageUrl("https://cdn.example/a.png", SITE), "https://cdn.example/a.png")
  assert.equal(streamImageUrl("javascript:alert(1)", SITE), null)
  assert.equal(streamImageUrl("", SITE), null)
  assert.equal(streamImageUrl("/media/logo.png", null), null)
})

test("structured data names the site on home, the trail below it and what the page is about", () => {
  const home = JSON.parse(
    streamStructuredData({ title: "AOV Stream", description: "Giải", path: "/", locale: "vi-VN", home: true }, SITE)!,
  )
  assert.deepEqual(home["@graph"], [
    { "@type": "WebSite", name: "AOV Stream", url: `${SITE}/`, description: "Giải", inLanguage: "vi-VN" },
  ])
  const team = JSON.parse(
    streamStructuredData(
      {
        title: "A — AOV Stream",
        path: "/teams/t1",
        locale: "vi-VN",
        image: "/media/a.png",
        breadcrumbs: [
          { name: "AOV Stream", path: "/" },
          { name: "Đội tuyển", path: "/teams" },
          { name: "A", path: "/teams/t1" },
        ],
        about: { "@type": "SportsTeam", name: "A" },
      },
      SITE,
    )!,
  )
  const [trail, about] = team["@graph"]
  assert.deepEqual(
    trail.itemListElement.map((item: { position: number; item: string }) => [item.position, item.item]),
    [
      [1, `${SITE}/`],
      [2, `${SITE}/teams`],
      [3, `${SITE}/teams/t1`],
    ],
  )
  assert.deepEqual(about, {
    "@type": "SportsTeam",
    name: "A",
    url: `${SITE}/teams/t1`,
    image: "https://athahub.com/media/a.png",
  })
})

test("published text cannot close the structured data's script tag", () => {
  const tags = streamHeadTags(
    { title: "x", path: "/teams/t1", locale: "vi-VN", about: { "@type": "SportsTeam", name: "</script><b>" } },
    SITE,
  )
  const data = tags.find(({ tag }) => tag === "script")!
  assert.equal(data.attrs.type, "application/ld+json")
  assert.ok(!data.text!.includes("<"))
  assert.equal(JSON.parse(data.text!)["@graph"][0].name, "</script><b>")
})

test("a description cut from a biography ends on a whole word", () => {
  assert.equal(pageSummary("  Đội tuyển   đến từ\nTP.HCM. "), "Đội tuyển đến từ TP.HCM.")
  assert.equal(pageSummary(""), undefined)
  assert.equal(pageSummary(null), undefined)
  const long = pageSummary("một hai ba bốn năm sáu bảy tám chín mười, ".repeat(10))
  assert.ok(long && long.length <= 160)
  assert.ok(long?.endsWith("…"))
  assert.ok(!long?.endsWith(" …") && !long?.endsWith(",…"))
})
