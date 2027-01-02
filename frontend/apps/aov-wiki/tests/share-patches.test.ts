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
import { cardStore } from "../scripts/share/card-store.mts"
import type { ShareCatalog } from "../scripts/share/catalog.mts"
import { registerFonts } from "../scripts/share/canvas.mts"
import { sharePatches } from "../scripts/share/patches.mts"
import { createShareServer } from "../scripts/share/server.mts"

const SITE = "https://wiki.example.test"
const TEMPLATE = `<!doctype html>
<html lang="vi"><head>
<title>AOV WiKi</title>
<!-- seo:head --><!-- /seo:head -->
</head><body><div id="root"><!-- seo:body --></div></body></html>`

registerFonts(
  fileURLToPath(new URL("../../../packages/ui/node_modules/@fontsource/be-vietnam-pro/files", import.meta.url)),
)

const released = {
  id: "p1",
  variantId: "v1",
  code: "2026-11-17",
  title: "Giữa mùa lần 3",
  effectiveAt: "2026-11-17T03:00:00Z",
}
const build = { id: "p2", variantId: "v2", code: "2027-s1", title: "Phiên bản S1 2027" }
const change = { changeKind: "BUFF", skillKey: "skill-1", fieldKey: "damage", oldValue: "100", newValue: "120" }
const hero = { heroId: "h1", heroCode: "airi", overallKind: "BUFF", changes: [change] }

/** The parts of the public API the patches are read from. */
async function api(t: TestContext, onTest: readonly object[] = [build]) {
  const asked: string[] = []
  const page = (items: readonly object[]) => ({ items, page: 0, size: 100, totalElements: items.length })
  const server = createServer((request, response) => {
    const url = new URL(request.url!, "http://api")
    const at = url.pathname.replace("/api/wiki/v1", "")
    asked.push(`${at}${url.searchParams.get("domain") ? `?${url.searchParams.get("domain")}` : ""}`)
    const isHero = url.searchParams.get("domain") === "HERO"
    const answer =
      at === "/patches"
        ? page([released])
        : at === "/patches/test-server"
          ? page(onTest)
          : at === "/patches/p1/changes" || at === "/patches/test-server/v2/changes"
            ? page(isHero ? [hero] : [])
            : at === "/heroes/h1"
              ? {
                  content: {
                    skills: { skills: [{ skillKey: "skill-1", name: "Tật phong", kind: "ACTIVE", displayOrder: 1 }] },
                  },
                }
              : null
    response.writeHead(answer ? 200 : 404, { "content-type": "application/json" }).end(JSON.stringify(answer ?? {}))
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, asked }
}

const catalog = {
  items: [],
  enchantments: [],
  arcana: [],
  spells: [],
  heroes: [{ id: "h1", code: "airi", name: "Airi", roles: [] }],
  lookup: wikiSlugLookup([{ kind: "hero", id: "h1", code: "airi", slugs: { "vi-VN": "airi", "en-US": "airi" } }]),
} as unknown as ShareCatalog

async function serve(t: TestContext, onTest?: readonly object[]) {
  const siteDir = await mkdtemp(path.join(tmpdir(), "share-"))
  t.after(() => rm(siteDir, { recursive: true, force: true }))
  await writeFile(path.join(siteDir, "200.html"), TEMPLATE)
  await mkdir(path.join(siteDir, "vi/cap-nhat"), { recursive: true })
  const { base, asked } = await api(t, onTest)
  const server = createShareServer({
    siteDir,
    siteUrl: SITE,
    catalogOf: () => Promise.resolve(catalog),
    skinsOf: () => Promise.resolve(new Map()),
    heroArtOf: () => Promise.resolve(null),
    guideOf: () => Promise.resolve(null),
    patches: sharePatches(base, () => Promise.resolve(catalog)),
    cards: cardStore(() => Promise.resolve(null)),
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const { port } = server.address() as AddressInfo
  return { asked, get: (address: string) => fetch(`http://127.0.0.1:${port}${address}`) }
}

const content = (html: string, name: string) =>
  html.match(new RegExp(`(?:property|name)="${name}" content="([^"]*)"`))?.[1]?.replaceAll("&amp;", "&")

test("a link to a hero's changes is described by them, with a picture kept while they stay as they are", async (t) => {
  const { get, asked } = await serve(t)
  const html = await (await get("/vi/cap-nhat/2026-11-17?hero=airi")).text()
  assert.equal(content(html, "og:title"), "Airi — Giữa mùa lần 3")
  assert.match(content(html, "og:description")!, /Tật phong.*100 → 120/)
  assert.equal(content(html, "og:url"), `${SITE}/vi/cap-nhat/2026-11-17?hero=airi`)
  assert.match(content(html, "robots")!, /noindex/)

  const picture = content(html, "og:image")!
  assert.match(picture, new RegExp(`^${SITE}/share/patch/vi/2026-11-17\\.jpg\\?hero=airi&v=\\w+$`))
  const drawn = await get(picture.slice(SITE.length))
  assert.equal(drawn.headers.get("cache-control"), "public, max-age=86400")
  const image = await loadImage(Buffer.from(await drawn.arrayBuffer()))
  assert.deepEqual([image.width, image.height], [1200, 630])
  // The app asks without the stamp, so the picture is not kept past the next change.
  assert.equal(
    (await get("/share/patch/vi/2026-11-17.jpg?hero=airi")).headers.get("cache-control"),
    "public, max-age=300",
  )
  assert.equal((await get("/share/patch/vi/2026-11-17.jpg?hero=airi&v=old")).headers.get("cache-control"), "no-store")
  assert.equal(asked.filter((address) => address === "/patches/p1/changes?HERO").length, 1)
})

test("a language whose letters the pictures lack shows the English one, stamped as such", async (t) => {
  const { get } = await serve(t)
  const html = await (await get("/th-th/updates/2026-11-17?part=hero")).text()
  const picture = content(html, "og:image")!
  assert.match(picture, /\/share\/patch\/en\/2026-11-17\.jpg\?part=hero&v=/)
  assert.equal((await get(picture.slice(SITE.length))).headers.get("cache-control"), "public, max-age=86400")
})

test("a link to a test build outlives it", async (t) => {
  const during = await serve(t)
  const html = await (await during.get("/vi/cap-nhat/may-chu-thu-nghiem?patch=2027-s1&hero=airi")).text()
  assert.equal(content(html, "og:title"), "Airi — Phiên bản S1 2027")

  const after = await serve(t, [])
  // The build is out: the link of before is described by the notes of the patch it became.
  const moved = await (await after.get("/vi/cap-nhat/may-chu-thu-nghiem?patch=2026-11-17&hero=airi")).text()
  assert.equal(content(moved, "og:url"), `${SITE}/vi/cap-nhat/2026-11-17?hero=airi`)
})

test("a name nobody published still gets the page, and has no picture", async (t) => {
  const { get } = await serve(t)
  const page = await get("/vi/cap-nhat/2020-01-01?hero=airi")
  assert.equal(page.status, 200)
  assert.equal(content(await page.text(), "og:title"), undefined)
  assert.equal((await get("/share/patch/vi/2020-01-01.jpg?hero=airi")).status, 404)
  // An entry the patch does not hold is told by its part, which is where the page opens.
  const near = await (await get("/vi/cap-nhat/2026-11-17?hero=nobody")).text()
  assert.equal(content(near, "og:title"), "Tướng thay đổi — Giữa mùa lần 3")
  assert.equal((await get("/vi/cap-nhat/2026-11-17")).status, 404)
})
