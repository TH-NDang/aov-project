import assert from "node:assert/strict"
import { test } from "node:test"
import { PRODUCT_ABOUT } from "@aov/ui/lib/product-names"
import {
  pageSummary,
  streamCanonical,
  streamHeadTags,
  streamImageUrl,
  streamOrigin,
  streamShellHead,
  streamSiteUrl,
  streamStructuredData,
  STREAM_SITE_NAME,
  type StreamHeadInput,
} from "../src/lib/stream-head.ts"

/** The words drawn on the site's card, which its alt text gives. */
const CARD_WORDS = PRODUCT_ABOUT.stream.map((about) => `${STREAM_SITE_NAME} — ${about}`)

const SITE = "https://athahub.com/stream"

/** The content of each tag of a page, by its name, property or rel. */
function tagsOf(page: StreamHeadInput, site: string | null = SITE) {
  const tags = streamHeadTags(page, site)
  return (key: string) =>
    tags.find(({ attrs }) => (attrs.rel ?? attrs.name ?? attrs.property) === key)?.attrs.content ??
    tags.find(({ attrs }) => attrs.rel === key)?.attrs.href
}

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

test("a link that says more than its page is named to previews, and the page alone to search engines", () => {
  const page = { title: "Ván 3", path: "/competitions/c/matches/F", locale: "vi-VN" }
  const tag = tagsOf({ ...page, sharedPath: "/matches/s?game=3&player=p-1" })
  assert.equal(tag("canonical"), `${SITE}/competitions/c/matches/F`)
  assert.equal(tag("og:url"), `${SITE}/matches/s?game=3&player=p-1`)
  assert.equal(tagsOf(page)("og:url"), `${SITE}/competitions/c/matches/F`)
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
    { "@type": "WebSite", name: STREAM_SITE_NAME, url: `${SITE}/`, description: "Giải", inLanguage: "vi-VN" },
  ])
  const team = JSON.parse(
    streamStructuredData(
      {
        title: "A — AOV Stream",
        path: "/teams/t1",
        locale: "vi-VN",
        image: { url: "/media/a.png" },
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

test("a page without a picture of its own is previewed with the site's wide card", () => {
  const find = tagsOf({ title: "Giải đấu — AOV Stream", path: "/competitions", locale: "vi-VN" })
  assert.equal(find("og:image"), "https://athahub.com/stream/og-default.jpg")
  assert.equal(find("og:image:width"), "1200")
  assert.equal(find("og:image:height"), "630")
  assert.equal(find("og:image:alt"), CARD_WORDS[0])
  assert.equal(find("twitter:card"), "summary_large_image")
  const english = tagsOf({ title: "Tournaments — AOV Stream", path: "/competitions", locale: "en-US" })
  assert.equal(english("og:image"), "https://athahub.com/stream/og-default-en.jpg", "the card in the page's language")
  assert.equal(english("og:image:alt"), CARD_WORDS[1])
})

test("a logo or a photo shows as a square beside the words, key art fills a large card", () => {
  const team = tagsOf({ title: "A", path: "/teams/a", locale: "vi-VN", image: { url: "/media/a.png" } })
  assert.equal(team("og:image"), "https://athahub.com/media/a.png")
  assert.equal(team("twitter:card"), "summary")
  const pictures = streamHeadTags(
    { title: "A", path: "/teams/a", locale: "vi-VN", image: { url: "/media/a.png" } },
    SITE,
  )
    .filter(({ attrs }) => attrs.property?.startsWith("og:image"))
    .map(({ attrs }) => `${attrs.property}=${attrs.content}`)
  assert.deepEqual(
    pictures,
    [
      "og:image=https://athahub.com/media/a.png",
      "og:image=https://athahub.com/stream/og-default.jpg",
      "og:image:width=1200",
      "og:image:height=630",
      `og:image:alt=${CARD_WORDS[0]}`,
    ],
    "a logo of unknown size is followed by the site's card, each with its own size",
  )
  const event = tagsOf({
    title: "AWC",
    path: "/competitions/c1",
    locale: "vi-VN",
    image: { url: "/media/awc.jpg", wide: true },
  })
  assert.equal(event("og:image"), "https://athahub.com/media/awc.jpg")
  assert.equal(event("twitter:card"), "summary_large_image")
  assert.equal(
    streamHeadTags(
      { title: "AWC", path: "/c", locale: "vi-VN", image: { url: "/media/awc.jpg", wide: true } },
      SITE,
    ).filter(({ attrs }) => attrs.property === "og:image").length,
    1,
    "key art needs no second picture",
  )
  const broken = tagsOf({ title: "B", path: "/teams/b", locale: "vi-VN", image: { url: "javascript:alert(1)" } })
  assert.equal(broken("og:image"), "https://athahub.com/stream/og-default.jpg", "an unusable picture gives way")
})

test("a page kept out of search results still has its preview card, but names no address", () => {
  const find = tagsOf({ title: "Ván 2 — AOV Stream", path: "/games/g1", locale: "vi-VN", noindex: true })
  assert.equal(find("robots"), "noindex")
  assert.equal(find("og:image"), "https://athahub.com/stream/og-default.jpg")
  assert.equal(find("twitter:card"), "summary_large_image")
  assert.equal(find("canonical"), undefined)
  assert.equal(find("og:url"), undefined)
  const local = tagsOf({ title: "x", path: "/", locale: "vi-VN" }, null)
  assert.equal(local("og:image"), undefined, "a build without a public address has no address for a picture")
})

test("a post is an article that tells when it was published", () => {
  const find = tagsOf({
    title: "Tin — AOV Stream",
    path: "/posts/p1",
    locale: "vi-VN",
    type: "article",
    published: "2026-12-06T09:00:00Z",
  })
  assert.equal(find("og:type"), "article")
  assert.equal(find("article:published_time"), "2026-12-06T09:00:00Z")
  assert.equal(tagsOf({ title: "x", path: "/", locale: "vi-VN" })("og:type"), "website")
})

test("the app shell shows the site's words and card for any address, and is never indexed", () => {
  const head = streamShellHead(SITE)
  assert.ok(
    head.includes(
      `<meta data-static-head property="og:title" content="${STREAM_SITE_NAME} — Giải đấu Liên Quân Mobile" />`,
    ),
  )
  assert.ok(
    head.includes('<meta data-static-head property="og:image" content="https://athahub.com/stream/og-default.jpg" />'),
  )
  assert.ok(head.includes('<meta data-static-head name="twitter:card" content="summary_large_image" />'))
  assert.ok(head.includes('<meta data-static-head name="robots" content="noindex" />'))
  assert.ok(!head.includes("canonical") && !head.includes("og:url"), "the shell stands for many addresses")
})
