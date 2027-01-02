import assert from "node:assert/strict"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import path from "node:path"
import { test, type TestContext } from "node:test"
import { fileURLToPath } from "node:url"
import { loadImage } from "@napi-rs/canvas"
import { wikiSlugLookup } from "@aov/ui/lib/wiki-routes"
import { cardStore, end } from "../scripts/share/card-store.mts"
import { shareCatalogs, shareHeroArt, shareSkins, type ShareCatalog } from "../scripts/share/catalog.mts"
import { registerFonts } from "../scripts/share/canvas.mts"
import { scenePictures, sectionScene, type SectionScene } from "../scripts/share/section-card.mts"
import { pictureReader, type PictureReader } from "../scripts/share/pictures.mts"
import { Recent } from "../scripts/share/recent.mts"
import { createShareServer, type ShareServerOptions } from "../scripts/share/server.mts"
import { skinMeta, type SharedSkin } from "../src/components/shared-skin.ts"
import { readSharedLineup, sharedLineupMeta, type SharedGuide } from "../src/features/modes/shared-lineup.ts"
import {
  readSharedBuild,
  sharedBuildMeta,
  sharedBuildPicture,
  sharedBuildSkin,
  sharedBuildStats,
} from "../src/features/warehouse/build/shared-build.ts"
import { readBuildQuery } from "../src/lib/build-address.ts"
import { readBuildLook } from "../src/lib/build-look.ts"
import { buildMeta, sectionCard } from "../src/lib/seo/page-meta.ts"
import { entryCard, entryCardPath, entryCardStamp } from "../src/lib/share-cards.ts"

const SITE = "https://wiki.example.test"
const TEMPLATE = `<!doctype html>
<html lang="vi"><head>
<title>AOV WiKi</title>
<!-- seo:head --><meta data-seo property="og:image" content="${SITE}/images/og-default.jpg" /><!-- /seo:head -->
</head><body><div id="root"><!-- seo:body --></div></body></html>`

registerFonts(
  fileURLToPath(new URL("../../../packages/ui/node_modules/@fontsource/be-vietnam-pro/files", import.meta.url)),
)

const entry = (code: string, vi: string, en: string, content: object = {}) => ({
  id: `id-${code}`,
  code,
  content: {
    iconAssetId: "icon",
    translations: [
      { locale: "vi-VN", name: vi },
      { locale: "en-US", name: en },
    ],
    ...content,
  },
  media: { icon: { currentVersion: { url: `https://img.test/${code}.png` } } },
})
const arcana = (code: string, name: string, color: string, tier = 3) =>
  entry(code, name, name, { color, tier, stats: [{ key: "armor", value: 1, unit: null }] })

const catalog = {
  items: [
    entry("giay", "Giày <du mục>", "Boots", { price: 710, categoryCode: "toc-chay" }),
    entry("giay-khac", "Giày khác", "Other boots", { price: 700, categoryCode: "toc-chay" }),
    entry("kiem", "Quỷ kiếm", "Sword", {
      price: 2000,
      categoryCode: "cong",
      components: [{ itemId: "id-dao", quantity: 1 }],
    }),
    entry("dao", "Dao", "Dagger", { price: 290, categoryCode: "cong" }),
  ],
  enchantments: ["a", "b", "c", "d", "e"].map((code) => entry(code, `Phù ${code}`, `Mark ${code}`)),
  arcana: [arcana("do", "Đỏ III", "RED"), arcana("xanh", "Xanh III", "GREEN"), arcana("do-1", "Đỏ I", "RED", 1)],
  spells: [
    entry("toc-bien", "Tốc biến", "Flicker"),
    entry("gam-thet", "Gầm thét", "Roar", { availability: "REMOVED" }),
    entry("trung-tri", "Trừng trị", "Punish"),
  ],
  branches: [
    {
      code: "vuc-hon-mang",
      displayOrder: 2,
      color: null,
      translations: [
        { locale: "vi-VN", name: "Vực hỗn mang" },
        { locale: "en-US", name: "Abyss of Chaos" },
      ],
      icon: { currentVersion: { url: "https://img.test/vuc.png" } },
    },
    {
      code: "thap-quang-minh",
      displayOrder: 1,
      color: "#d6ad57",
      translations: [{ locale: "vi-VN", name: "Tháp quang minh" }],
    },
  ],
  heroes: [
    {
      ...{ id: "hero-1", code: "wukong", name: "Ngộ Không", roles: [] },
      head: { currentVersion: { url: "https://img.test/mat-ngo-khong.png" } },
    },
    {
      id: "hero-2",
      code: "flowborn",
      name: "Flowborn",
      roles: [],
      forms: [
        { id: "form-1", code: "flowborn-marksman", formKey: "marksman", name: "Flowborn Xạ thủ", roles: [] },
        { id: "form-2", code: "flowborn-mage", formKey: "mage", name: "Flowborn Pháp sư", roles: [] },
      ],
    },
  ],
  stats: {
    rules: [],
    kits: [],
    heroes: [
      {
        id: "hero-1",
        code: "wukong",
        stats: [
          { statKey: "HP", baseValue: 3000, percentValue: null, growthPerLevel: 200, unit: "POINT" },
          { statKey: "ARMOR", baseValue: 100, percentValue: null, growthPerLevel: 10, unit: "POINT" },
        ],
      },
    ],
  },
  lookup: wikiSlugLookup([
    { kind: "hero", id: "hero-1", code: "wukong", slugs: { "vi-VN": "ngo-khong", "en-US": "wukong" } },
    { kind: "mode", id: "mode-1", code: "co-lien-quan", slugs: { "vi-VN": "co-lien-quan", "en-US": "auto-chess" } },
  ]),
} as unknown as ShareCatalog

const unit = (code: string, name: string, cost: number, traitCodes: string[]) => ({
  code,
  name,
  cost,
  traitCodes,
  portraitAssetId: `portrait-${code}`,
  complete: true,
})
const guide: SharedGuide = {
  modeCode: "co-lien-quan",
  modeName: "Cờ Liên Quân",
  content: {
    units: [
      unit("violet", "Violet", 3, ["xa-thu", "phe-a"]),
      unit("yorn", "Yorn", 2, ["xa-thu"]),
      unit("thane", "Thane", 1, ["phe-a"]),
    ],
    traits: [
      { code: "xa-thu", kind: "CLASS", name: "Xạ thủ", iconAssetId: "trait-xa-thu", tiers: [{ count: 2, effect: "" }] },
      { code: "phe-a", kind: "FACTION", name: "Phe A", tiers: [{ count: 3, effect: "" }] },
    ],
  },
  images: {
    "portrait-violet": { url: "https://img.test/violet.png" },
    "trait-xa-thu": { url: "https://img.test/xa-thu.png" },
  },
}

const skin: SharedSkin = {
  skinKey: "tulen-hoa-than-long-toc-1",
  name: "Hỏa thần <long tộc>",
  heroCode: "tulen",
  heroName: "Tulen",
  heroHead: media("https://img.test/tulen-head.png", 120, 120),
  badge: { code: "ss", name: "Bậc SS", actualLocale: "vi-VN" },
  release: { releasedOn: "2021-05-01", datePrecision: "MONTH" },
  art: media("https://img.test/tulen.jpg", 1386, 852),
  portrait: media("https://img.test/tulen-portrait.jpg", 278, 436),
}
function media(url: string, width: number, height: number) {
  return { assetId: url, semanticType: "HERO_SKIN_ART", currentVersion: { versionId: url, width, height, url } }
}

const FULL = "items=giay,,kiem&set=a,b,c,d,e&slots=xanh*10,do*4&spell=toc-bien"
/** A 1×1 PNG, standing for any picture of the catalog. */
const TEMPLATE_PICTURE =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

async function serve(
  t: TestContext,
  { picture = () => Promise.resolve(null), ...options }: Partial<ShareServerOptions> & { picture?: PictureReader } = {},
) {
  const siteDir = await mkdtemp(path.join(tmpdir(), "share-"))
  t.after(() => rm(siteDir, { recursive: true, force: true }))
  await writeFile(path.join(siteDir, "200.html"), TEMPLATE)
  const server = createShareServer({
    siteDir,
    siteUrl: SITE,
    catalogOf: () => Promise.resolve(catalog),
    skinsOf: () => Promise.resolve(new Map([[skin.skinKey, skin]])),
    heroArtOf: () => Promise.resolve(null),
    guideOf: (code) => Promise.resolve(code === guide.modeCode ? guide : null),
    patches: { find: () => Promise.resolve(null), skills: () => Promise.resolve([]) },
    cards: cardStore(picture),
    ...options,
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const { port } = server.address() as AddressInfo
  return { siteDir, get: (address: string) => fetch(`http://127.0.0.1:${port}${address}`) }
}

const content = (html: string, name: string) =>
  html.match(new RegExp(`(?:property|name)="${name}" content="([^"]*)"`))?.[1]?.replaceAll("&amp;", "&")

test("a shared build keeps what the catalog and the game's rules allow", () => {
  const query = readBuildQuery(
    new URLSearchParams("items=giay,giay-khac,kiem,la&set=a,la,b&slots=do*14,do-1*2,xanh*3&spell=la"),
  )
  const build = readSharedBuild(query, catalog, null, "vi-VN")
  assert.deepEqual(
    build.items.map((item) => item?.name ?? null),
    ["Giày <du mục>", null, "Quỷ kiếm", null, null, null],
  )
  assert.deepEqual(
    build.enchantments.map((piece) => piece?.name ?? null),
    ["Phù a", null, "Phù b", null, null],
  )
  assert.deepEqual(
    build.arcana.map((piece) => [piece.name, piece.count]),
    [
      ["Đỏ III", 10],
      ["Xanh III", 3],
    ],
  )
  assert.equal(build.spell, null)
  assert.deepEqual(build.query, { items: "giay,,kiem", path: null, set: "a,,b", slots: "do*10,xanh*3", spell: null })
})

test("a shared buying path keeps the parts its items use, and stays out of the picture's address", () => {
  const read = (path: string) =>
    readSharedBuild(readBuildQuery(new URLSearchParams(`items=giay,kiem&path=${path}`)), catalog, null, "vi-VN")
  const build = read("la,dao.la")
  assert.equal(build.query.path, ",dao")
  assert.equal(read("la,la").query.path, null)
  assert.match(sharedBuildMeta(build, "vi-VN", "vi").image!.url, /\?items=giay%2Ckiem$/)
})

test("the preview's text names every piece, in the language of the link", () => {
  const query = readBuildQuery(new URLSearchParams(FULL))
  const hero = { id: "h1", code: "wukong", name: "Ngộ Không" }
  const vietnamese = sharedBuildMeta(readSharedBuild(query, catalog, hero, "vi-VN"), "vi-VN")
  assert.equal(vietnamese.heading, "Build Ngộ Không")
  assert.equal(
    vietnamese.description,
    "Trang bị: Giày <du mục>, Quỷ kiếm. Phụ trợ: Tốc biến. Phù hiệu: Phù a, Phù b, Phù c, Phù d, Phù e. " +
      "Ngọc: Đỏ III ×4, Xanh III ×10.",
  )
  const english = sharedBuildMeta(readSharedBuild(query, catalog, null, "en-US"), "en-US")
  assert.equal(english.heading, "Arena of Valor build")
  assert.match(english.description, /^Items: Boots, Sword\. Talent: Flicker\. Enchantments: Mark a/)
  assert.match(english.image!.url, /^\/share\/build\/en\/build\.jpg\?items=/)
  // The font of the pictures has no Chinese or Thai letters.
  for (const locale of ["zh-TW", "th-TH", "id-ID"])
    assert.equal(sharedBuildMeta(readSharedBuild(query, catalog, null, locale), locale).image!.url, english.image!.url)
})

test("the Build page with a build in its address is served describing that build", async (t) => {
  const { get } = await serve(t)
  const response = await get(`/vi/kho/build/ngo-khong?${FULL}&part=arcana`)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get("cache-control"), "no-cache")
  const html = await response.text()
  assert.match(html, /<html lang="vi-VN"/)
  assert.match(html, /<div id="root">/)
  assert.equal(content(html, "og:title"), "Build Ngộ Không")
  assert.match(content(html, "og:description")!, /^Trang bị: Giày &lt;du mục&gt;, Quỷ kiếm\./)
  // Facebook reads the preview again from og:url, so the build has to be in it.
  const build = new URLSearchParams({ items: "giay,,kiem", set: "a,b,c,d,e", slots: "do*4,xanh*10", spell: "toc-bien" })
  assert.equal(content(html, "og:url"), `${SITE}/vi/kho/build/ngo-khong?${build}`)
  assert.equal(content(html, "og:image"), `${SITE}/share/build/vi/wukong.jpg?${build}`)
  assert.equal(content(html, "twitter:card"), "summary_large_image")
  assert.equal(content(html, "robots"), "noindex")
  assert.ok(!html.includes("og-default.jpg"))
})

test("a page of its own is preferred, and the page goes out as it is when the build cannot be read", async (t) => {
  const { siteDir, get } = await serve(t, {
    catalogOf: () => Promise.reject(new Error("the API is away")),
  })
  t.mock.method(console, "error", () => {})
  assert.equal(await (await get(`/vi/kho/build/ngo-khong?${FULL}`)).text(), TEMPLATE)
  await mkdir(path.join(siteDir, "vi/kho/build/ngo-khong"), { recursive: true })
  await writeFile(path.join(siteDir, "vi/kho/build/ngo-khong/index.html"), "own page")
  assert.equal(await (await get(`/vi/kho/build/ngo-khong?${FULL}`)).text(), "own page")
  assert.equal((await get(`/share/build/vi/wukong.jpg?${FULL}`)).status, 503)
})

test("a build of unknown pieces keeps the page's ordinary preview, and other addresses are not served", async (t) => {
  const { get } = await serve(t)
  assert.equal(await (await get("/vi/kho/build/ngo-khong?items=la")).text(), TEMPLATE)
  for (const address of [
    "/vi/kho/build/ngo-khong",
    "/vi/kho/build/ngo-khong?part=items",
    `/vi/tuong/ngo-khong?${FULL}`,
    `/share/build/fr/wukong.jpg?${FULL}`,
    "/share/build/vi/wukong.jpg?items=la",
    "/share/build/vi/wukong.jpg",
  ])
    assert.equal((await get(address)).status, 404, address)
  assert.equal((await get(`/share/build/vi/%E0%A4%A.jpg?${FULL}`)).status, 400)
  assert.equal((await get(`/share/build/vi/wukong.jpg?items=${"a".repeat(5_000)}`)).status, 400)
})

test("the picture is a 1200×630 JPEG, asked for again while one of its pictures is missing", async (t) => {
  const missing = await serve(t)
  const incomplete = await missing.get(`/share/build/vi/wukong.jpg?${FULL}`)
  assert.equal(incomplete.headers.get("content-type"), "image/jpeg")
  assert.equal(incomplete.headers.get("cache-control"), "no-store")
  const card = await loadImage(Buffer.from(await incomplete.arrayBuffer()))
  assert.deepEqual([card.width, card.height], [1200, 630])

  const asked: string[] = []
  const whole = await serve(t, { picture: (url) => (asked.push(url), Promise.resolve(card)) })
  const complete = await whole.get(`/share/build/vi/wukong.jpg?${FULL}`)
  assert.match(complete.headers.get("cache-control")!, /max-age=86400/)
  const first = asked.length
  assert.ok(asked.includes("https://img.test/toc-bien.png"))
  // The same build, its arcana placed in another order.
  await whole.get("/share/build/vi/wukong.jpg?spell=toc-bien&slots=do*4,xanh*10&set=a,b,c,d,e&items=giay,,kiem")
  assert.equal(asked.length, first)
})

/** A link as the share sheet makes it: the hero in a skin, the build under a name of its own. */
const LOOK = `show=set,stats&skin=wukong-ma-vuong-1&name=${encodeURIComponent('Hủy <diệt> "nhanh"')}&note=${encodeURIComponent("Vào <sau> đồng đội")}&day=2026-12-10`
const worn: SharedSkin = {
  ...skin,
  skinKey: "wukong-ma-vuong-1",
  name: "Ma vương",
  heroCode: "wukong",
  heroName: "Ngộ Không",
  art: media("https://img.test/ma-vuong.jpg", 1386, 852),
}
const wardrobe = () => Promise.resolve(new Map([skin, worn].map((entry) => [entry.skinKey, entry])))

test("a build shared in a skin and under a name says so in its preview, and its links keep them", async (t) => {
  const { get } = await serve(t, { skinsOf: wardrobe })
  const html = await (await get(`/vi/kho/build/ngo-khong?${LOOK}&${FULL}`)).text()
  assert.equal(content(html, "og:title"), "Hủy &lt;diệt&gt; &quot;nhanh&quot; — Build Ngộ Không")
  assert.match(content(html, "og:description")!, /^Vào &lt;sau&gt; đồng đội\. Trang bị: /)
  assert.ok(!html.includes("<diệt>"))
  const kept = new URLSearchParams({
    ...{ items: "giay,,kiem", set: "a,b,c,d,e", slots: "do*4,xanh*10", spell: "toc-bien" },
    ...{ show: "set,stats", skin: "wukong-ma-vuong-1", name: 'Hủy <diệt> "nhanh"' },
    ...{ note: "Vào <sau> đồng đội", day: "2026-12-10" },
  })
  assert.equal(content(html, "og:url"), `${SITE}/vi/kho/build/ngo-khong?${kept}`)
  assert.equal(content(html, "og:image"), `${SITE}/share/build/vi/wukong.jpg?${kept}`)
  assert.equal(content(html, "robots"), "noindex")
})

test("the picture shows the skin's artwork and only the parts asked for, wide for the link and tall to keep", async (t) => {
  const asked: string[] = []
  const picture = (url: string) => (asked.push(url), loadImage(Buffer.from(TEMPLATE_PICTURE, "base64")))
  const { get } = await serve(t, { skinsOf: wardrobe, picture })
  const wide = await get(`/share/build/vi/wukong.jpg?${FULL}&${LOOK}`)
  assert.match(wide.headers.get("cache-control")!, /max-age=86400/)
  assert.deepEqual(
    asked.sort(),
    ["a", "b", "c", "d", "e", "giay", "kiem"]
      .map((code) => `https://img.test/${code}.png`)
      .concat(worn.art!.assetId, "https://img.test/mat-ngo-khong.png"),
  )
  const tall = await get(`/share/build/vi/wukong.jpg?${FULL}&${LOOK}&tall=1`)
  assert.match(tall.headers.get("cache-control")!, /max-age=86400/)
  const card = await loadImage(Buffer.from(await tall.arrayBuffer()))
  assert.deepEqual([card.width, card.height], [1080, 1350])
})

test("a build in no skin shows the hero's own wide artwork, and one in a skin does not ask for it", async (t) => {
  const asked: string[] = []
  const picture = (url: string) => (asked.push(url), loadImage(Buffer.from(TEMPLATE_PICTURE, "base64")))
  const hero = catalog.heroes.find((entry) => entry.code === "wukong")!
  const heroArtOf = (id: string) => Promise.resolve({ url: `https://img.test/wide-${id}.jpg` })
  const { get } = await serve(t, { skinsOf: wardrobe, picture, heroArtOf })
  const plain = await get(`/share/build/vi/wukong.jpg?${FULL}&show=set`)
  assert.match(plain.headers.get("cache-control")!, /max-age=86400/)
  assert.ok(asked.includes(`https://img.test/wide-${hero.id}.jpg`))
  asked.length = 0
  await get(`/share/build/vi/wukong.jpg?${FULL}&${LOOK}`)
  assert.ok(!asked.some((url) => url.includes("wide-")))

  // The hero stands in their portrait while the artwork cannot be read, and the picture is drawn again.
  const away = await serve(t, { picture, heroArtOf: () => Promise.reject(new Error("the hero is away")) })
  const answer = await away.get(`/share/build/vi/wukong.jpg?${FULL}&show=set`)
  assert.equal(answer.status, 200)
  assert.equal(answer.headers.get("cache-control"), "no-store")
})

test("another hero's skin is left out, and a picture without what it was asked to show is not kept", async (t) => {
  const picture = () => loadImage(Buffer.from(TEMPLATE_PICTURE, "base64"))
  const strange = `${FULL}&show=set&skin=${skin.skinKey}`
  const { get } = await serve(t, { skinsOf: wardrobe, picture })
  assert.ok(!(await (await get(`/vi/kho/build/ngo-khong?${strange}`)).text()).includes(skin.skinKey))
  assert.equal((await get(`/share/build/vi/wukong.jpg?${strange}`)).headers.get("cache-control"), "no-store")

  t.mock.method(console, "error", () => {})
  const away = await serve(t, {
    catalogOf: () => Promise.resolve({ ...catalog, stats: null }),
    skinsOf: () => Promise.reject(new Error("the skins are away")),
    picture,
  })
  for (const look of [LOOK, "show=stats", "show=set&skin=wukong-ma-vuong-1"]) {
    const answer = await away.get(`/share/build/vi/wukong.jpg?${FULL}&${look}`)
    assert.equal(answer.status, 200)
    assert.equal(answer.headers.get("cache-control"), "no-store", look)
  }
  // A build that tells no stats does not wait for them.
  const plain = await away.get(`/share/build/vi/wukong.jpg?${FULL}&show=set`)
  assert.match(plain.headers.get("cache-control")!, /max-age=86400/)
})

test("a form wears its own skins and those every form shares, not the ones of another form", async (t) => {
  const own = (heroCode: string): SharedSkin => ({ ...skin, skinKey: `s-${heroCode}`, heroCode })
  const skins = ["flowborn", "flowborn-marksman", "flowborn-mage"].map(own)
  const { get } = await serve(t, {
    skinsOf: () => Promise.resolve(new Map(skins.map((entry) => [entry.skinKey, entry]))),
  })
  const kept = async (key: string) =>
    content(
      await (await get(`/vi/kho/build/flowborn-marksman?${FULL}&show=set&skin=${key}`)).text(),
      "og:image",
    )!.includes(`skin=${key}`)
  assert.deepEqual(await Promise.all(skins.map((entry) => kept(entry.skinKey))), [true, true, false])
})

test("the picture's stats are the page's: the hero's own at the last level with what the build adds", () => {
  const items = catalog.items.map((entry) =>
    entry.code === "kiem" ? { ...entry, content: { ...entry.content, stats: [{ key: "armor", value: 60 }] } } : entry,
  )
  const [hero] = catalog.stats!.heroes
  const read = sharedBuildStats(
    readBuildQuery(new URLSearchParams(FULL)),
    { ...catalog, items } as ShareCatalog,
    { stats: hero!.stats, rules: [] },
    "vi-VN",
  )
  const value = (key: string) => read.find((stat) => stat.key === key)?.value
  assert.equal(value("HP"), 3000 + 200 * 14)
  // The sword's 60, then a point from each of the fourteen arcana.
  assert.equal(value("ARMOR"), 100 + 10 * 14 + 60 + 14)
})

test("the tall picture has an address of its own, and a look without a skin or a name leaves them out", () => {
  const params = new URLSearchParams(`${FULL}&show=la`)
  const build = readSharedBuild(readBuildQuery(params), catalog, null, "vi-VN", {
    look: readBuildLook(params),
    skin: sharedBuildSkin(worn),
  })
  assert.match(sharedBuildPicture(build, "vi"), /&show=items&skin=wukong-ma-vuong-1$/)
  assert.equal(sharedBuildPicture(build, "vi", true), `${sharedBuildPicture(build, "vi")}&tall=1`)
  assert.equal(build.skin?.art?.url, "https://img.test/ma-vuong.jpg")
})

test("a hero with forms is drawn as its first form", async (t) => {
  const { get } = await serve(t)
  const html = await (await get(`/vi/kho/build/flowborn?${FULL}`)).text()
  assert.equal(content(html, "og:title"), "Build Flowborn Xạ thủ")
  assert.match(content(html, "og:image")!, /\/share\/build\/vi\/flowborn-marksman\.jpg\?/)
})

test("pictures come from the public media address alone, and each is read once", async (t) => {
  const asked: string[] = []
  const media = createServer((request, response) => {
    asked.push(request.url!)
    response.writeHead(404).end()
  })
  await new Promise<void>((resolve) => media.listen(0, "127.0.0.1", resolve))
  t.after(() => new Promise((resolve) => media.close(resolve)))
  t.mock.method(console, "error", () => {})
  const base = `http://127.0.0.1:${(media.address() as AddressInfo).port}`
  const read = pictureReader(`${base}/assets`)
  assert.equal(await read(`${base}/other/a.png`), null)
  assert.equal(await read(`${base}/assets/../other/a.png`), null)
  assert.equal(await read("http://169.254.169.254/assets/a.png"), null)
  assert.equal(await read("not an address"), null)
  assert.deepEqual(asked, [])
  await Promise.all([read(`${base}/assets/a.png`), read(`${base}/assets/a.png`)])
  assert.deepEqual(asked, ["/assets/a.png"])
})

test("a hero's wide artwork is read when it is asked for, and stays while the API is away", async (t) => {
  const asked: string[] = []
  let broken = false
  const api = createServer((request, response) => {
    asked.push(request.url!.replace(/\?.*/, ""))
    if (broken) return void response.writeHead(400).end()
    const art = request.url!.includes("h1") ? { SPLASH: media("https://img.test/wide.jpg", 1386, 852) } : {}
    response.end(JSON.stringify({ media: art }))
  })
  await new Promise<void>((resolve) => api.listen(0, "127.0.0.1", resolve))
  t.after(() => new Promise((resolve) => api.close(resolve)))
  const base = `http://127.0.0.1:${(api.address() as AddressInfo).port}`
  const kept = shareHeroArt(base)
  const [first, second] = await Promise.all([kept("h1"), kept("h1")])
  assert.equal(first?.url, "https://img.test/wide.jpg")
  assert.equal(second, first)
  assert.equal(await kept("h2"), null)
  assert.deepEqual(asked, ["/api/wiki/v1/heroes/h1", "/api/wiki/v1/heroes/h2"])

  const heroArtOf = shareHeroArt(base, -1)
  assert.equal((await heroArtOf("h1"))?.url, "https://img.test/wide.jpg")
  broken = true
  assert.equal((await heroArtOf("h1"))?.url, "https://img.test/wide.jpg")
  await assert.rejects(heroArtOf("h3"))
})

test("the catalog is read once for callers at the same time, and an old one serves while it is read again", async (t) => {
  let heroReads = 0
  let broken = false
  const api = createServer((request, response) => {
    if (request.url!.startsWith("/api/wiki/v1/heroes")) heroReads++
    if (broken) return void response.writeHead(400).end()
    const empty = { items: [], totalElements: 0 }
    response.end(
      JSON.stringify(
        request.url!.includes("/heroes") ? { page: empty } : request.url!.includes("/slugs") ? { entries: [] } : empty,
      ),
    )
  })
  await new Promise<void>((resolve) => api.listen(0, "127.0.0.1", resolve))
  t.after(() => new Promise((resolve) => api.close(resolve)))
  t.mock.method(console, "error", () => {})
  const catalogOf = shareCatalogs(`http://127.0.0.1:${(api.address() as AddressInfo).port}`, 0)
  const [first, second] = await Promise.all([catalogOf("vi-VN"), catalogOf("vi-VN")])
  assert.equal(first, second)
  assert.equal(heroReads, 1)
  broken = true
  await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(await catalogOf("vi-VN"), first)
})

test("an armory entry's card shows its stats, or its effect in words, and its address changes with them", () => {
  const sword = { ...catalog.items[2]!, content: { ...catalog.items[2]!.content, stats: [] } }
  const armed = {
    ...sword,
    content: {
      ...sword.content,
      stats: [
        { key: "physical-attack", value: 60, unit: null },
        { key: "attack-speed", value: 30, unit: "%" },
      ],
    },
  }
  const card = entryCard("items", armed, "vi-VN")
  assert.equal(card.name, "Quỷ kiếm")
  assert.equal(card.part, "Trang bị")
  assert.deepEqual(card.lines, ["+60 Công vật lý", "+30% Tốc đánh"])
  assert.equal(card.icon, "https://img.test/kiem.png")
  assert.equal(entryCard("items", armed, "en-US").part, "Item")

  const talent = {
    ...catalog.spells[0]!,
    content: {
      ...catalog.spells[0]!.content,
      cooldownSeconds: 120,
      translations: [{ locale: "vi-VN", name: "Tốc biến", description: "Lướt <b>một đoạn</b>. Hồi chiêu: 120 giây." }],
    },
  }
  assert.deepEqual(entryCard("spells", talent, "vi-VN").lines, [])
  assert.equal(entryCard("spells", talent, "vi-VN").summary, "Lướt một đoạn . Hồi chiêu: 120 giây.")

  assert.match(entryCardPath(card, "vi"), /^\/share\/entry\/items\/vi\/kiem\.jpg\?v=\w+$/)
  assert.notEqual(entryCardPath(card, "vi"), entryCardPath(entryCard("items", sword, "vi-VN"), "vi"))
})

test("an armory entry's picture is kept a day only when the page names the current one", async (t) => {
  const asked: string[] = []
  const { get } = await serve(t, {
    picture: (url) => (asked.push(url), loadImage(Buffer.from(TEMPLATE_PICTURE, "base64"))),
  })
  const card = entryCard("items", catalog.items[2]!, "vi-VN")
  const current = await get(entryCardPath(card, "vi"))
  assert.equal(current.status, 200)
  assert.equal(current.headers.get("content-type"), "image/jpeg")
  assert.match(current.headers.get("cache-control")!, /max-age=86400/)
  const picture = await loadImage(Buffer.from(await current.arrayBuffer()))
  assert.deepEqual([picture.width, picture.height], [1200, 630])
  assert.deepEqual(asked, ["https://img.test/kiem.png"])
  assert.equal((await get("/share/entry/items/vi/kiem.jpg?v=old")).headers.get("cache-control"), "no-store")
  assert.equal(entryCardStamp(card), entryCardPath(card, "vi").split("v=")[1])
  for (const address of [
    "/share/entry/items/vi/la.jpg",
    "/share/entry/heroes/vi/kiem.jpg",
    "/share/entry/items/fr/kiem.jpg",
  ])
    assert.equal((await get(address)).status, 404, address)
})

test("a section's picture shows its own entries, kept a day only when the page names the current one", async (t) => {
  const asked: string[] = []
  const { get } = await serve(t, {
    picture: (url) => (asked.push(url), loadImage(Buffer.from(TEMPLATE_PICTURE, "base64"))),
  })
  const current = await get(sectionCard("items", "vi-VN").url)
  assert.equal(current.status, 200)
  assert.equal(current.headers.get("content-type"), "image/jpeg")
  assert.match(current.headers.get("cache-control")!, /max-age=86400/)
  const picture = await loadImage(Buffer.from(await current.arrayBuffer()))
  assert.deepEqual([picture.width, picture.height], [1200, 630])
  assert.deepEqual(
    asked.sort(),
    ["dao", "giay-khac", "giay", "kiem"].map((code) => `https://img.test/${code}.png`),
  )
  assert.equal((await get("/share/section/items/vi.jpg?v=old")).headers.get("cache-control"), "no-store")
})

test("a section the catalog has no pictures of is drawn with its words alone", async (t) => {
  const asked: string[] = []
  const { get } = await serve(t, { picture: (url) => (asked.push(url), Promise.resolve(null)) })
  const words = await get(sectionCard("modes", "en-US").url)
  assert.equal(words.status, 200)
  assert.match(words.headers.get("cache-control")!, /max-age=86400/)
  assert.deepEqual(asked, [])
})

test("a hero's Build page with nothing put in shows the card of the Build section", () => {
  const hero = buildMeta({ code: "violet", name: "Violet" }, "vi-VN")
  assert.equal(hero.card?.url, sectionCard("builds", "vi-VN").url)
  assert.equal(hero.card?.alt, "Build Violet")
})

test("only the sections whose pages name a card of their own are drawn, in the languages cards are drawn in", async (t) => {
  const { get } = await serve(t)
  assert.equal((await get(sectionCard("spells", "en-US").url)).status, 200)
  for (const address of [
    "/share/section/updates/vi.jpg",
    "/share/section/la/vi.jpg",
    "/share/section/arcana/fr.jpg",
    "/share/section/arcana/zh-tw.jpg",
    "/share/section/arcana.jpg",
  ])
    assert.equal((await get(address)).status, 404, address)
})

test("each section's card has a scene of its own, made of what the section is known by", () => {
  const scene = (key: Parameters<typeof sectionScene>[0], locale = "vi-VN", shown = catalog) =>
    sectionScene(key, shown, () => [skin, older], locale)
  const older: SharedSkin = {
    ...skin,
    skinKey: "tulen-cu",
    name: "Cũ",
    release: { releasedOn: "2019-01-01", datePrecision: "DAY" },
    portrait: media("https://img.test/cu.jpg", 278, 436),
  }
  const pictures = (key: Parameters<typeof sectionScene>[0]) =>
    scenePictures(scene(key)).map((url) => url.replace("https://img.test/", ""))
  // Items: every shop group before a second item of any.
  assert.deepEqual(pictures("items"), ["kiem.png", "giay.png", "dao.png", "giay-khac.png"])
  // Enchantments: the branches in the game's order, named in the card's language, in their own tones.
  assert.deepEqual(scene("enchantments"), {
    kind: "banners",
    branches: [
      { name: "Tháp quang minh", tone: "#d6ad57", emblem: undefined },
      { name: "Vực hỗn mang", tone: "#e85c64", emblem: "https://img.test/vuc.png" },
    ],
  })
  assert.deepEqual(
    (scene("enchantments", "en-US") as Extract<SectionScene, { kind: "banners" }>).branches[1]!.name,
    "Abyss of Chaos",
  )
  // Arcana: the three colours, which need no picture, red above, green on the left and purple on the right.
  assert.deepEqual(scene("arcana"), { kind: "discs", colors: ["RED", "GREEN", "PURPLE"] })
  assert.deepEqual(scenePictures(scene("arcana")), [])
  // Talents: the three most known, Flicker in the middle, each with what it is for; one gone from the game is left out.
  assert.deepEqual(
    (scene("spells", "en-US") as Extract<SectionScene, { kind: "trio" }>).spells.map((spell) => [
      spell.name,
      spell.tag,
    ]),
    [
      ["Punish", "Take the dragon"],
      ["Flicker", "Get away"],
    ],
  )
  // Skins: the newest first, each with its hero's face.
  assert.deepEqual(pictures("skins"), ["tulen-portrait.jpg", "tulen-head.png", "cu.jpg", "tulen-head.png"])
  assert.deepEqual(
    (scene("skins") as Extract<SectionScene, { kind: "fan" }>).skins.map((row) => row.name),
    ["Hỏa thần <long tộc>", "Cũ"],
  )
  // Heroes: portraits of every role before a second of any.
  const hero = (code: string, role: string, portrait = true) => ({
    id: code,
    code,
    name: code,
    roles: [role],
    ...(portrait ? { portrait: media(`https://img.test/${code}.png`, 278, 436) } : {}),
  })
  const roster = {
    ...catalog,
    heroes: [
      hero("airi", "ASSASSIN", false),
      hero("arthur", "WARRIOR"),
      hero("aoi", "ASSASSIN"),
      hero("zill", "ASSASSIN"),
    ],
  } as unknown as ShareCatalog
  assert.deepEqual(scene("heroes", "vi-VN", roster), {
    kind: "slices",
    portraits: ["arthur", "aoi", "zill"].map((code) => `https://img.test/${code}.png`),
  })
  // With release dates, the newest heroes first, then the undated ones every role in turn.
  const released = (heroId: string, releasedOn: string) => ({ heroId, releasedOn, datePrecision: "DAY" as const })
  const dated = { ...roster, heroReleases: [released("zill", "2026-10-15"), released("arthur", "2017-02-01")] }
  assert.deepEqual(
    scenePictures(scene("heroes", "vi-VN", dated as ShareCatalog)).map((url) => url.replace("https://img.test/", "")),
    ["zill.png", "arthur.png", "aoi.png"],
  )
  // Builds: the board's items, then strong enchantments of two branches, Flicker and one arcana of each color.
  const strong = (code: string, content: object) => entry(code, code, code, { tier: 3, ...content })
  const pieces = {
    ...catalog,
    enchantments: [
      strong("ma-tinh", { branchCode: "vuc" }),
      strong("ma-chu", { branchCode: "vuc" }),
      strong("yeu", { branchCode: "thap", tier: 1 }),
      strong("than-quang", { branchCode: "thap" }),
    ],
    arcana: [
      strong("do", { color: "RED" }),
      strong("do-khac", { color: "RED" }),
      strong("tim", { color: "PURPLE" }),
      strong("xanh", { color: "GREEN" }),
    ],
    spells: [strong("toc-bien", {})],
  } as unknown as ShareCatalog
  const picture = (code: string) => `https://img.test/${code}.png`
  assert.deepEqual((scene("builds", "vi-VN", pieces) as Extract<SectionScene, { kind: "board" }>).loose, {
    enchantments: ["ma-tinh", "than-quang"].map(picture),
    spell: picture("toc-bien"),
    arcana: ["do", "tim", "xanh"].map(picture),
  })
  // A section with nothing to show, or whose entries the catalog lacks, stands with its menu mark.
  assert.equal(scene("ranked").kind, "mark")
  assert.equal(scene("enchantments", "vi-VN", { ...catalog, branches: [] }).kind, "mark")
})

test("a shared lineup keeps the units and emblems the guide knows, and its text names them", () => {
  const lineup = readSharedLineup("?u=violet*@f1,la,yorn,violet&e=phe-a,khac", guide)
  assert.equal(lineup.query, "u=violet*%40f1%2Cyorn&e=phe-a")
  assert.deepEqual(
    lineup.units.map((row) => [row.name, row.cost, row.carry, row.portrait ?? null]),
    [
      ["Violet", 3, true, "https://img.test/violet.png"],
      ["Yorn", 2, false, null],
    ],
  )
  assert.deepEqual(
    lineup.traits.map((row) => [row.name, row.count, row.reached]),
    [
      ["Xạ thủ", 2, true],
      ["Phe A", 2, false],
    ],
  )
  const meta = sharedLineupMeta(lineup, "vi-VN")
  assert.equal(meta.heading, "Đội hình Cờ Liên Quân")
  assert.equal(meta.description, "Quân cờ: Violet (chủ lực), Yorn. Phe & Nghề: Xạ thủ 2.")
  assert.equal(meta.image!.url, `/share/lineup/vi/co-lien-quan.jpg?${lineup.query}`)
  assert.equal(meta.noindex, true)
})

test("the lineup builder with a lineup in its address is served describing it, with its picture", async (t) => {
  const { get } = await serve(t)
  const html = await (await get("/vi/che-do/co-lien-quan/builder?u=violet*,yorn&unit=yorn")).text()
  assert.equal(content(html, "og:title"), "Đội hình Cờ Liên Quân")
  assert.equal(content(html, "og:url"), `${SITE}/vi/che-do/co-lien-quan/builder?u=violet*%2Cyorn`)
  assert.equal(content(html, "og:image"), `${SITE}/share/lineup/vi/co-lien-quan.jpg?u=violet*%2Cyorn`)
  assert.equal(content(html, "robots"), "noindex")

  const picture = await get("/share/lineup/vi/co-lien-quan.jpg?u=violet*%2Cyorn")
  assert.equal(picture.headers.get("content-type"), "image/jpeg")
  const card = await loadImage(Buffer.from(await picture.arrayBuffer()))
  assert.deepEqual([card.width, card.height], [1200, 630])
  for (const address of [
    "/share/lineup/vi/co-lien-quan.jpg?u=la",
    "/share/lineup/vi/khac.jpg?u=violet",
    "/share/lineup/vi/co-lien-quan.jpg",
    "/vi/che-do/co-lien-quan/builder",
  ])
    assert.equal((await get(address)).status, 404, address)
  assert.equal(await (await get("/vi/che-do/co-lien-quan/builder?u=la")).text(), TEMPLATE)
})

test("a skin's preview names its hero, its tier once and its release, with its own picture", () => {
  const meta = skinMeta(skin, "vi-VN")
  assert.equal(meta.heading, "Hỏa thần <long tộc> — Tulen")
  assert.equal(meta.description, "Bậc: SS. Ra mắt: Tháng 5/2021. Trang phục của Tulen trong Liên Quân Mobile.")
  assert.equal(meta.image!.url, "https://img.test/tulen.jpg")
  const dated = { ...skin, release: { releasedOn: "2026-04-08", datePrecision: "DAY" } } as const
  assert.match(skinMeta(dated, "vi-VN").description, /Ra mắt: 08\/04\/2026\./)
  assert.match(skinMeta(dated, "en-US").description, /Released: 04\/08\/2026\./)
  assert.match(skinMeta(skin, "en-US").description, /Released: May 2021\./)
  const bare = skinMeta({ ...skin, badge: undefined, release: null, art: undefined }, "en-US")
  assert.equal(bare.description, "A skin of Tulen in Arena of Valor.")
  assert.equal(bare.image!.url, "https://img.test/tulen-portrait.jpg")
})

test("the skin library with a skin in its address is served describing that skin", async (t) => {
  const { get } = await serve(t)
  const html = await (await get(`/vi/trang-phuc?hero=tulen&skin=${skin.skinKey}`)).text()
  assert.equal(content(html, "og:title"), "Hỏa thần &lt;long tộc&gt; — Tulen")
  assert.equal(content(html, "og:url"), `${SITE}/vi/trang-phuc?skin=${skin.skinKey}`)
  assert.equal(content(html, "og:image"), "https://img.test/tulen.jpg")
  assert.equal(content(html, "robots"), "noindex")
  assert.match(
    content(await (await get(`/en/skins?skin=${skin.skinKey}`)).text(), "og:description")!,
    /A skin of Tulen/,
  )
})

test("a skin nobody knows keeps the library's own preview, and the library alone is not served", async (t) => {
  const { get } = await serve(t)
  assert.equal(await (await get("/vi/trang-phuc?skin=la")).text(), TEMPLATE)
  for (const address of ["/vi/trang-phuc", "/vi/trang-phuc?skin=", "/vi/trang-phuc?hero=tulen"])
    assert.equal((await get(address)).status, 404, address)
})

test("every page of the skins is read, keeping only what a preview tells", async (t) => {
  const asked: string[] = []
  const api = createServer((request, response) => {
    asked.push(request.url!)
    const page = Number(new URL(request.url!, "http://api.test").searchParams.get("page"))
    const items = [{ ...skin, skinKey: `skin-${page}`, heroId: "hero", markets: null }]
    response.end(JSON.stringify({ page: { items, totalElements: 2 } }))
  })
  await new Promise<void>((resolve) => api.listen(0, "127.0.0.1", resolve))
  t.after(() => new Promise((resolve) => api.close(resolve)))
  const skins = await shareSkins(`http://127.0.0.1:${(api.address() as AddressInfo).port}`)("vi-VN")
  assert.deepEqual([...skins.keys()], ["skin-0", "skin-1"])
  assert.deepEqual(skins.get("skin-1"), { ...skin, skinKey: "skin-1" })
  assert.equal(asked.length, 2)
})

test("the value unused for longest leaves first", () => {
  const recent = new Recent<number>(2)
  recent.set("a", 1)
  recent.set("b", 2)
  recent.get("a")
  recent.set("c", 3)
  assert.deepEqual(
    ["a", "b", "c"].map((key) => recent.get(key)),
    [1, undefined, 3],
  )
})

test("the service answers Stream's links with what Stream's part gives for them, and the rest itself", async (t) => {
  const asked: string[] = []
  const { get } = await serve(t, {
    streamLink: ({ pathname, search }) => {
      asked.push(pathname + search)
      if (pathname === "/stream/broken") return () => void decodeURIComponent("%E0%A4%A")
      return pathname.startsWith("/stream/") ? (response) => end(response, 200, {}, "Stream's own") : null
    },
  })
  const own = await get("/stream/matches/s?game=3")
  assert.equal(await own.text(), "Stream's own")
  assert.equal((await get("/stream/broken")).status, 400, "a broken escape is the asker's mistake")
  assert.equal((await get("/vi/kho/build?items=giay")).headers.get("content-type"), "text/html; charset=utf-8")
  assert.equal((await get("/share/other.jpg")).status, 404)
  assert.deepEqual(asked, [
    "/stream/matches/s?game=3",
    "/stream/broken",
    "/vi/kho/build?items=giay",
    "/share/other.jpg",
  ])
})
