import assert from "node:assert/strict"
import { test } from "node:test"
import { absoluteUrl, applyPageHead, headTags, renderHeadTags, structuredData } from "../src/lib/seo/head-tags.ts"
import { parseSiteUrl } from "../src/lib/seo/site-url.ts"
import {
  battlePassMeta,
  clampDescription,
  DEFAULT_IMAGE,
  heroMeta,
  homeMeta,
  libraryPageMeta,
  mapMeta,
  notFoundMeta,
  patchMeta,
  plainText,
  sectionMeta,
  shellMeta,
  termMeta,
  warehouseEntryMeta,
} from "../src/lib/seo/page-meta.ts"
import { localizedPageMeta } from "../src/lib/seo/localized-meta.ts"
import { loadPhrases } from "../src/locales/index.ts"
import { wikiSlugLookup } from "@aov/ui/lib/wiki-routes"

const SITE = "https://wiki.example.test"
const splash = {
  currentVersion: { url: "https://cdn.test/airi.jpg", width: 1187, height: 667, mimeType: "image/jpeg" },
}
const hero = {
  code: "airi",
  name: "Airi",
  roles: ["ASSASSIN"],
  title: "Ninja rồng",
  summary: "Xông vào",
  media: { SPLASH: splash },
}
const item = {
  code: "ao-choang",
  content: {
    iconAssetId: "icon",
    translations: [{ locale: "vi-VN", name: "Áo choàng", summary: "Làm chậm", description: "+200 Giáp\n+800 Máu" }],
  },
  media: { icon: { currentVersion: { url: "https://cdn.test/ao.png", width: 100, height: 100 } } },
}
/** The item with an English translation of its own. */
const english = {
  ...item,
  content: {
    ...item.content,
    translations: [...item.content.translations, { locale: "en-US", name: "Cloak", summary: "Slows" }],
  },
}
const lookup = wikiSlugLookup([
  { kind: "hero", id: "h", code: "airi", slugs: { "vi-VN": "airi", "en-US": "airi" } },
  { kind: "item", id: "i", code: "ao-choang", slugs: { "vi-VN": "ao-choang", "en-US": "cloak" } },
])
const attribute = (tags: ReturnType<typeof headTags>, key: string) =>
  tags.find(({ attrs }) => attrs.property === key || attrs.name === key)?.attrs.content

test("the public address is an origin, so a path or a typo cannot produce wrong canonical links", () => {
  assert.equal(parseSiteUrl("https://wiki.example.test"), SITE)
  assert.equal(parseSiteUrl(" https://wiki.example.test/ "), SITE)
  assert.equal(parseSiteUrl("http://localhost:5173"), "http://localhost:5173")
  for (const invalid of [
    "",
    null,
    undefined,
    "wiki.example.test",
    "ftp://x.test",
    "https://x.test/wiki",
    "https://x.test?a=1",
  ])
    assert.equal(parseSiteUrl(invalid), null)
})

test("a hero page names the hero, describes it and previews its own artwork", () => {
  const meta = heroMeta(hero, "vi-VN")
  assert.equal(meta.title, "Airi Liên Quân: kỹ năng, trang phục | AOV WiKi")
  assert.equal(meta.heading, "Airi — Ninja rồng")
  assert.equal(meta.path, "/hero/airi")
  assert.match(meta.description, /^Airi — Ninja rồng: tướng Sát thủ trong Liên Quân Mobile\. Xông vào$/)

  const tags = headTags(meta, SITE)
  assert.equal(attribute(tags, "og:image"), "https://cdn.test/airi.jpg")
  assert.equal(attribute(tags, "og:image:width"), "1187")
  assert.equal(attribute(tags, "og:image:type"), "image/jpeg")
  assert.equal(attribute(tags, "twitter:card"), "summary_large_image")
  assert.equal(tags.find(({ attrs }) => attrs.rel === "canonical")?.attrs.href, `${SITE}/hero/airi`)
  assert.equal(attribute(tags, "robots"), undefined)
})

test("a hero with a published build is titled by what readers search for", () => {
  const meta = heroMeta({ ...hero, hasBuild: true }, "vi-VN")
  assert.equal(meta.title, "Airi Liên Quân: lên đồ, bảng ngọc, kỹ năng | AOV WiKi")
  assert.ok(meta.title.length <= 60)
  assert.equal(heroMeta({ ...hero, hasBuild: true, summary: "" }, "vi-VN").description.includes("lên đồ"), true)
})

test("a renamed hero is still found by the old name, and by the names of other markets", () => {
  const otherNames = { known: ["Batman", "Dơi"], elsewhere: [{ locale: "zh-TW", market: "TW", name: "凱恩" }] }
  const renamed = { ...hero, name: "Kaine", hasBuild: true, otherNames }
  const meta = heroMeta(renamed, "vi-VN")
  assert.equal(meta.title, "Kaine (Batman) Liên Quân: lên đồ, bảng ngọc, kỹ năng | AOV WiKi")
  assert.match(meta.description, /^Kaine \(Batman\) — Ninja rồng: tướng/)
  assert.equal(meta.breadcrumbs?.at(-1)?.name, "Kaine")

  const page = JSON.parse(structuredData(meta, SITE)!)["@graph"].find(
    (node: { "@type": string }) => node["@type"] === "WebPage",
  )
  assert.deepEqual(page.about, { "@type": "Thing", name: "Kaine", alternateName: ["Batman", "Dơi", "凱恩"] })

  // A name of another market alone changes no title, and a form keeps its role in the brackets.
  assert.match(heroMeta({ ...renamed, otherNames: { ...otherNames, known: [] } }, "vi-VN").title, /^Kaine Liên Quân/)
  const form = { key: "mid", label: "Pháp sư", isDefault: false }
  assert.match(heroMeta({ ...renamed, form }, "vi-VN").title, /^Kaine \(Pháp sư\) Liên Quân/)
})

test("a preview card names the site as the style guide writes it", () => {
  assert.equal(attribute(headTags(heroMeta(hero, "en-US"), SITE), "og:site_name"), "AOV WiKi")
})

test("hero artwork prefers the widest image and falls back to the site logo only when there is none", () => {
  const image = (media: Parameters<typeof heroMeta>[0]["media"]) => heroMeta({ ...hero, media }, "vi-VN").image?.url
  const version = (url: string) => ({ currentVersion: { url } })
  assert.equal(image({ SPLASH: version("s"), PORTRAIT: version("p"), HEAD: version("h") }), "s")
  assert.equal(image({ PORTRAIT: version("p"), HEAD: version("h") }), "p")
  assert.equal(image({ HEAD: version("h") }), "h")
  assert.equal(image({}), DEFAULT_IMAGE.url)
})

test("an item page previews a card drawn of the item, which the apps show large", () => {
  const meta = warehouseEntryMeta("items", item, "vi-VN")
  assert.equal(meta.title, "Áo choàng — Trang bị Liên Quân | AOV WiKi")
  assert.equal(meta.path, "/warehouse/items/ao-choang")
  assert.equal(meta.description, "Áo choàng: Trang bị trong Liên Quân Mobile. Làm chậm. +200 Giáp +800 Máu")
  const tags = headTags(meta, SITE)
  assert.match(
    attribute(tags, "og:image") ?? "",
    /^https:\/\/wiki\.example\.test\/share\/entry\/items\/vi\/ao-choang\.jpg\?v=\w+$/,
  )
  assert.equal(attribute(tags, "og:image:width"), "1200")
  assert.equal(attribute(tags, "og:image:height"), "630")
  assert.equal(attribute(tags, "twitter:card"), "summary_large_image")
})

test("an item page keeps the item's own icon as the picture of its structured data", () => {
  const meta = warehouseEntryMeta("items", item, "vi-VN")
  assert.equal(meta.image?.url, "https://cdn.test/ao.png")
})

test("a page names its internal path whatever the language, and browsing scope never changes it", () => {
  for (const locale of ["vi-VN", "en-US"]) assert.equal(heroMeta(hero, locale).path, "/hero/airi")
  assert.equal(sectionMeta("arcana", "en-US").path, "/warehouse/arcana")
  assert.equal(heroMeta(hero, "en-US").locale, "en-US")
  assert.match(heroMeta(hero, "en-US").description, /Assassin hero in Arena of Valor/)
})

test("each language gives a page its own address, with that language's section words and slug", () => {
  assert.equal(localizedPageMeta(heroMeta(hero, "vi-VN"), lookup).path, "/vi/tuong/airi")
  assert.equal(localizedPageMeta(warehouseEntryMeta("items", english, "en-US"), lookup).path, "/en/armory/items/cloak")
  assert.equal(localizedPageMeta(sectionMeta("arcana", "en-US"), lookup).path, "/en/armory/arcana")
  // Before the slug index arrives, the code stands in for the slug.
  assert.equal(
    localizedPageMeta(warehouseEntryMeta("items", english, "en-US"), undefined).path,
    "/en/armory/items/ao-choang",
  )
})

test("a page that shows another language's text stays out of the index", () => {
  // The armory falls back to Vietnamese text when an entry has no English translation.
  assert.equal(localizedPageMeta(warehouseEntryMeta("items", item, "en-US"), lookup).noindex, true)
  assert.equal(localizedPageMeta(warehouseEntryMeta("items", english, "en-US"), lookup).noindex, undefined)
  // An entry without a slug in the language has no name of its own there, whatever its text says.
  const withoutSlug = wikiSlugLookup([{ kind: "item", id: "i", code: "ao-choang", slugs: { "vi-VN": "ao-choang" } }])
  assert.equal(localizedPageMeta(warehouseEntryMeta("items", english, "en-US"), withoutSlug).noindex, true)
  assert.equal(localizedPageMeta(patchMeta({ code: "2026-10-30", title: "Giữa mùa" }, "en-US"), lookup).noindex, true)
  assert.equal(localizedPageMeta(sectionMeta("items", "en-US"), lookup).noindex, undefined)
})

test("library pages take their description from the address alone", () => {
  assert.equal(libraryPageMeta("/hero", "vi-VN")?.title, "Tướng Liên Quân Mobile | AOV WiKi")
  assert.equal(libraryPageMeta("/warehouse", "vi-VN")?.path, "/warehouse/items")
  assert.equal(libraryPageMeta("/warehouse/spells", "vi-VN")?.title, "Phụ trợ Liên Quân Mobile | AOV WiKi")
  const described = [
    "/hero/airi",
    "/skins",
    "/warehouse/items/ao-choang",
    "/terms/giap",
    "/updates/2026-10-30",
    "/battle-pass/95",
    "/",
  ]
  for (const detail of described) assert.equal(libraryPageMeta(detail, "vi-VN"), null)
})

const pass = {
  number: 95,
  theme: "Khế Ước Hoàng Gia",
  when: "01/11 – 30/11/2026",
  skins: [
    { name: "Nữ Hoàng Bất Bại", heroName: "Astrid" },
    { name: "Lãnh Chúa Độc Hành", heroName: "Eland'orr" },
  ],
  art: { media: splash, alt: "Nữ Hoàng Bất Bại — Astrid" },
}

test("a battle pass page names the pass and its skins and previews its finest skin", () => {
  const meta = battlePassMeta(pass, "vi-VN")
  assert.equal(meta.heading, "Sổ sứ mệnh 95: Khế Ước Hoàng Gia")
  assert.equal(meta.title, "Sổ sứ mệnh 95 Liên Quân: Khế Ước Hoàng Gia | AOV WiKi")
  assert.match(meta.description, /^01\/11 – 30\/11\/2026\. Trang phục: Nữ Hoàng Bất Bại \(Astrid\), Lãnh Chúa Độc Hành/)
  assert.equal(meta.path, "/battle-pass/95")
  assert.equal(meta.image?.url, "https://cdn.test/airi.jpg")
})

test("a battle pass without a theme goes by its number", () => {
  assert.equal(battlePassMeta({ ...pass, theme: null }, "en-US").heading, "Battle Pass 95")
})

test("skins of a pass that share a name name it once, with each hero", () => {
  const skins = ["Stuart", "Aoi"].map((heroName) => ({ name: "Đại chiến đỉnh cao", heroName }))
  assert.match(
    battlePassMeta({ ...pass, skins }, "vi-VN").description,
    /Trang phục: Đại chiến đỉnh cao \(Stuart, Aoi\)\./,
  )
})

test("a pass led by a hero names the hero before its skins", () => {
  assert.match(battlePassMeta({ ...pass, hero: "Richter" }, "vi-VN").description, /2026\. Tướng Richter\. Trang phục: /)
})

test("a pass that repeats earlier ones says whose skins it offered", () => {
  const meta = battlePassMeta({ ...pass, again: { from: 73, to: 83 } }, "vi-VN")
  assert.match(meta.description, /Chọn lại trang phục của Sổ sứ mệnh 73–83: Nữ Hoàng Bất Bại \(Astrid\)/)
})

test("every section has its own title and description in both languages", () => {
  const keys = ["heroes", "skins", "items", "enchantments", "arcana", "spells", "updates", "terms", "modes"] as const
  for (const locale of ["vi-VN", "en-US"]) {
    const metas = [...keys.map((key) => sectionMeta(key, locale)), homeMeta(locale)]
    assert.equal(new Set(metas.map((meta) => meta.title)).size, metas.length)
    assert.equal(new Set(metas.map((meta) => meta.description)).size, metas.length)
  }
})

test("game markup never reaches a description", () => {
  assert.equal(
    plainText("gây 280 <color=#C6633E>(+90%Công vật lý)</color> sát thương"),
    "gây 280 (+90% Công vật lý) sát thương",
  )
  assert.equal(
    plainText("<info>Số đầu.</info>\n<example><exampletable>[[1,2]]</exampletable></example>\n<note>Cách nhau.</note>"),
    "Số đầu. Cách nhau.",
  )
  assert.equal(plainText("máu < 30% và > 10%"), "máu < 30% và > 10%")
  assert.equal(plainText(null), "")
  assert.equal(termMeta({ id: "x", name: "X", description: "<info>Một</info>" }, "vi-VN").description, "X: Một")
})

test("long descriptions end on a whole word within the length search engines show", () => {
  const long = "từ ".repeat(100).trim()
  const clamped = clampDescription(long)
  assert.ok(clamped.length <= 160)
  assert.ok(clamped.endsWith("từ…"))
  assert.equal(clampDescription("Ngắn"), "Ngắn")
  assert.ok(heroMeta({ ...hero, summary: long }, "vi-VN").description.length <= 160)
})

test("a patch without a written summary still gets its own description", () => {
  const first = patchMeta({ code: "2026-10-30", title: "Giữa mùa", summary: "", description: null }, "vi-VN")
  const second = patchMeta({ code: "2026-10-15", title: "Đầu mùa", summary: "", description: null }, "vi-VN")
  assert.notEqual(first.description, second.description)
  assert.match(first.description, /2026-10-30/)
  assert.equal(patchMeta({ code: "c", title: null, summary: "Tóm tắt" }, "vi-VN").description, "Tóm tắt")
  assert.equal(patchMeta({ code: "c", title: null }, "vi-VN").heading, "c")
})

test("titles name the game once, also when the patch title already does", () => {
  assert.equal(homeMeta("vi-VN").title, "AOV WiKi — Sổ tay Liên Quân Mobile")
  assert.equal(patchMeta({ code: "c", title: "Giữa mùa" }, "vi-VN").title, "Giữa mùa — Liên Quân Mobile | AOV WiKi")
  assert.equal(
    patchMeta({ code: "c", title: "Liên Quân Mobile 30/10" }, "vi-VN").title,
    "Liên Quân Mobile 30/10 | AOV WiKi",
  )
  assert.equal(sectionMeta("arcana", "en-US").title, "Arena of Valor arcana | AOV WiKi")
})

const structured = (meta: Parameters<typeof headTags>[0]) => {
  const script = headTags(meta, SITE).find(({ tag }) => tag === "script")
  return script?.text ? (JSON.parse(script.text) as { "@graph": Record<string, unknown>[] })["@graph"] : []
}

test("a title follows the order of words of its language, with a capital first", async () => {
  await Promise.all([loadPhrases("zh-TW"), loadPhrases("th-TH"), loadPhrases("id-ID")])
  assert.equal(sectionMeta("terms", "id-ID").title, "Daftar istilah Arena of Valor | AOV WiKi")
  assert.equal(sectionMeta("terms", "th-TH").title, "คำศัพท์ RoV | AOV WiKi")
  assert.equal(sectionMeta("terms", "zh-TW").title, "傳說對決用語表 | AOV WiKi")
})

test("the home page describes the site and its publisher for search results", () => {
  const types = structured(homeMeta("vi-VN")).map((node) => node["@type"])
  assert.deepEqual(types, ["WebSite", "Organization"])
})

test("a page below the home page carries its breadcrumb trail with canonical addresses", () => {
  const [trail] = structured(localizedPageMeta(warehouseEntryMeta("items", item, "vi-VN"), lookup))
  assert.equal(trail["@type"], "BreadcrumbList")
  assert.deepEqual(
    (trail.itemListElement as { name: string; item: string }[]).map(({ name, item }) => [name, item]),
    [
      ["Trang chủ", `${SITE}/vi/`],
      ["Trang bị", `${SITE}/vi/kho/trang-bi`],
      ["Áo choàng", `${SITE}/vi/kho/trang-bi/ao-choang`],
    ],
  )
})

test("patch notes are articles dated by when they took effect, published by the site in full", () => {
  const article = structured(patchMeta({ code: "c", title: "Giữa mùa", effectiveAt: "2026-10-30" }, "vi-VN")).find(
    (node) => node["@type"] === "Article",
  )
  assert.equal(article?.datePublished, "2026-10-30")
  assert.equal(article?.headline, "Giữa mùa (30/10/2026)")
  assert.equal(article?.inLanguage, "vi-VN")
  // An article read on its own names who wrote it; the API keeps no time a patch's notes last changed.
  const publisher = {
    "@type": "Organization",
    "@id": `${SITE}/#organization`,
    name: "AOV WiKi",
    url: `${SITE}/`,
    logo: `${SITE}/images/mole-logo-v4.png`,
  }
  assert.deepEqual(article?.publisher, publisher)
  assert.deepEqual(article?.author, publisher)
  assert.equal(article?.dateModified, undefined)
})

/** A patch as GET /patches sends it: Thailand got it a day before Vietnam, where it went live at 3 in the morning. */
const midSeason = {
  code: "2026-12-10",
  title: "Điều chỉnh giữa mùa lần 5",
  summary: "Cân bằng 12 tướng và 5 trang bị.",
  effectiveAt: "2026-12-09T20:00:00Z",
  markets: [
    { region: "TH", timeZone: "Asia/Bangkok", effectiveOn: "2026-12-09" },
    { region: "VN", timeZone: "Asia/Ho_Chi_Minh", effectiveAt: "2026-12-09T20:00:00Z" },
  ],
}

test("a patch's title, description and article carry the day it reached Vietnam, read on Vietnam's calendar", () => {
  const vietnamese = patchMeta(midSeason, "vi-VN")
  assert.equal(vietnamese.title, "Điều chỉnh giữa mùa lần 5 (10/12/2026) — Liên Quân Mobile | AOV WiKi")
  assert.equal(vietnamese.heading, "Điều chỉnh giữa mùa lần 5 (10/12/2026)")
  assert.equal(vietnamese.description, "Cập nhật Liên Quân Mobile ngày 10/12/2026: Cân bằng 12 tướng và 5 trang bị.")
  assert.equal(vietnamese.published, "2026-12-09T20:00:00Z")
  const english = patchMeta(midSeason, "en-US")
  assert.equal(english.title, "Điều chỉnh giữa mùa lần 5 (December 10, 2026) — Arena of Valor | AOV WiKi")
  assert.match(english.description, /^Arena of Valor update of December 10, 2026: /)
  // A market that only knows the day is read as written, and a title that already says the day keeps its words.
  const byDay = { ...midSeason, markets: [{ region: "VN", timeZone: "Asia/Ho_Chi_Minh", effectiveOn: "2026-12-11" }] }
  assert.equal(patchMeta(byDay, "vi-VN").heading, "Điều chỉnh giữa mùa lần 5 (11/12/2026)")
  assert.equal(patchMeta(byDay, "vi-VN").published, "2026-12-11")
  for (const title of ["Liên Quân Mobile 30/10", "Cập nhật ngày 10 tháng 12", "Patch of December 10", "Bản 2026-12-10"])
    assert.equal(patchMeta({ ...midSeason, title }, "vi-VN").heading, title, title)
  // Without a day the description falls back to the patch's own words.
  const undated = patchMeta({ code: "c", title: "Giữa mùa", summary: "Tóm tắt" }, "vi-VN")
  assert.equal(undated.heading, "Giữa mùa")
  assert.equal(undated.description, "Tóm tắt")
  assert.match(
    patchMeta({ ...midSeason, summary: null, description: null }, "vi-VN").description,
    /^Cập nhật Liên Quân Mobile ngày 10\/12\/2026: Điều chỉnh giữa mùa lần 5 — tướng/,
  )
})

test("the app's head of a patch is the static page's, both from patchMeta", () => {
  const app = localizedPageMeta(patchMeta(midSeason, "vi-VN"), lookup)
  assert.equal(app.path, "/vi/cap-nhat/2026-12-10")
  const article = structured(app).find((node) => node["@type"] === "Article")
  assert.equal(article?.headline, "Điều chỉnh giữa mùa lần 5 (10/12/2026)")
  assert.equal(article?.mainEntityOfPage, `${SITE}/vi/cap-nhat/2026-12-10`)
})

test("the test server has its own indexable page under the patch notes", () => {
  const meta = localizedPageMeta(libraryPageMeta("/updates/test-server", "vi-VN")!, lookup)
  assert.equal(meta.path, "/vi/cap-nhat/may-chu-thu-nghiem")
  assert.equal(meta.title, "Máy chủ thử nghiệm Liên Quân Mobile | AOV WiKi")
  assert.equal(meta.noindex, undefined)
  assert.equal(
    localizedPageMeta(libraryPageMeta("/updates/test-server", "en-US")!, lookup).path,
    "/en/updates/test-server",
  )
})

test("structured data cannot close its script tag and is left out of pages kept from the index", () => {
  const meta = { ...homeMeta("vi-VN"), description: "</script><b>" }
  const text = headTags(meta, SITE).find(({ tag }) => tag === "script")?.text ?? ""
  assert.ok(!text.includes("<"))
  assert.equal(structured(notFoundMeta("vi-VN", "/hero/none", "heroes")).length, 0)
  assert.equal(
    headTags(homeMeta("vi-VN"), null).find(({ tag }) => tag === "script"),
    undefined,
  )
})

test("a build without a public address and a missing page both stay out of the index", () => {
  const unaddressed = headTags(homeMeta("vi-VN"), null)
  assert.equal(attribute(unaddressed, "robots"), "noindex")
  assert.equal(
    unaddressed.find(({ attrs }) => attrs.rel === "canonical"),
    undefined,
  )
  assert.equal(attribute(unaddressed, "og:url"), undefined)
  // A same-origin image cannot be made absolute without an address.
  assert.equal(attribute(unaddressed, "og:image"), undefined)

  const missing = headTags(notFoundMeta("vi-VN", "/hero/none", "heroes"), SITE)
  assert.equal(attribute(missing, "robots"), "noindex")
  assert.equal(
    missing.find(({ attrs }) => attrs.rel === "canonical"),
    undefined,
  )
})

test("media stored as a same-origin path becomes absolute for previews", () => {
  assert.equal(absoluteUrl("/media/a/b.png", SITE), `${SITE}/media/a/b.png`)
  assert.equal(absoluteUrl("https://cdn.test/a.png", SITE), "https://cdn.test/a.png")
  assert.equal(absoluteUrl("https://cdn.test/a.png", null), "https://cdn.test/a.png")
  assert.equal(absoluteUrl("/media/a.png", null), null)
})

test("client navigation replaces the static page's tags instead of adding to them", () => {
  class FakeElement {
    readonly attributes = new Map<string, string>()
    removed = false
    textContent = ""
    setAttribute(name: string, value: string) {
      this.attributes.set(name, value)
    }
    remove() {
      this.removed = true
    }
  }
  const stale = new FakeElement()
  stale.setAttribute("name", "robots")
  stale.setAttribute("data-seo", "")
  const appended: FakeElement[] = []
  const document = {
    title: "before",
    createElement: () => new FakeElement(),
    head: {
      querySelectorAll: () => [stale, ...appended.filter((element) => !element.removed)],
      append: (element: FakeElement) => appended.push(element),
    },
  }

  applyPageHead(document as unknown as Document, heroMeta(hero, "vi-VN"), SITE)
  applyPageHead(document as unknown as Document, sectionMeta("skins", "vi-VN"), SITE)

  assert.equal(document.title, "Trang phục Liên Quân Mobile | AOV WiKi")
  assert.equal(stale.removed, true)
  const live = appended.filter((element) => !element.removed)
  const contents = live.map((element) => element.attributes.get("content") ?? element.attributes.get("href"))
  assert.ok(contents.includes(`${SITE}/skins`))
  assert.ok(!contents.includes(`${SITE}/hero/airi`))
  assert.equal(live.filter((element) => element.attributes.get("name") === "description").length, 1)
  assert.ok(live.every((element) => element.attributes.has("data-seo")))
})

test("the first page keeps the language links its static page listed, and later pages carry none", () => {
  const element = (attributes: Record<string, string>) => {
    const map = new Map(Object.entries({ "data-seo": "", ...attributes }))
    return {
      removed: false,
      getAttribute: (name: string) => map.get(name) ?? null,
      hasAttribute: (name: string) => map.has(name),
      setAttribute: (name: string, value: string) => void map.set(name, value),
      remove() {
        this.removed = true
      },
    }
  }
  const page = (keepAlternates: boolean, meta = heroMeta(hero, "vi-VN")) => {
    const alternate = element({ rel: "alternate", hreflang: "en", href: `${SITE}/en/hero/airi` })
    const document = {
      title: "",
      createElement: () => element({}),
      head: { querySelectorAll: () => [alternate], append() {} },
    }
    applyPageHead(document as unknown as Document, meta, SITE, { keepAlternates })
    return alternate.removed
  }
  assert.equal(page(true), false)
  assert.equal(page(false), true)
  assert.equal(page(true, { ...heroMeta(hero, "vi-VN"), noindex: true }), true)
})

test("the app shell previews the site's card for any address it stands for, names none and is not indexed", () => {
  const tags = headTags(shellMeta("vi-VN"), SITE)
  const find = (key: string) => tags.find(({ attrs }) => (attrs.rel ?? attrs.name ?? attrs.property) === key)?.attrs
  assert.equal(find("og:title")?.content, "AOV WiKi — Sổ tay Liên Quân Mobile")
  assert.equal(find("og:image")?.content, `${SITE}/images/og-default.jpg`)
  assert.equal(find("og:image:width")?.content, "1200")
  assert.equal(find("twitter:card")?.content, "summary_large_image")
  assert.equal(find("robots")?.content, "noindex")
  assert.equal(find("canonical"), undefined)
  assert.equal(find("og:url"), undefined, "a preview keeps the address that was shared")
  assert.ok(!tags.some(({ tag }) => tag === "script"))
  const html = renderHeadTags(shellMeta("vi-VN"), SITE)
  assert.ok(html.includes(`<meta data-seo property="og:image" content="${SITE}/images/og-default.jpg" />`))
})

/** The value of one tag of a head, by the name it is read by. */
const tagOf = (meta: Parameters<typeof headTags>[0], key: string) =>
  headTags(meta, SITE).find(({ attrs }) => (attrs.rel ?? attrs.name ?? attrs.property) === key)?.attrs.content

test("a section's card names the game, since a shared link shows its heading alone", () => {
  assert.equal(sectionMeta("heroes", "vi-VN").heading, "Tướng Liên Quân Mobile")
  assert.equal(sectionMeta("videos", "en-US").heading, "Arena of Valor videos")
  assert.equal(tagOf(sectionMeta("battlePass", "vi-VN"), "og:title"), "Sổ sứ mệnh Liên Quân Mobile")
  assert.equal(sectionMeta("heroes", "vi-VN").title, "Tướng Liên Quân Mobile | AOV WiKi")
})

test("an English page previews the site's card with its words in English", () => {
  assert.equal(tagOf(sectionMeta("updates", "en-US"), "og:image"), `${SITE}/images/og-default-en.jpg`)
  assert.equal(tagOf(sectionMeta("updates", "en-US"), "og:image:alt"), "AOV WiKi — Arena of Valor handbook")
  assert.equal(tagOf(sectionMeta("updates", "vi-VN"), "og:image"), `${SITE}/images/og-default.jpg`)
})

test("a section's page previews a card drawn of the section, while its structured data keeps the site's", () => {
  const arcana = sectionMeta("arcana", "vi-VN")
  assert.match(tagOf(arcana, "og:image")!, /^https:\/\/wiki\.example\.test\/share\/section\/arcana\/vi\.jpg\?v=\w+$/)
  assert.equal(tagOf(arcana, "og:image:width"), "1200")
  assert.equal(tagOf(arcana, "og:image:alt"), arcana.heading)
  assert.equal(tagOf(arcana, "twitter:card"), "summary_large_image")
  assert.equal(arcana.image?.url, "/images/og-default.jpg")
  assert.match(tagOf(sectionMeta("modes", "en-US"), "og:image")!, /\/share\/section\/modes\/en\.jpg\?v=/)
})

test("a section's card is drawn in English for languages its letters do not cover, and its address follows its words", () => {
  const card = (key: Parameters<typeof sectionMeta>[0], locale: string) => tagOf(sectionMeta(key, locale), "og:image")
  assert.equal(card("spells", "th-TH"), card("spells", "en-US"))
  assert.notEqual(card("spells", "vi-VN"), card("spells", "en-US"))
  assert.notEqual(card("spells", "en-US")!.split("v=")[1], card("arcana", "en-US")!.split("v=")[1])
})

test("the patch notes keep the site's card, since each patch shows its own", () => {
  assert.equal(sectionMeta("updates", "vi-VN").card, undefined)
})

test("a map previews the drawing it is laid over, with its own words when it has them", () => {
  const map = { code: "dai-chien", modeName: "Đại chiến 5v5", name: "Thung lũng", summary: "<b>Ba</b> đường." }
  const drawn = mapMeta({ ...map, art: { url: "https://cdn.test/map.png", width: 2048, height: 1024 } }, "vi-VN")
  assert.equal(tagOf(drawn, "og:image"), "https://cdn.test/map.png")
  assert.equal(tagOf(drawn, "twitter:card"), "summary_large_image")
  assert.equal(drawn.description, "Ba đường.")
  const bare = mapMeta({ code: "dai-chien", modeName: "Đại chiến 5v5" }, "vi-VN")
  assert.equal(tagOf(bare, "og:image"), `${SITE}/images/og-default.jpg`)
  assert.match(bare.description, /^Bản đồ chế độ Đại chiến 5v5: vị trí trụ/)
})

test("a patch previews its drawn picture and keeps the art of its head for search", () => {
  const patch = { code: "2026-12-10", title: "Điều chỉnh giữa mùa lần 5" }
  const art = patchMeta(patch, "vi-VN", splash.currentVersion)
  assert.equal(art.image?.url, "https://cdn.test/airi.jpg")
  assert.equal(tagOf(art, "og:image"), `${SITE}/share/patch/vi/2026-12-10.jpg`)
  assert.equal(tagOf(art, "og:image:alt"), "Điều chỉnh giữa mùa lần 5")
  // The pictures have no Chinese or Thai letters, so those languages show the English one.
  assert.equal(tagOf(patchMeta(patch, "th-TH"), "og:image"), `${SITE}/share/patch/en/2026-12-10.jpg`)
})
