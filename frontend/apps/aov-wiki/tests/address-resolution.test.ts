import assert from "node:assert/strict"
import { test } from "node:test"
import { wikiSlugLookup } from "@aov/ui/lib/wiki-routes"
import { resolveWikiAddress, type AddressContext } from "../src/lib/address-resolution.ts"

const lookup = wikiSlugLookup([
  { kind: "hero", id: "h", code: "wukong", slugs: { "vi-VN": "ngo-khong", "en-US": "wukong" } },
])
const loaded: AddressContext = { lookup, indexSettled: true, savedLocale: undefined, prerendered: undefined }
const loading: AddressContext = {
  lookup: undefined,
  indexSettled: false,
  savedLocale: undefined,
  prerendered: undefined,
}
const at = (address: string) => {
  const url = new URL(address, "https://wiki.example.test")
  return { pathname: url.pathname, search: url.search, hash: url.hash }
}

test("a canonical address shows its page at the internal path", () => {
  assert.deepEqual(resolveWikiAddress(at("/vi/tuong/ngo-khong?region=TH#skills"), loaded), {
    kind: "render",
    locale: "vi-VN",
    internalPath: "/hero/wukong",
    search: "?region=TH",
    replaceWith: undefined,
  })
})

test("a code, another language's slug or the old language parameter is replaced by the canonical address", () => {
  assert.equal(resolveWikiAddress(at("/vi/tuong/wukong#skills"), loaded).replaceWith, "/vi/tuong/ngo-khong#skills")
  assert.equal(resolveWikiAddress(at("/en/hero/ngo-khong"), loaded).replaceWith, "/en/hero/wukong")
  const withParameter = resolveWikiAddress(at("/en/hero/wukong?locale=vi-VN&region=TH"), loaded)
  assert.equal(withParameter.kind === "render" && withParameter.search, "?region=TH")
  assert.equal(withParameter.kind === "render" && withParameter.replaceWith, "/en/hero/wukong?region=TH")
})

test("an address from before the languages moves to the language it asked for, else the reader's last one", () => {
  assert.deepEqual(resolveWikiAddress(at("/hero/wukong?locale=en-US&region=TH#skills"), loaded), {
    kind: "redirect",
    to: "/en/hero/wukong?region=TH#skills",
  })
  assert.deepEqual(resolveWikiAddress(at("/hero/wukong"), { ...loaded, savedLocale: "en-US" }), {
    kind: "redirect",
    to: "/en/hero/wukong",
  })
  assert.deepEqual(resolveWikiAddress(at("/wiki/hero/wukong"), loaded), { kind: "redirect", to: "/vi/tuong/ngo-khong" })
  assert.deepEqual(resolveWikiAddress(at("/"), loaded), { kind: "redirect", to: "/vi/" })
  // People type /wiki for the home page; it opens the home page in the language they chose.
  assert.deepEqual(resolveWikiAddress(at("/Wiki/"), { ...loaded, savedLocale: "en-US" }), {
    kind: "redirect",
    to: "/en/",
  })
  assert.deepEqual(resolveWikiAddress(at("/wiki?locale=en-US"), loaded), { kind: "redirect", to: "/en/" })
})

test("/wiki after the language is replaced by the home page of that language", () => {
  assert.deepEqual(resolveWikiAddress(at("/vi/wiki"), loaded), {
    kind: "render",
    locale: "vi-VN",
    internalPath: "/",
    search: "",
    replaceWith: "/vi/",
  })
  assert.equal(resolveWikiAddress(at("/en/wiki/?region=TH"), loaded).replaceWith, "/en/?region=TH")
})

test("the login callback keeps its one address", () => {
  const callback = resolveWikiAddress(at("/auth/callback?code=1"), { ...loaded, savedLocale: "en-US" })
  assert.deepEqual(callback, { kind: "render", locale: "en-US", internalPath: "/auth/callback", search: "?code=1" })
})

test("an entry's address waits for the slug index unless the static page already named its page", () => {
  assert.deepEqual(resolveWikiAddress(at("/vi/tuong/ngo-khong"), loading), { kind: "wait" })
  assert.deepEqual(resolveWikiAddress(at("/vi/tuong/ngo-khong"), { ...loading, prerendered: "/hero/wukong" }), {
    kind: "render",
    locale: "vi-VN",
    internalPath: "/hero/wukong",
    search: "",
  })
  // A page about no entry needs no index, and a failed index shows the address as it is.
  assert.equal(resolveWikiAddress(at("/en/armory/items"), loading).kind, "render")
  const failed = resolveWikiAddress(at("/vi/tuong/ngo-khong"), { ...loading, indexSettled: true })
  assert.equal(failed.kind === "render" && failed.internalPath, "/hero/ngo-khong")
})

test("a link sent in another language opens in the reader's, with its version, market and place kept", () => {
  const arrival = { ...loaded, arrivalLocale: "en-US" } as const
  assert.deepEqual(resolveWikiAddress(at("/vi/tuong/ngo-khong?patch=v1#skills"), arrival), {
    kind: "redirect",
    to: "/en/hero/wukong?patch=v1#skills",
    sentIn: "vi-VN",
  })
  assert.equal(resolveWikiAddress(at("/en/hero/wukong"), arrival).kind, "render")
})

test("a sent link waits for the slugs of the reader's language, unless it names no entry", () => {
  const arrival = { ...loading, arrivalLocale: "en-US" } as const
  assert.deepEqual(resolveWikiAddress(at("/vi/tuong/ngo-khong"), arrival), { kind: "wait" })
  assert.deepEqual(resolveWikiAddress(at("/vi/tuong"), arrival), {
    kind: "redirect",
    to: "/en/hero",
    sentIn: "vi-VN",
  })
  // Without the index the code still opens the page, and its address is put right later.
  assert.deepEqual(
    resolveWikiAddress(at("/vi/tuong/ngo-khong"), { ...arrival, indexSettled: true, prerendered: "/hero/wukong" }),
    { kind: "redirect", to: "/en/hero/wukong", sentIn: "vi-VN" },
  )
})

test("an address without a language opens in the one picked or read last before the likeliest", () => {
  const arrival = { ...loaded, arrivalLocale: "id-ID" } as const
  assert.deepEqual(resolveWikiAddress(at("/"), arrival), { kind: "redirect", to: "/id-id/" })
  assert.deepEqual(resolveWikiAddress(at("/"), { ...arrival, savedLocale: "en-US" }), { kind: "redirect", to: "/en/" })
})
