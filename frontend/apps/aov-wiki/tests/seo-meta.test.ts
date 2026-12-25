import assert from "node:assert/strict"
import { test } from "node:test"
import { absoluteUrl, applyPageHead, headTags, structuredData } from "../src/lib/seo/head-tags.ts"
import { parseSiteUrl } from "../src/lib/seo/site-url.ts"
import {
  clampDescription,
  DEFAULT_IMAGE,
  heroMeta,
  homeMeta,
  libraryPageMeta,
  notFoundMeta,
  patchMeta,
  plainText,
  sectionMeta,
  termMeta,
  warehouseEntryMeta,
} from "../src/lib/seo/page-meta.ts"
import { localizedPageMeta } from "../src/lib/seo/localized-meta.ts"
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
  assert.equal(meta.title, "Airi Liên Quân: kỹ năng, trang phục | AthaHub Wiki")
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
  assert.equal(meta.title, "Airi Liên Quân: lên đồ, bảng ngọc, kỹ năng | AthaHub Wiki")
  assert.ok(meta.title.length <= 60)
  assert.equal(heroMeta({ ...hero, hasBuild: true, summary: "" }, "vi-VN").description.includes("lên đồ"), true)
})

test("a renamed hero is still found by the old name, and by the names of other markets", () => {
  const otherNames = { known: ["Batman", "Dơi"], elsewhere: [{ locale: "zh-TW", market: "TW", name: "凱恩" }] }
  const renamed = { ...hero, name: "Kaine", hasBuild: true, otherNames }
  const meta = heroMeta(renamed, "vi-VN")
  assert.equal(meta.title, "Kaine (Batman) Liên Quân: lên đồ, bảng ngọc, kỹ năng | AthaHub Wiki")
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
  assert.equal(attribute(headTags(heroMeta(hero, "en-US"), SITE), "og:site_name"), "AthaHub Wiki")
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
  assert.equal(meta.title, "Áo choàng — Trang bị Liên Quân | AthaHub Wiki")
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
  assert.equal(libraryPageMeta("/hero", "vi-VN")?.title, "Tướng Liên Quân Mobile | AthaHub Wiki")
  assert.equal(libraryPageMeta("/warehouse", "vi-VN")?.path, "/warehouse/items")
  assert.equal(libraryPageMeta("/warehouse/spells", "vi-VN")?.title, "Phụ trợ Liên Quân Mobile | AthaHub Wiki")
  const described = ["/hero/airi", "/skins", "/warehouse/items/ao-choang", "/terms/giap", "/updates/2026-10-30", "/"]
  for (const detail of described) assert.equal(libraryPageMeta(detail, "vi-VN"), null)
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
    "gây 280 (+90%Công vật lý) sát thương",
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
  assert.equal(homeMeta("vi-VN").title, "AthaHub Wiki — Cẩm nang Liên Quân Mobile")
  assert.equal(patchMeta({ code: "c", title: "Giữa mùa" }, "vi-VN").title, "Giữa mùa — Liên Quân Mobile | AthaHub Wiki")
  assert.equal(
    patchMeta({ code: "c", title: "Liên Quân Mobile 30/10" }, "vi-VN").title,
    "Liên Quân Mobile 30/10 | AthaHub Wiki",
  )
  assert.equal(sectionMeta("arcana", "en-US").title, "Arena of Valor arcana | AthaHub Wiki")
})

const structured = (meta: Parameters<typeof headTags>[0]) => {
  const script = headTags(meta, SITE).find(({ tag }) => tag === "script")
  return script?.text ? (JSON.parse(script.text) as { "@graph": Record<string, unknown>[] })["@graph"] : []
}

test("the home page describes the site and its publisher for search results", () => {
  const types = structured(homeMeta("vi-VN")).map((node) => node["@type"])
  assert.deepEqual(types, ["WebSite", "Organization"])
})

test("search results name the domain by its brand, since the pages of Live share it", () => {
  const [site, publisher] = structured(homeMeta("vi-VN"))
  assert.equal(site.name, "AthaHub")
  assert.deepEqual(site.alternateName, ["AthaHub Wiki", new URL(SITE).hostname])
  assert.equal(publisher.name, "AthaHub")
})

test("the home page describes the game by the name readers of its language know", () => {
  assert.match(homeMeta("vi-VN").description, /^Cẩm nang Liên Quân Mobile:/)
  const english = homeMeta("en-US").description
  for (const name of ["Arena of Valor", "Liên Quân Mobile", "RoV", "傳說對決"]) assert.ok(english.includes(name), name)
})

test("the site's own card is drawn in the language of the page", () => {
  assert.equal(sectionMeta("heroes", "vi-VN").image?.url, "/images/og-default.jpg")
  assert.equal(sectionMeta("heroes", "en-US").image?.url, "/images/og-default-en.jpg")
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

test("patch notes are articles dated by when they took effect", () => {
  const article = structured(patchMeta({ code: "c", title: "Giữa mùa", effectiveAt: "2026-10-30" }, "vi-VN")).find(
    (node) => node["@type"] === "Article",
  )
  assert.equal(article?.datePublished, "2026-10-30")
  assert.equal(article?.headline, "Giữa mùa")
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

  assert.equal(document.title, "Trang phục Liên Quân Mobile | AthaHub Wiki")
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
