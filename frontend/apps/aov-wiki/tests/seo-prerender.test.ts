import assert from "node:assert/strict"
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { createServer, type RequestListener } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import path from "node:path"
import { test, type TestContext } from "node:test"
import { ReleasedWithoutPages, runPrerenderJob } from "../scripts/prerender-job.mts"
import { OFFICIAL_LINKS_STATUS } from "../src/lib/official-links.ts"
import { BUNDLE_KEEP_MS, PUBLISHED_BUNDLE, pagesLast, publishSite } from "../scripts/publish-site.mts"
import { prerender } from "../scripts/prerender.mts"
import { renderRobots } from "../src/lib/seo/head-tags.ts"
import { bannerOfDay } from "../src/lib/home-banners.ts"
import {
  buildStaticPages,
  renderSitemap,
  renderStaticPage,
  repeatedMeta,
  type PublishedCatalog,
  type PublishedEntry,
} from "../src/lib/seo/static-pages.ts"
import { wikiSlugLookup } from "@aov/ui/lib/wiki-routes"

const SITE = "https://wiki.example.test"
const TEMPLATE = `<!doctype html>
<html lang="vi"><head>
<title>AOV WiKi</title>
<!-- seo:head --><meta data-seo name="robots" content="noindex" /><!-- /seo:head -->
<script type="module" src="/assets/app.js"></script>
</head><body><div id="root"><!-- seo:body --></div></body></html>`

const media = (url: string, width = 1200, height = 600) => ({ currentVersion: { url, width, height } })
const entry = (id: string, code: string, name: string, state = "PUBLISHED", english?: string): PublishedEntry => ({
  id,
  code,
  revision: { state, publishedAt: "2026-11-04T11:05:52.976552Z" },
  content: {
    iconAssetId: "icon",
    translations: [
      { locale: "vi-VN", name, summary: `Tóm tắt ${name}` },
      ...(english ? [{ locale: "en-US", name: english, summary: `About ${english}` }] : []),
    ],
  },
  media: { icon: media(`https://cdn.test/${code}.png`, 100, 100) },
})

const catalog: PublishedCatalog = {
  heroes: [
    {
      id: "hero-1",
      code: "airi",
      name: "Airi",
      roles: ["ASSASSIN"],
      positions: ["TOP"],
      title: "Ninja rồng",
      summary: "Xông vào",
      media: { SPLASH: media("https://cdn.test/airi.jpg") },
      skills: [{ name: "Phi tiêu", description: "gây <color=#fff>280</color> sát thương" }, { name: null }],
      skins: [{ name: "Ninja Xanh Lá" }],
      builds: [
        {
          source: "Cao thủ",
          items: ["item-1", "item-2", "unknown"],
          enchantments: ["ench-1"],
          arcana: [{ id: "arc-1", quantity: 10 }],
          spellId: "spell-1",
        },
      ],
    },
    {
      id: "hero-2",
      code: "alice",
      name: "Alice <&>",
      roles: ["MAGE"],
      summary: 'Có "dấu" $& lạ',
      media: {},
      skills: [],
      skins: [],
    },
  ],
  skins: [{ heroCode: "airi", heroName: "Airi", name: "Ninja Xanh Lá" }],
  warehouse: {
    items: [
      entry("item-1", "ao-choang", "Áo choàng", "PUBLISHED", "Cloak"),
      entry("item-2", "ban-nhap", "Bản nháp", "DRAFT"),
    ],
    enchantments: [entry("ench-1", "am-kich", "Ám kích")],
    arcana: [entry("arc-1", "do-1", "Đỏ I")],
    spells: [entry("spell-1", "boc-pha", "Bộc phá", "PUBLISHED", "Blast")],
  },
  terms: [{ id: "giap", name: "Giáp", description: "Giảm <info>sát thương</info>" }],
  patches: [{ code: "2026-10-30", title: "Giữa mùa", summary: "", effectiveAt: "2026-11-04T11:27:08Z" }],
  modes: [
    {
      code: "co-lien-quan",
      name: "Cờ Liên quân",
      group: "ENTERTAINMENT",
      summary: "Xếp quân cờ, ghép Phe và Nghề.",
      hasGuide: true,
      art: { url: "https://cdn.test/co-lien-quan.png", width: 1600, height: 900 },
      publishedAt: "2026-11-08T03:00:00Z",
    },
    { code: "dau-truong-ulti", name: "Đấu trường Ulti", group: "ENTERTAINMENT", art: null },
  ],
  battlePasses: [
    {
      number: 95,
      theme: "Khế Ước Hoàng Gia",
      when: "01/11 – 30/11/2026",
      skins: [{ name: "Nữ Hoàng Bất Bại", heroName: "Astrid" }],
      art: { media: media("https://cdn.test/astrid.jpg"), alt: "Nữ Hoàng Bất Bại — Astrid" },
      opened: "2026-11-01",
    },
  ],
}

/** What the API answers in English: the armory falls back per entry, the glossary term has an English name. */
const english: PublishedCatalog = {
  ...catalog,
  heroes: catalog.heroes.map((hero) => ({ ...hero, contentLocale: "en-US", title: hero.title && "Dragon ninja" })),
  terms: [{ id: "giap", name: "Armor", description: "Reduces damage", locale: "en-US" }],
}

const lookup = wikiSlugLookup([
  { kind: "hero", id: "hero-1", code: "airi", slugs: { "vi-VN": "airi", "en-US": "airi" } },
  { kind: "hero", id: "hero-2", code: "alice", slugs: { "vi-VN": "alice", "en-US": "alice" } },
  {
    kind: "item",
    id: "item-1",
    code: "ao-choang",
    slugs: { "vi-VN": "ao-choang", "en-US": "cloak" },
    retired: { "vi-VN": ["ao-choang-cu"] },
  },
  { kind: "enchantment", id: "ench-1", code: "am-kich", slugs: { "vi-VN": "am-kich" } },
  { kind: "arcana", id: "arc-1", code: "do-1", slugs: { "vi-VN": "do-1" } },
  { kind: "spell", id: "spell-1", code: "boc-pha", slugs: { "vi-VN": "boc-pha", "en-US": "blast" } },
  { kind: "term", id: null, code: "giap", slugs: { "vi-VN": "giap", "en-US": "armor" } },
  { kind: "mode", id: "mode-1", code: "co-lien-quan", slugs: { "vi-VN": "co-lien-quan" } },
  { kind: "mode", id: "mode-2", code: "dau-truong-ulti", slugs: { "vi-VN": "dau-truong-ulti" } },
])

const catalogs = [
  { locale: "vi-VN", catalog },
  { locale: "en-US", catalog: english },
] as const
const pages = buildStaticPages(catalogs, { lookup })
const pageAt = (pagePath: string) => pages.find((page) => page.path === pagePath)

test("every public page exists in each language with one title and description of its own", () => {
  for (const expected of [
    "/vi/",
    "/vi/link-chinh-thuc",
    "/vi/lien-he",
    "/vi/tuong",
    "/vi/tuong/airi",
    "/vi/trang-phuc",
    "/vi/kho/trang-bi",
    "/vi/kho/trang-bi/ao-choang",
    "/vi/kho/phu-hieu",
    "/vi/kho/phu-hieu/am-kich",
    "/vi/kho/ngoc",
    "/vi/kho/ngoc/do-1",
    "/vi/kho/phu-tro",
    "/vi/kho/phu-tro/boc-pha",
    "/vi/thuat-ngu",
    "/vi/thuat-ngu/giap",
    "/vi/cap-nhat",
    "/vi/cap-nhat/2026-10-30",
    "/vi/che-do",
    "/vi/che-do/co-lien-quan",
    "/vi/che-do/dau-truong-ulti",
    "/vi/so-su-menh",
    "/vi/so-su-menh/95",
    "/en/",
    "/en/official-links",
    "/en/contact",
    "/en/hero/airi",
    "/en/armory/items/cloak",
    "/en/armory/spells/blast",
    "/en/glossary/armor",
    "/en/modes/co-lien-quan",
    "/en/battle-pass/95",
  ]) {
    assert.ok(pageAt(expected), expected)
    assert.equal(pageAt(expected)!.redirect, undefined, expected)
  }
  assert.equal(pageAt("/en/armory/items/cloak")!.internalPath, "/warehouse/items/ao-choang")
  assert.deepEqual(repeatedMeta(pages), [])
})

test("a page whose text is another language's stays out of search", () => {
  for (const shared of ["/en/armory/enchantments/am-kich", "/en/modes/co-lien-quan", "/en/updates/2026-10-30"]) {
    assert.equal(pageAt(shared)!.meta.noindex, true, shared)
    assert.equal(pageAt(shared)!.listed, false, shared)
  }
  assert.match(renderStaticPage(TEMPLATE, pageAt("/en/modes/co-lien-quan")!, SITE), /name="robots" content="noindex"/)
  for (const own of ["/en/armory/items/cloak", "/en/glossary/armor", "/en/hero/airi", "/en/modes"])
    assert.equal(pageAt(own)!.listed, true, own)
})

test("each indexed page names itself in every language that has it, and Vietnamese as the default", () => {
  assert.deepEqual(pageAt("/vi/tuong/airi")!.meta.alternates, [
    { locale: "vi-VN", path: "/vi/tuong/airi" },
    { locale: "en-US", path: "/en/hero/airi" },
  ])
  const html = renderStaticPage(TEMPLATE, pageAt("/en/hero/airi")!, SITE)
  assert.match(html, /<html lang="en-US">/)
  assert.match(html, /<link data-seo rel="canonical" href="https:\/\/wiki\.example\.test\/en\/hero\/airi" \/>/)
  assert.ok(html.includes(`<link data-seo rel="alternate" hreflang="vi" href="${SITE}/vi/tuong/airi" />`))
  assert.ok(html.includes(`<link data-seo rel="alternate" hreflang="en" href="${SITE}/en/hero/airi" />`))
  assert.ok(html.includes(`<link data-seo rel="alternate" hreflang="x-default" href="${SITE}/vi/tuong/airi" />`))
  // The English page of a mode repeats the Vietnamese text, so neither lists the other.
  assert.equal(pageAt("/vi/che-do/co-lien-quan")!.meta.alternates, undefined)
  assert.doesNotMatch(renderStaticPage(TEMPLATE, pageAt("/vi/che-do/co-lien-quan")!, SITE), /hreflang/)
})

test("an entry whose revision is not published gets no page and no link", () => {
  assert.equal(pageAt("/vi/kho/trang-bi/ban-nhap"), undefined)
  assert.equal(pageAt("/warehouse/items/ban-nhap"), undefined)
  assert.ok(!pageAt("/vi/kho/trang-bi")!.body.includes("ban-nhap"))
  assert.ok(!renderSitemap(pages, SITE).includes("ban-nhap"))
})

test("an address from before the languages leads to the page in the reader's language", () => {
  for (const [old, vietnamese, englishPage] of [
    ["/", "/vi/", "/en/"],
    ["/hero/airi", "/vi/tuong/airi", "/en/hero/airi"],
    ["/hero/hero-1", "/vi/tuong/airi", "/en/hero/airi"],
    ["/warehouse/items/ao-choang", "/vi/kho/trang-bi/ao-choang", "/en/armory/items/cloak"],
    ["/warehouse/items/item-1", "/vi/kho/trang-bi/ao-choang", "/en/armory/items/cloak"],
    ["/warehouse", "/vi/kho/trang-bi", "/en/armory/items"],
    ["/terms/giap", "/vi/thuat-ngu/giap", "/en/glossary/armor"],
  ]) {
    assert.deepEqual(
      pageAt(old)?.redirect,
      { targets: { "vi-VN": vietnamese, "en-US": englishPage }, locale: "vi-VN" },
      old,
    )
    assert.equal(pageAt(old)!.listed, false, old)
  }
})

test("an earlier slug leads to the entry in its own language", () => {
  assert.deepEqual(pageAt("/vi/kho/trang-bi/ao-choang-cu")?.redirect, {
    targets: { "vi-VN": "/vi/kho/trang-bi/ao-choang" },
    locale: "vi-VN",
  })
})

test("a moved address names its page as canonical and sends readers on without the app", () => {
  const html = renderStaticPage(TEMPLATE, pageAt("/hero/airi")!, SITE)
  assert.match(html, /<html lang="vi-VN">/)
  assert.ok(html.includes(`<link rel="canonical" href="${SITE}/vi/tuong/airi" />`))
  assert.match(html, /<script src="\/address-redirect\.js" data-targets="[^"]*" data-default="vi-VN"><\/script>/)
  assert.ok(html.includes('<noscript><meta http-equiv="refresh" content="0; url=/vi/tuong/airi" /></noscript>'))
  assert.ok(html.includes('<a href="/vi/tuong/airi">'))
  assert.ok(!html.includes("/assets/app.js"), "the app never starts on an address that moved")
  assert.ok(!html.includes("noindex"))
})

/** Runs public/address-redirect.js as the browser would and returns where it sends the reader. */
async function redirectFrom(search: string, saved?: string | Error) {
  const script = await readFile(new URL("../public/address-redirect.js", import.meta.url), "utf8")
  const targets = JSON.stringify({ "vi-VN": "/vi/tuong/airi", "en-US": "/en/hero/airi" })
  let sentTo: string | undefined
  const location = { search, hash: "#skills", replace: (url: string) => (sentTo = url) }
  const localStorage = {
    getItem: () => {
      if (saved instanceof Error) throw saved
      return saved === undefined ? null : JSON.stringify({ region: "VN", locale: saved })
    },
  }
  const document = { currentScript: { dataset: { targets, default: "vi-VN" } } }
  new Function("document", "location", "localStorage", script)(document, location, localStorage)
  return sentTo
}

test("the redirect script takes the language the address asked for, then the reader's last one, then the default", async () => {
  assert.equal(await redirectFrom("?locale=en-US&region=TH", "vi-VN"), "/en/hero/airi?region=TH#skills")
  assert.equal(await redirectFrom("", "en-US"), "/en/hero/airi#skills")
  assert.equal(await redirectFrom("?locale=fr-FR"), "/vi/tuong/airi#skills")
  assert.equal(await redirectFrom("", new Error("storage is blocked")), "/vi/tuong/airi#skills")
})

test("a static hero page carries its head, its readable body and the app's script", () => {
  const html = renderStaticPage(TEMPLATE, pageAt("/vi/tuong/airi")!, SITE)
  assert.match(html, /<title>Airi Liên Quân: lên đồ, bảng ngọc, kỹ năng \| AOV WiKi<\/title>/)
  assert.match(html, /<meta data-seo name="description" content="Airi — Ninja rồng: tướng Sát thủ/)
  assert.match(html, /<meta data-seo property="og:image" content="https:\/\/cdn\.test\/airi\.jpg" \/>/)
  assert.match(html, /<link data-seo rel="canonical" href="https:\/\/wiki\.example\.test\/vi\/tuong\/airi" \/>/)
  assert.ok(!html.includes("noindex"), "the template's noindex must be replaced")
  assert.match(html, /<div id="root"><div data-prerendered data-internal-path="\/hero\/airi" data-hero-id="hero-1">/)
  assert.match(html, /<h1>Airi<\/h1>/)
  assert.match(html, /<strong>Phi tiêu<\/strong>: gây 280 sát thương/)
  assert.match(html, /<li>Ninja Xanh Lá<\/li>/)
  assert.match(html, /<script type="module" src="\/assets\/app\.js">/)
  assert.match(html, /<script data-seo type="application\/ld\+json">\{"@context":"https:\/\/schema\.org"/)
})

test("a static hero page lists its builds with a link to each published entry in its language", () => {
  const { body } = pageAt("/vi/tuong/airi")!
  assert.match(body, /<h2>Lên đồ<\/h2><h3>Cao thủ<\/h3>/)
  assert.ok(body.includes('Trang bị: <a href="/vi/kho/trang-bi/ao-choang">Áo choàng</a></li>'))
  assert.ok(body.includes('Bảng ngọc: <a href="/vi/kho/ngoc/do-1">Đỏ I</a> ×10'))
  assert.ok(body.includes('Phụ trợ: <a href="/vi/kho/phu-tro/boc-pha">Bộc phá</a>'))
  assert.ok(pageAt("/en/hero/airi")!.body.includes('<a href="/en/armory/items/cloak">Cloak</a>'))
  // A draft entry and an unknown id are left out rather than shown without a page.
  assert.ok(!body.includes("ban-nhap") && !body.includes("unknown"))
  assert.ok(!pageAt("/vi/tuong/alice")!.body.includes("Lên đồ"))
})

test("a hero page starts its artwork in the head, at the copies the page asks for", () => {
  const resized = buildStaticPages(
    [
      {
        locale: "vi-VN",
        catalog: {
          ...catalog,
          heroes: [{ ...catalog.heroes[0]!, media: { SPLASH: media("https://img.test/assets/a/airi.jpg") } }],
        },
      },
    ],
    { imageResize: "copies" },
  ).find((page) => page.path === "/vi/tuong/airi")!
  const html = renderStaticPage(TEMPLATE, resized, SITE)
  assert.match(
    html,
    /<link rel="preload" as="image" href="https:\/\/img\.test\/assets\/a\/airi\/w768\.webp" imagesrcset="[^"]*\/w768\.webp 1x, [^"]*\/w1536\.webp 2x" fetchpriority="high" \/>/,
  )
  assert.ok(html.indexOf('rel="preload"') < html.indexOf("<!-- /seo:head -->"))
  // Without the image service the page asks for the stored picture, and so does the preload.
  assert.match(
    renderStaticPage(TEMPLATE, pageAt("/vi/tuong/airi")!, SITE),
    /rel="preload" as="image" href="https:\/\/cdn\.test\/airi\.jpg"/,
  )
  assert.ok(!renderStaticPage(TEMPLATE, pageAt("/vi/tuong/alice")!, SITE).includes('rel="preload"'))
})

test("the hidden static picture is lazy, so it is never fetched beside the app's copy", () => {
  assert.match(pageAt("/vi/tuong/airi")!.body, /<img src="https:\/\/cdn\.test\/airi\.jpg"[^>]* loading="lazy"/)
})

test("the home page preloads the banner the app shows that day", async () => {
  const html = renderStaticPage(TEMPLATE, pageAt("/vi/")!, SITE)
  assert.doesNotMatch(html, /<script>/)
  const banners = /<script src="\/banner-preload\.js" data-banners="([^"]*)" async><\/script>/
    .exec(html)?.[1]
    ?.replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
  assert.ok(banners)
  const script = await readFile(new URL("../public/banner-preload.js", import.meta.url), "utf8")
  for (const day of ["2026-11-26T03:00:00Z", "2026-11-27T03:00:00Z", "2026-11-28T03:00:00Z"]) {
    const appended: { href?: string; rel?: string; as?: string }[] = []
    const link = { setAttribute() {} } as Record<string, unknown>
    const document = {
      currentScript: { dataset: { banners } },
      createElement: () => link,
      head: { appendChild: (node: never) => appended.push(node) },
    }
    const RealDate = Date
    const FixedDate = class extends RealDate {
      constructor() {
        super(day)
      }
    }
    new Function("document", "Date", script)(document, FixedDate)
    assert.equal(appended[0]?.href, bannerOfDay(new RealDate(day)).image)
    assert.equal(appended[0]?.rel, "preload")
  }
})

test("published text cannot break out of the markup or act as a replacement pattern", () => {
  const html = renderStaticPage(TEMPLATE, pageAt("/vi/tuong/alice")!, SITE)
  assert.ok(html.includes("<title>Alice &lt;&amp;&gt; Liên Quân: kỹ năng, trang phục | AOV WiKi</title>"))
  assert.ok(html.includes("<h1>Alice &lt;&amp;&gt;</h1>"))
  assert.ok(html.includes("&quot;dấu&quot; $&amp; lạ"))
  assert.ok(!html.includes("<&>"))
})

test("a game mode page previews its art, and the catalog links every published mode", () => {
  const html = renderStaticPage(TEMPLATE, pageAt("/vi/che-do/co-lien-quan")!, SITE)
  assert.match(html, /<title>Cờ Liên quân — Chế độ chơi Liên Quân \| AOV WiKi<\/title>/)
  assert.match(html, /name="description" content="Xếp quân cờ, ghép Phe và Nghề\."/)
  assert.match(html, /property="og:image" content="https:\/\/cdn\.test\/co-lien-quan\.png"/)
  const withoutArt = renderStaticPage(TEMPLATE, pageAt("/vi/che-do/dau-truong-ulti")!, SITE)
  assert.match(withoutArt, /content="Đấu trường Ulti: chế độ chơi trong Liên Quân Mobile/)
  assert.match(withoutArt, /og:image" content="https:\/\/wiki\.example\.test\/images\/og-default\.jpg"/)
  const modes = pageAt("/vi/che-do")!.body
  assert.ok(modes.includes('href="/vi/che-do/co-lien-quan"') && modes.includes('href="/vi/che-do/dau-truong-ulti"'))
  assert.ok(
    renderSitemap(pages, SITE).includes(`<loc>${SITE}/vi/che-do/co-lien-quan</loc><lastmod>2026-11-08</lastmod>`),
  )
})

test("a battle pass page previews its finest skin, and the section links every pass", () => {
  const html = renderStaticPage(TEMPLATE, pageAt("/vi/so-su-menh/95")!, SITE)
  assert.match(html, /property="og:title" content="Sổ sứ mệnh 95: Khế Ước Hoàng Gia"/)
  assert.match(html, /property="og:image" content="https:\/\/cdn\.test\/astrid\.jpg"/)
  assert.match(html, /<li>Nữ Hoàng Bất Bại \(Astrid\)<\/li>/)
  assert.match(pageAt("/vi/so-su-menh")!.body, /<a href="\/vi\/so-su-menh\/95">Sổ sứ mệnh 95: Khế Ước Hoàng Gia<\/a>/)
})

test("a hero without artwork previews the site's wide card", () => {
  const html = renderStaticPage(TEMPLATE, pageAt("/vi/tuong/alice")!, SITE)
  assert.match(html, /property="og:image" content="https:\/\/wiki\.example\.test\/images\/og-default\.jpg"/)
  assert.match(html, /name="twitter:card" content="summary_large_image"/)
})

test("the sitemap lists indexed addresses of every language only, escaped and dated where a date is known", () => {
  const sitemap = renderSitemap(pages, SITE)
  assert.ok(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>'))
  assert.ok(sitemap.includes(`<loc>${SITE}/vi/tuong/airi</loc>`))
  assert.ok(sitemap.includes(`<loc>${SITE}/en/armory/items/cloak</loc>`))
  assert.ok(sitemap.includes(`<loc>${SITE}/vi/kho/ngoc/do-1</loc><lastmod>2026-11-04</lastmod>`))
  assert.ok(sitemap.includes(`<loc>${SITE}/vi/cap-nhat/2026-10-30</loc><lastmod>2026-11-04</lastmod>`))
  assert.ok(!sitemap.includes(`<loc>${SITE}/en/modes/co-lien-quan</loc>`), "a page without text of its own")
  assert.ok(!sitemap.includes("hero-1"), "addresses by id are not canonical")
  assert.ok(!sitemap.includes("item-1") && !sitemap.includes("ao-choang-cu"))
  for (const [, address] of sitemap.matchAll(/<loc>([^<]*)<\/loc>/g))
    assert.match(address!, /^https:\/\/wiki\.example\.test\/(vi|en)\//, "only addresses with a language")
  assert.doesNotMatch(sitemap, /<loc>[^<]*\?/, "no scope or locale variants")

  const escaped = renderSitemap(
    [{ ...pages[0], meta: { ...pages[0].meta, path: "/a&b", alternates: undefined } }],
    SITE,
  )
  assert.ok(escaped.includes("/a&amp;b"))
})

test("the sitemap names each page's languages as its links do", () => {
  const sitemap = renderSitemap(pages, SITE)
  assert.ok(sitemap.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'))
  const airi = sitemap.split("\n").find((line) => line.includes(`<loc>${SITE}/en/hero/airi</loc>`))!
  assert.ok(airi.includes(`<xhtml:link rel="alternate" hreflang="vi" href="${SITE}/vi/tuong/airi"/>`))
  assert.ok(airi.includes(`<xhtml:link rel="alternate" hreflang="en" href="${SITE}/en/hero/airi"/>`))
  assert.ok(airi.includes(`<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/vi/tuong/airi"/>`))
  const mode = sitemap.split("\n").find((line) => line.includes(`<loc>${SITE}/vi/che-do/co-lien-quan</loc>`))!
  assert.ok(!mode.includes("xhtml:link"))
})

test("the sitemap names each page's own art for image search, and dates a list by its newest entry", () => {
  const sitemap = renderSitemap(pages, SITE)
  const airi = sitemap.split("\n").find((line) => line.includes(`<loc>${SITE}/vi/tuong/airi</loc>`))!
  assert.ok(airi.includes("<image:image><image:loc>https://cdn.test/airi.jpg</image:loc>"))
  assert.ok(!sitemap.includes("og-default.jpg"), "the shared card is not a page's picture")
  assert.ok(sitemap.includes(`<loc>${SITE}/vi/kho/trang-bi</loc><lastmod>2026-11-04</lastmod>`))
  assert.ok(sitemap.includes(`<loc>${SITE}/vi/che-do</loc><lastmod>2026-11-08</lastmod>`))
})

test("robots.txt keeps the API open for rendering and closes everything without a public address", () => {
  const robots = renderRobots(SITE)
  assert.ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`))
  for (const closed of ["/auth/", "/admin/", "/idp/"]) assert.ok(robots.includes(`Disallow: ${closed}`), closed)
  assert.ok(!robots.includes("/api"), "renderers must be able to fetch page data")
  assert.ok(!robots.includes("/stream"), "Stream is public and shares this origin")
  assert.equal(renderRobots(null), "User-agent: *\nDisallow: /\n")
})

// End to end against a stand-in for the public API: the real script, real files, no backend and no domain.

const PUBLIC_API: Record<string, unknown> = {
  "/heroes": {
    context: { region: "VN", requestedLocale: "vi-VN" },
    page: {
      items: [{ id: "hero-1", code: "airi", name: "Airi", roles: ["ASSASSIN"] }],
      page: 0,
      size: 100,
      totalElements: 1,
    },
  },
  "/builds": {
    sources: [
      {
        sourceLabel: "Cao thủ",
        builds: [
          {
            items: [
              { slot: 2, itemId: "spell-1" },
              { slot: 1, itemId: "item-1" },
            ],
            enchantments: [],
            arcana: [],
            spellId: "spell-1",
          },
        ],
      },
    ],
  },
  "/heroes/hero-1": {
    media: { SPLASH: media("https://cdn.test/airi.jpg") },
    content: {
      profile: { title: "Ninja rồng", summary: "Xông vào" },
      skills: { skills: [{ name: "Phi tiêu", description: "Ném" }] },
      skins: { skins: [{ name: "Ninja Xanh Lá" }] },
    },
  },
  "/skins": {
    page: { items: [{ heroCode: "airi", heroName: "Airi", name: "Ninja Xanh Lá" }], totalElements: 1 },
  },
  "/reference-catalog": {
    settings: {
      entities: [
        { id: "giap", kind: "term", translations: [{ locale: "vi-VN", name: "Giáp", description: "Giảm" }] },
        { id: "hero-1", kind: "hero", translations: [{ locale: "vi-VN", name: "Airi" }] },
      ],
    },
  },
  "/patches": { items: [{ code: "2026-10-30", title: "Giữa mùa" }], totalElements: 1 },
  "/items": { items: [entry("item-1", "ao-choang", "Áo choàng")], totalElements: 1 },
  "/enchantments": { items: [], totalElements: 0 },
  "/arcana": { items: [], totalElements: 0 },
  "/spells": { items: [entry("spell-1", "boc-pha", "Bộc phá")], totalElements: 1 },
  "/game-modes": { items: [{ code: "co-lien-quan", name: "Cờ Liên quân", group: "ENTERTAINMENT", hasGuide: true }] },
  "/spells/archived": {
    items: [entry("spell-1", "boc-pha", "Bộc phá"), entry("spell-2", "cam-tru", "Cấm trụ")],
    totalElements: 2,
  },
  "/slugs": {
    entries: [
      { kind: "hero", id: "hero-1", code: "airi", slugs: { "vi-VN": "airi", "en-US": "airi" } },
      { kind: "item", id: "item-1", code: "ao-choang", slugs: { "vi-VN": "ao-choang", "en-US": "cloak" } },
      { kind: "spell", id: "spell-1", code: "boc-pha", slugs: { "vi-VN": "boc-pha" } },
    ],
  },
}

async function publicApi(t: TestContext, respond?: RequestListener) {
  const requests: string[] = []
  const server = createServer((request, response) => {
    requests.push(request.url ?? "")
    if (respond) return respond(request, response)
    const body = PUBLIC_API[new URL(request.url ?? "/", "http://api").pathname.replace("/api/wiki/v1", "")]
    response.writeHead(body ? 200 : 404, { "Content-Type": "application/json" }).end(JSON.stringify(body ?? {}))
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => server.close())
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, requests }
}

async function builtSite(t: TestContext) {
  const distDir = await mkdtemp(path.join(tmpdir(), "wiki-prerender-"))
  t.after(() => rm(distDir, { recursive: true, force: true }))
  await writeFile(path.join(distDir, "200.html"), TEMPLATE)
  return distDir
}

const exists = (file: string) =>
  stat(file).then(
    () => true,
    () => false,
  )

test("prerendering writes each page, the sitemap and robots.txt from anonymous public requests", async (t) => {
  const api = await publicApi(t)
  const distDir = await builtSite(t)
  await prerender({ distDir, siteUrl: SITE, apiBase: api.url })

  const hero = await readFile(path.join(distDir, "vi", "tuong", "airi", "index.html"), "utf8")
  assert.match(hero, /<title>Airi Liên Quân: lên đồ, bảng ngọc, kỹ năng \| AOV WiKi<\/title>/)
  assert.match(hero, /property="og:image" content="https:\/\/cdn\.test\/airi\.jpg"/)

  const home = await readFile(path.join(distDir, "vi", "index.html"), "utf8")
  assert.match(home, /<link data-seo rel="canonical" href="https:\/\/wiki\.example\.test\/vi\/" \/>/)
  assert.ok(await exists(path.join(distDir, "vi", "kho", "trang-bi", "ao-choang", "index.html")))
  assert.ok(await exists(path.join(distDir, "en", "armory", "items", "cloak", "index.html")))
  // A retired talent stays readable, and appears once even when both lists return it.
  assert.ok(await exists(path.join(distDir, "vi", "kho", "phu-tro", "cam-tru", "index.html")))
  // The addresses from before the languages lead on, the home page among them.
  assert.match(await readFile(path.join(distDir, "index.html"), "utf8"), /address-redirect\.js/)
  assert.match(await readFile(path.join(distDir, "hero", "airi", "index.html"), "utf8"), /address-redirect\.js/)

  const sitemap = await readFile(path.join(distDir, "sitemap.xml"), "utf8")
  assert.equal(sitemap.match(/<loc>[^<]*\/vi\/kho\/phu-tro\/boc-pha</g)?.length, 1)
  assert.ok((await readFile(path.join(distDir, "robots.txt"), "utf8")).includes(`Sitemap: ${SITE}/sitemap.xml`))

  assert.ok(api.requests.every((url) => url.startsWith("/api/wiki/v1/") && !url.includes("/admin/")))
  // Game modes and the slug index have no region or language variant, and their endpoints accept no scope; builds vary
  // by market only.
  const scoped = api.requests.filter((url) => !/^\/api\/wiki\/v1\/(game-modes|builds|slugs)\b/.test(url))
  assert.ok(scoped.every((url) => url.includes("region=VN") && /locale=(vi-VN|en-US)/.test(url)))
  assert.ok(scoped.some((url) => url.includes("locale=en-US")))
  assert.ok(api.requests.includes("/api/wiki/v1/game-modes"))
  assert.ok(api.requests.includes("/api/wiki/v1/slugs"))
  // Builds have no language, so the second language reads none again.
  assert.deepEqual(
    api.requests.filter((url) => url.startsWith("/api/wiki/v1/builds")),
    ["/api/wiki/v1/builds?hero=airi&region=VN"],
  )
  assert.match(hero, /<h2>Lên đồ<\/h2>/)
  assert.ok(await exists(path.join(distDir, "vi", "che-do", "co-lien-quan", "index.html")))
  // The template stays neutral, so the step can run again without a new build.
  assert.equal(await readFile(path.join(distDir, "200.html"), "utf8"), TEMPLATE)
})

const PASS_VIDEOS = {
  items: [
    {
      id: "film",
      form: "VIDEO",
      title: "PHIM KỸ XẢO | SỔ SỨ MỆNH 95: KHẾ ƯỚC HOÀNG GIA",
      publishedAt: "2026-10-28T12:00:00Z",
      viewCount: 1,
      heroIds: [],
    },
  ],
  totalElements: 1,
}

const passPage = (distDir: string) => readFile(path.join(distDir, "vi", "so-su-menh", "95", "index.html"), "utf8")

test("each battle pass gets a page named by the theme its official videos give it", async (t) => {
  const api = await publicApi(t)
  const community = await publicApi(t, (_request, response) =>
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(PASS_VIDEOS)),
  )
  const distDir = await builtSite(t)
  await prerender({ distDir, siteUrl: SITE, apiBase: api.url, communityBase: community.url })

  assert.match(await passPage(distDir), /property="og:title" content="Sổ sứ mệnh 95: Khế Ước Hoàng Gia"/)
  assert.ok(community.requests.length && community.requests.every((url) => url.startsWith("/api/community/v1/videos?")))
})

test("without the official videos the battle passes go by their numbers and the other pages still go out", async (t) => {
  const warn = t.mock.method(console, "warn", () => undefined)
  const api = await publicApi(t)
  const community = await publicApi(t, (_request, response) => response.writeHead(503).end())
  const distDir = await builtSite(t)
  await prerender({ distDir, siteUrl: SITE, apiBase: api.url, communityBase: community.url, retryDelayMs: 1 })

  assert.match(await passPage(distDir), /property="og:title" content="Sổ sứ mệnh 95"/)
  assert.ok(await exists(path.join(distDir, "vi", "tuong", "airi", "index.html")))
  assert.match(String(warn.mock.calls[0]?.arguments[0]), /without their themes/)
})

test("running again removes the page of anything no longer published", async (t) => {
  const api = await publicApi(t)
  const distDir = await builtSite(t)
  const stale = [
    path.join(distDir, "hero", "unpublished", "index.html"),
    path.join(distDir, "en", "hero", "x", "index.html"),
  ]
  for (const file of stale) {
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, "old")
  }
  await writeFile(path.join(distDir, "keep.txt"), "not ours")

  await prerender({ distDir, siteUrl: SITE, apiBase: api.url })

  for (const file of stale) assert.equal(await exists(file), false, file)
  assert.equal(await exists(path.join(distDir, "keep.txt")), true)
})

test("a failing API changes nothing, so the last good pages stay online", async (t) => {
  const api = await publicApi(t, (_request, response) => response.writeHead(503).end())
  const distDir = await builtSite(t)
  const previous = path.join(distDir, "hero", "airi", "index.html")
  await mkdir(path.dirname(previous), { recursive: true })
  await writeFile(previous, "last good")

  await assert.rejects(prerender({ distDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1 }), /503/)

  assert.equal(await readFile(previous, "utf8"), "last good")
  assert.equal(await exists(path.join(distDir, "sitemap.xml")), false)
})

test("an API answering with no heroes cannot wipe the site", async (t) => {
  const api = await publicApi(t, (_request, response) => {
    response.writeHead(200, { "Content-Type": "application/json" }).end(
      JSON.stringify({
        items: [],
        totalElements: 0,
        page: { items: [], totalElements: 0 },
        settings: { entities: [] },
      }),
    )
  })
  const distDir = await builtSite(t)
  await assert.rejects(prerender({ distDir, siteUrl: SITE, apiBase: api.url }), /no published heroes/)
  assert.equal(await exists(path.join(distDir, "sitemap.xml")), false)
})

test("the step refuses to run on a folder that was never built", async (t) => {
  const api = await publicApi(t)
  const distDir = await mkdtemp(path.join(tmpdir(), "wiki-prerender-"))
  t.after(() => rm(distDir, { recursive: true, force: true }))
  await assert.rejects(prerender({ distDir, siteUrl: SITE, apiBase: api.url }), /Run the Wiki build first/)
  assert.equal(api.requests.length, 0)
})

async function liveSite(t: TestContext, files: Record<string, string> = {}) {
  const siteDir = await mkdtemp(path.join(tmpdir(), "wiki-site-"))
  t.after(() => rm(siteDir, { recursive: true, force: true }))
  for (const [file, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(siteDir, file)), { recursive: true })
    await writeFile(path.join(siteDir, file), content)
  }
  return siteDir
}

const NO_HEROES = JSON.stringify({
  items: [],
  totalElements: 0,
  page: { items: [], totalElements: 0 },
  settings: { entities: [] },
})
const failing: RequestListener = (_request, response) => void response.writeHead(500).end("{}")
const noHeroes: RequestListener = (_request, response) =>
  void response.writeHead(200, { "Content-Type": "application/json" }).end(NO_HEROES)

test("the job replaces the whole live site, so an unpublished page does not stay", async (t) => {
  const api = await publicApi(t)
  const distDir = await builtSite(t)
  await mkdir(path.join(distDir, "assets"))
  await writeFile(path.join(distDir, "assets/app-new.js"), "new")
  const siteDir = await liveSite(t, {
    "200.html": "old",
    "assets/app-live.js": "live",
    "assets/app-old.js": "old",
    "hero/removed/index.html": "old",
    [PUBLISHED_BUNDLE]: JSON.stringify(["assets/app-live.js"]),
  })

  const pages = await runPrerenderJob({ distDir, siteDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1 })

  assert.ok(pages > 0)
  assert.match(await readFile(path.join(siteDir, "vi/tuong/airi/index.html"), "utf8"), /<title>[^<]*Airi/)
  assert.equal(await readFile(path.join(siteDir, "200.html"), "utf8"), TEMPLATE)
  assert.equal(await readFile(path.join(siteDir, "assets/app-new.js"), "utf8"), "new")
  assert.equal(await exists(path.join(siteDir, "hero/removed")), false)
  assert.equal(await exists(path.join(siteDir, "sitemap.xml")), true)
})

const DAY = 24 * 60 * 60 * 1000
const listOf = async (siteDir: string) => JSON.parse(await readFile(path.join(siteDir, PUBLISHED_BUNDLE), "utf8"))

test("the bundle of a replaced release stays through later releases until its time is up, for pages already open", async (t) => {
  const start = Date.parse("2026-12-01T00:00:00Z")
  const distDir = await builtSite(t)
  await mkdir(path.join(distDir, "assets"))
  await writeFile(path.join(distDir, "assets/app-new.js"), "new")
  const siteDir = await liveSite(t, {
    "200.html": "live",
    "assets/app-live.js": "live",
    [PUBLISHED_BUNDLE]: JSON.stringify(["assets/app-live.js"]),
  })

  await publishSite(distDir, siteDir, { now: start })
  assert.deepEqual(await listOf(siteDir), {
    live: ["assets/app-new.js"],
    retired: { "assets/app-live.js": "2026-12-01T00:00:00.000Z" },
  })

  const nextDist = await builtSite(t)
  await mkdir(path.join(nextDist, "assets"))
  await writeFile(path.join(nextDist, "assets/app-next.js"), "next")
  await publishSite(nextDist, siteDir, { now: start + DAY })
  assert.equal(await readFile(path.join(siteDir, "assets/app-live.js"), "utf8"), "live")
  assert.equal(await readFile(path.join(siteDir, "assets/app-new.js"), "utf8"), "new")

  await publishSite(nextDist, siteDir, { now: start + BUNDLE_KEEP_MS })
  assert.equal(await exists(path.join(siteDir, "assets/app-live.js")), false)
  assert.equal(await readFile(path.join(siteDir, "assets/app-new.js"), "utf8"), "new")
})

test("a site published before the bundle list existed keeps its bundle for the same time", async (t) => {
  const start = Date.parse("2026-12-01T00:00:00Z")
  const distDir = await builtSite(t)
  const siteDir = await liveSite(t, { "200.html": "old", "assets/app-old.js": "old" })

  await publishSite(distDir, siteDir, { now: start })
  assert.equal(await readFile(path.join(siteDir, "assets/app-old.js"), "utf8"), "old")

  const nextDist = await builtSite(t)
  await mkdir(path.join(nextDist, "assets"))
  await writeFile(path.join(nextDist, "assets/app-next.js"), "next")
  await publishSite(nextDist, siteDir, { now: start + DAY })
  assert.equal(await readFile(path.join(siteDir, "assets/app-old.js"), "utf8"), "old")

  await publishSite(nextDist, siteDir, { now: start + BUNDLE_KEEP_MS })
  assert.equal(await exists(path.join(siteDir, "assets/app-old.js")), false)
})

test("publishing the live release again keeps the bundle of the release before, for tabs still open on it", async (t) => {
  const distDir = await builtSite(t)
  await mkdir(path.join(distDir, "assets"))
  await writeFile(path.join(distDir, "assets/app-live.js"), "live")
  const siteDir = await liveSite(t, {
    "200.html": "live",
    "assets/app-live.js": "live",
    "assets/app-before.js": "before",
    [PUBLISHED_BUNDLE]: JSON.stringify({
      live: ["assets/app-live.js"],
      retired: { "assets/app-before.js": "2026-12-01T00:00:00.000Z" },
    }),
  })

  await publishSite(distDir, siteDir, { now: Date.parse("2026-12-02T00:00:00Z") })

  assert.equal(await readFile(path.join(siteDir, "assets/app-before.js"), "utf8"), "before")
  assert.deepEqual(await listOf(siteDir), {
    live: ["assets/app-live.js"],
    retired: { "assets/app-before.js": "2026-12-01T00:00:00.000Z" },
  })
})

test("a bundle file that comes back in a release is live again and keeps no time", async (t) => {
  const distDir = await builtSite(t)
  await mkdir(path.join(distDir, "assets"))
  await writeFile(path.join(distDir, "assets/app-before.js"), "before")
  const siteDir = await liveSite(t, {
    "200.html": "live",
    "assets/app-live.js": "live",
    "assets/app-before.js": "before",
    [PUBLISHED_BUNDLE]: JSON.stringify({
      live: ["assets/app-live.js"],
      retired: { "assets/app-before.js": "2026-12-01T00:00:00.000Z" },
    }),
  })

  await publishSite(distDir, siteDir, { now: Date.parse("2026-12-20T00:00:00Z") })

  assert.equal(await readFile(path.join(siteDir, "assets/app-before.js"), "utf8"), "before")
  assert.deepEqual(await listOf(siteDir), {
    live: ["assets/app-before.js"],
    retired: { "assets/app-live.js": "2026-12-20T00:00:00.000Z" },
  })
})

test("pages go out after every other file, so a new page finds the bundle it loads", () => {
  assert.deepEqual(pagesLast(["index.html", "assets/app-new.js", "vi/tuong/airi/index.html", "sitemap.xml"]), [
    ["assets/app-new.js", "sitemap.xml"],
    ["index.html", "vi/tuong/airi/index.html"],
  ])
})

test("a failing API on the release already live leaves the site alone and the job reports it", async (t) => {
  const api = await publicApi(t, failing)
  const distDir = await builtSite(t)
  await mkdir(path.join(distDir, "assets"))
  await writeFile(path.join(distDir, "assets/app-live.js"), "live")
  const siteDir = await liveSite(t, {
    "200.html": TEMPLATE,
    "assets/app-live.js": "live",
    "hero/airi/index.html": "old",
    [PUBLISHED_BUNDLE]: JSON.stringify(["assets/app-live.js"]),
  })

  await assert.rejects(runPrerenderJob({ distDir, siteDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1 }))

  assert.equal(await readFile(path.join(siteDir, "hero/airi/index.html"), "utf8"), "old")
})

/** A site on an older release, with a page that loads its bundle; the build next to it brings a new bundle. */
async function newRelease(t: TestContext) {
  const distDir = await builtSite(t)
  await mkdir(path.join(distDir, "assets"))
  await writeFile(path.join(distDir, "assets/app-new.js"), "new")
  const siteDir = await liveSite(t, {
    "200.html": "old",
    "assets/app-live.js": "live",
    "hero/airi/index.html": "old",
    [PUBLISHED_BUNDLE]: JSON.stringify(["assets/app-live.js"]),
  })
  return { distDir, siteDir }
}

test("a new release goes out without pages when prerendering fails, so its bundle never meets an API it cannot read", async (t) => {
  const api = await publicApi(t, failing)
  const { distDir, siteDir } = await newRelease(t)

  await assert.rejects(
    runPrerenderJob({ distDir, siteDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1 }),
    ReleasedWithoutPages,
  )

  assert.equal(await readFile(path.join(siteDir, "200.html"), "utf8"), TEMPLATE)
  assert.equal(await readFile(path.join(siteDir, "assets/app-new.js"), "utf8"), "new")
  assert.equal(await exists(path.join(siteDir, "hero/airi")), false)
  assert.equal(await readFile(path.join(siteDir, "assets/app-live.js"), "utf8"), "live")
})

test("a renderer that cannot even load still lets a new release out", async (t) => {
  const api = await publicApi(t)
  const { distDir, siteDir } = await newRelease(t)
  const loadRenderer = () => Promise.reject(new Error("Cannot find package '@aov/ui'"))

  await assert.rejects(
    runPrerenderJob({ distDir, siteDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1, loadRenderer }),
    (error) => error instanceof ReleasedWithoutPages && /@aov\/ui/.test(error.message),
  )

  assert.equal(await readFile(path.join(siteDir, "200.html"), "utf8"), TEMPLATE)
  assert.equal(api.requests.length, 0)
})

test("the first run leaves a working site even when the API cannot answer yet", async (t) => {
  const api = await publicApi(t, failing)
  const distDir = await builtSite(t)
  const siteDir = await liveSite(t)

  await assert.rejects(runPrerenderJob({ distDir, siteDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1 }))

  assert.equal(await readFile(path.join(siteDir, "200.html"), "utf8"), TEMPLATE)
})

test("a new system with nothing published comes up without pages, on the current bundle", async (t) => {
  const api = await publicApi(t, noHeroes)
  const distDir = await builtSite(t)
  const siteDir = await liveSite(t, { "200.html": "old" })

  assert.equal(await runPrerenderJob({ distDir, siteDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1 }), 0)

  assert.equal(await readFile(path.join(siteDir, "200.html"), "utf8"), TEMPLATE)
})

const noGameplayContext: RequestListener = (_request, response) =>
  void response
    .writeHead(422, { "Content-Type": "application/json" })
    .end(JSON.stringify({ code: "PATCH_CONTEXT_UNAVAILABLE" }))

test("before any patch is live the API refuses to answer, which is a new system and not a fault", async (t) => {
  const api = await publicApi(t, noGameplayContext)
  const distDir = await builtSite(t)
  const siteDir = await liveSite(t)

  assert.equal(await runPrerenderJob({ distDir, siteDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1 }), 0)

  assert.equal(await readFile(path.join(siteDir, "200.html"), "utf8"), TEMPLATE)
})

test("losing the live patch on a site that had pages is a fault, and its pages stay", async (t) => {
  const api = await publicApi(t, noGameplayContext)
  const distDir = await builtSite(t)
  const siteDir = await liveSite(t, { "200.html": "old", "hero/airi/index.html": "old" })

  await assert.rejects(runPrerenderJob({ distDir, siteDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1 }))

  assert.equal(await readFile(path.join(siteDir, "hero/airi/index.html"), "utf8"), "old")
})

test("another 422 from the API stays an error", async (t) => {
  const api = await publicApi(t, (_request, response) => {
    response.writeHead(422, { "Content-Type": "application/json" }).end(JSON.stringify({ code: "SOMETHING_ELSE" }))
  })
  const distDir = await builtSite(t)
  const siteDir = await liveSite(t, { "200.html": "old" })

  await assert.rejects(runPrerenderJob({ distDir, siteDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1 }), /422/)

  assert.equal(await readFile(path.join(siteDir, "200.html"), "utf8"), "old")
})

test("no heroes on a site that had some is a fault, and its pages stay", async (t) => {
  const api = await publicApi(t, noHeroes)
  const distDir = await builtSite(t)
  const siteDir = await liveSite(t, { "200.html": "old", "hero/airi/index.html": "old" })

  await assert.rejects(
    runPrerenderJob({ distDir, siteDir, siteUrl: SITE, apiBase: api.url, retryDelayMs: 1 }),
    /no published heroes/,
  )

  assert.equal(await readFile(path.join(siteDir, "hero/airi/index.html"), "utf8"), "old")
})

test("publishing again touches nothing that did not change and leaves no temporary files", async (t) => {
  const distDir = await builtSite(t)
  const siteDir = await liveSite(t)
  await publishSite(distDir, siteDir)
  const before = await stat(path.join(siteDir, "200.html"))

  await new Promise((resolve) => setTimeout(resolve, 20))
  await publishSite(distDir, siteDir)

  assert.equal((await stat(path.join(siteDir, "200.html"))).mtimeMs, before.mtimeMs)
  assert.deepEqual((await readdir(siteDir)).sort(), [PUBLISHED_BUNDLE, "200.html"].sort())
})

test("a publish leaves what the daily check of the official links wrote", async (t) => {
  const distDir = await builtSite(t)
  const siteDir = await liveSite(t, { [OFFICIAL_LINKS_STATUS]: "{}" })

  await publishSite(distDir, siteDir)

  assert.equal(await exists(path.join(siteDir, OFFICIAL_LINKS_STATUS)), true)
})
