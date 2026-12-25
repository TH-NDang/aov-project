import assert from "node:assert/strict"
import test from "node:test"

import {
  localizeWikiPath,
  wikiAddressSubject,
  wikiEntryPath,
  wikiLocaleOf,
  wikiPageUrl,
  readWikiAddress,
  wikiAddressLocale,
  wikiPathSubject,
  wikiSlugLookup,
  withWikiPathSubject,
} from "../src/lib/wiki-routes.ts"

const lookup = wikiSlugLookup([
  {
    kind: "hero",
    id: "6f1c0d1e-0000-4000-8000-000000000001",
    code: "wukong",
    slugs: { "en-US": "wukong", "vi-VN": "ngo-khong" },
    retired: { "vi-VN": ["ton-ngo-khong"] },
    aliases: ["ngo-khong"],
  },
  { kind: "hero", id: "6f1c0d1e-0000-4000-8000-000000000002", code: "flowborn", slugs: { "vi-VN": "flowborn" } },
  {
    kind: "spell",
    id: "6f1c0d1e-0000-4000-8000-000000000003",
    code: "cap-cuu",
    slugs: { "en-US": "heal", "vi-VN": "cap-cuu" },
  },
  { kind: "item", id: "6f1c0d1e-0000-4000-8000-000000000004", code: "bang-nhan", slugs: { "vi-VN": "bang-nhan" } },
  {
    kind: "term",
    id: null,
    code: "sat-thuong-vat-ly",
    slugs: { "en-US": "physical-damage", "vi-VN": "sat-thuong-vat-ly" },
  },
  {
    kind: "mode",
    id: "6f1c0d1e-0000-4000-8000-000000000005",
    code: "co-lien-quan",
    slugs: { "vi-VN": "co-lien-quan" },
  },
])

test("an internal path gets the section words and slug of each language", () => {
  assert.equal(localizeWikiPath("/hero/wukong", "vi-VN", lookup), "/vi/tuong/ngo-khong")
  assert.equal(localizeWikiPath("/hero/wukong", "en-US", lookup), "/en/hero/wukong")
  assert.equal(localizeWikiPath("/warehouse/spells/cap-cuu", "vi-VN", lookup), "/vi/kho/phu-tro/cap-cuu")
  assert.equal(localizeWikiPath("/warehouse/spells/cap-cuu", "en-US", lookup), "/en/armory/spells/heal")
  assert.equal(localizeWikiPath("/terms/sat-thuong-vat-ly", "en-US", lookup), "/en/glossary/physical-damage")
  assert.equal(localizeWikiPath("/map/co-lien-quan", "vi-VN", lookup), "/vi/ban-do/co-lien-quan")
})

test("the query, hash and the segments after the entry stay", () => {
  assert.equal(
    localizeWikiPath("/hero/flowborn/mid?region=TH#skills", "vi-VN", lookup),
    "/vi/tuong/flowborn/mid?region=TH#skills",
  )
  assert.equal(localizeWikiPath("/modes/co-lien-quan/units", "en-US", lookup), "/en/modes/co-lien-quan/units")
  assert.equal(localizeWikiPath("/?term=x", "en-US", lookup), "/en/?term=x")
})

test("an entry without a slug in a language, or an unloaded index, keeps its code", () => {
  assert.equal(localizeWikiPath("/warehouse/items/bang-nhan", "en-US", lookup), "/en/armory/items/bang-nhan")
  assert.equal(localizeWikiPath("/hero/wukong", "vi-VN"), "/vi/tuong/wukong")
  assert.equal(localizeWikiPath("/updates/2026-10-30", "vi-VN", lookup), "/vi/cap-nhat/2026-10-30")
})

test("the test server page of the patch notes is written in each language and reads back", () => {
  assert.equal(localizeWikiPath("/updates/test-server", "vi-VN", lookup), "/vi/cap-nhat/may-chu-thu-nghiem")
  assert.equal(localizeWikiPath("/updates/test-server", "en-US", lookup), "/en/updates/test-server")
  assert.deepEqual(readWikiAddress("/vi/cap-nhat/may-chu-thu-nghiem", lookup), {
    kind: "page",
    locale: "vi-VN",
    internalPath: "/updates/test-server",
    canonical: "/vi/cap-nhat/may-chu-thu-nghiem",
  })
  assert.equal(readWikiAddress("/vi/cap-nhat/test-server", lookup).canonical, "/vi/cap-nhat/may-chu-thu-nghiem")
  assert.equal(readWikiAddress("/en/updates/may-chu-thu-nghiem", lookup).canonical, "/en/updates/test-server")
})

test("an id, a legacy code and an earlier slug all give the current slug", () => {
  assert.equal(localizeWikiPath("/hero/6f1c0d1e-0000-4000-8000-000000000001", "vi-VN", lookup), "/vi/tuong/ngo-khong")
  assert.equal(
    localizeWikiPath("/warehouse/spells/6f1c0d1e-0000-4000-8000-000000000003", "en-US", lookup),
    "/en/armory/spells/heal",
  )
  assert.equal(localizeWikiPath("/hero/ton-ngo-khong", "vi-VN", lookup), "/vi/tuong/ngo-khong")
})

test("addresses with a prefix, other sites and the login callback are left alone", () => {
  assert.equal(localizeWikiPath("/en/hero/wukong", "vi-VN", lookup), "/en/hero/wukong")
  assert.equal(localizeWikiPath("/auth/callback?code=1", "en-US", lookup), "/auth/callback?code=1")
  assert.equal(localizeWikiPath("https://example.com/hero", "vi-VN", lookup), "https://example.com/hero")
  assert.equal(localizeWikiPath("#skills", "vi-VN", lookup), "#skills")
})

test("an address reads back to its internal path and canonical address", () => {
  assert.deepEqual(readWikiAddress("/vi/tuong/ngo-khong", lookup), {
    kind: "page",
    locale: "vi-VN",
    internalPath: "/hero/wukong",
    canonical: "/vi/tuong/ngo-khong",
  })
  assert.deepEqual(readWikiAddress("/en/armory/spells/heal", lookup), {
    kind: "page",
    locale: "en-US",
    internalPath: "/warehouse/spells/cap-cuu",
    canonical: "/en/armory/spells/heal",
  })
})

test("codes, other languages' slugs and words, and earlier slugs lead to the canonical address", () => {
  for (const address of [
    "/vi/tuong/wukong",
    "/vi/hero/ngo-khong",
    "/vi/tuong/ton-ngo-khong",
    "/vi/tuong/6f1c0d1e-0000-4000-8000-000000000001",
  ]) {
    const read = readWikiAddress(address, lookup)
    assert.equal(read.internalPath, "/hero/wukong", address)
    assert.equal(read.canonical, "/vi/tuong/ngo-khong", address)
  }
  assert.equal(readWikiAddress("/en/armory/phu-tro/cap-cuu", lookup).canonical, "/en/armory/spells/heal")
  assert.equal(readWikiAddress("/vi/armory/spells/heal", lookup).canonical, "/vi/kho/phu-tro/cap-cuu")
})

test("a slug of the reader's language wins over the same slug in another", () => {
  const shared = wikiSlugLookup([
    { kind: "item", id: "a", code: "a", slugs: { "vi-VN": "khien", "en-US": "shield" } },
    { kind: "item", id: "b", code: "b", slugs: { "vi-VN": "shield" } },
  ])
  assert.equal(readWikiAddress("/vi/kho/trang-bi/shield", shared).internalPath, "/warehouse/items/b")
  assert.equal(readWikiAddress("/en/armory/items/shield", shared).internalPath, "/warehouse/items/a")
})

test("the language root, section roots and unknown pages read too", () => {
  assert.deepEqual(readWikiAddress("/en", lookup), {
    kind: "page",
    locale: "en-US",
    internalPath: "/",
    canonical: "/en/",
  })
  assert.equal(readWikiAddress("/vi/", lookup).canonical, "/vi/")
  assert.equal(readWikiAddress("/vi/tuong/", lookup).canonical, "/vi/tuong")
  assert.equal(readWikiAddress("/vi/kho", lookup).internalPath, "/warehouse")
  assert.equal(readWikiAddress("/en/nothing-here", lookup).internalPath, "/nothing-here")
})

test("addresses without a prefix are legacy ones, except the login callback", () => {
  assert.deepEqual(readWikiAddress("/hero/wukong", lookup), { kind: "legacy", internalPath: "/hero/wukong" })
  assert.deepEqual(readWikiAddress("/wiki/hero/wukong", lookup), { kind: "legacy", internalPath: "/hero/wukong" })
  assert.deepEqual(readWikiAddress("/wiki", lookup), { kind: "legacy", internalPath: "/" })
  assert.deepEqual(readWikiAddress("/wiki/", lookup), { kind: "legacy", internalPath: "/" })
  assert.deepEqual(readWikiAddress("/Wiki/terms", lookup), { kind: "legacy", internalPath: "/terms" })
  assert.deepEqual(readWikiAddress("/wiki//evil.example/x", lookup), {
    kind: "legacy",
    internalPath: "/evil.example/x",
  })
  assert.deepEqual(readWikiAddress("/wiki/\\evil.example", lookup), { kind: "legacy", internalPath: "/evil.example" })
  assert.deepEqual(readWikiAddress("/wikipedia", lookup), { kind: "legacy", internalPath: "/wikipedia" })
  assert.deepEqual(readWikiAddress("/auth/callback", lookup), { kind: "fixed", internalPath: "/auth/callback" })
})

test("a /wiki after the language prefix leads home, or to the page written after it", () => {
  assert.deepEqual(readWikiAddress("/vi/wiki", lookup), {
    kind: "page",
    locale: "vi-VN",
    internalPath: "/",
    canonical: "/vi/",
  })
  assert.equal(readWikiAddress("/en/wiki/", lookup).canonical, "/en/")
  assert.equal(readWikiAddress("/vi/Wiki", lookup).canonical, "/vi/")
  assert.equal(readWikiAddress("/vi/wiki/tuong/ngo-khong", lookup).internalPath, "/hero/wukong")
  assert.equal(readWikiAddress("/en/wiki/hero/ngo-khong", lookup).canonical, "/en/hero/wukong")
})

test("an internal path names the entry it is about", () => {
  assert.deepEqual(wikiPathSubject("/hero/flowborn/mid"), { kind: "hero", code: "flowborn" })
  assert.deepEqual(wikiPathSubject("/warehouse/arcana/do-1?x=1"), { kind: "arcana", code: "do-1" })
  assert.deepEqual(wikiPathSubject("/map/5v5"), { kind: "mode", code: "5v5" })
  assert.equal(wikiPathSubject("/warehouse/items"), undefined)
  assert.equal(wikiPathSubject("/updates/2026-10-30"), undefined)
  assert.equal(withWikiPathSubject("/hero/wukong/mid?x=1", "ton-ngo-khong"), "/hero/ton-ngo-khong/mid?x=1")
  assert.equal(withWikiPathSubject("/warehouse/items", "x"), "/warehouse/items")
  assert.equal(wikiAddressLocale("/en/hero"), "en-US")
  assert.equal(wikiAddressLocale("/hero"), undefined)
})

test("another site links a page in the reader's language, under the Wiki's own address", () => {
  assert.equal(
    wikiPageUrl("https://athahub.com", "/hero/wukong", "vi-VN", lookup),
    "https://athahub.com/vi/tuong/ngo-khong",
  )
  assert.equal(
    wikiPageUrl("https://athahub.com/", wikiEntryPath("spell", "cap-cuu"), "en", lookup),
    "https://athahub.com/en/armory/spells/heal",
  )
  assert.equal(wikiPageUrl("https://example.test/wiki", "/contact", "th-TH"), "https://example.test/wiki/th-th/contact")
  assert.equal(wikiPageUrl("https://example.test/wiki", "/contact", "ja-JP"), "https://example.test/wiki/vi/lien-he")
  assert.equal(
    wikiPageUrl("https://athahub.com", wikiEntryPath("item", "a b"), "vi-VN"),
    "https://athahub.com/vi/kho/trang-bi/a%20b",
  )
  assert.equal(wikiLocaleOf("en-GB"), "en-US")
  assert.equal(wikiLocaleOf(undefined), "vi-VN")
})

test("any address of an entry names it, with the index entry when the index is known", () => {
  assert.equal(wikiAddressSubject("/en/hero/wukong", lookup)?.entry?.code, "wukong")
  assert.equal(wikiAddressSubject("/hero/6f1c0d1e-0000-4000-8000-000000000001", lookup)?.entry?.code, "wukong")
  assert.deepEqual(wikiAddressSubject("/vi/kho/trang-bi/x"), { kind: "item", code: "x", entry: undefined })
  assert.equal(wikiAddressSubject("/vi/kho/trang-bi"), undefined)
})

test("the armory's Build page names its hero by the hero's slug in each language", () => {
  assert.equal(
    localizeWikiPath("/warehouse/builds/wukong?items=a,b", "vi-VN", lookup),
    "/vi/kho/build/ngo-khong?items=a,b",
  )
  assert.equal(localizeWikiPath("/warehouse/builds", "en-US", lookup), "/en/armory/builds")
  assert.deepEqual(readWikiAddress("/en/armory/builds/ngo-khong", lookup), {
    kind: "page",
    locale: "en-US",
    internalPath: "/warehouse/builds/wukong",
    canonical: "/en/armory/builds/wukong",
  })
  assert.deepEqual(wikiPathSubject("/warehouse/builds/wukong"), { kind: "hero", code: "wukong" })
})
