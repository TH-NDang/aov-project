import assert from "node:assert/strict"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { createServer, type RequestListener } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import path from "node:path"
import { test, type TestContext } from "node:test"
import { loadImage } from "@napi-rs/canvas"
import { registerFonts } from "../../aov-wiki/scripts/share/canvas.mts"
import { cardStore } from "../../aov-wiki/scripts/share/card-store.mts"
import { streamLinks } from "../scripts/share/stream-links.mts"
import { matchPicture } from "../src/lib/seo/match-card.ts"
import { gameCardPath, sharedGame } from "../src/lib/seo/moment-meta.ts"
import { competition, matchesOf } from "./fixtures/competition.ts"
import { sharedGameOf } from "./fixtures/shared-game.ts"

registerFonts()

const PAGE = `<!doctype html>
<html lang="vi"><head>
<title data-static-head>AOV Stream</title>
<!-- seo:head --><!-- /seo:head -->
</head><body><div id="root"><!-- seo:body --></div></body></html>`

const cup = competition([{ key: "F", a: "a", b: "b", score: [0, 1], bestOf: 1, seriesId: "series" }], { id: "cup" })
const answers: Record<string, unknown> = {
  "/api/community/v1/games?seriesId=series": { items: [sharedGameOf()] },
  "/api/community/v1/games?seriesId=other": { items: [] },
  "/api/community/v1/games/game-3": sharedGameOf(),
  "/api/community/v1/competitions/cup": cup,
}

async function listen(t: TestContext, answer: RequestListener) {
  const server = createServer(answer)
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => server.close())
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

/** Stream's part of the service over a small API; `down` has the API fail at everything. */
async function serve(t: TestContext, { down = false } = {}) {
  const siteDir = await mkdtemp(path.join(tmpdir(), "stream-links-"))
  t.after(() => rm(siteDir, { recursive: true, force: true }))
  await writeFile(path.join(siteDir, "200.html"), PAGE)
  const asked: string[] = []
  const api = await listen(t, (request, response) => {
    asked.push(request.url!)
    const found = answers[request.url!]
    response.writeHead(down ? 400 : found ? 200 : 404).end(JSON.stringify(found ?? {}))
  })
  const worn: string[] = []
  const link = streamLinks({
    siteDir,
    siteUrl: "https://aov.test/stream",
    communityApi: api,
    wikiApi: api,
    cards: cardStore(() => Promise.resolve(null)),
    heroArtOf: () => Promise.resolve(null),
    skinArtOf: (key, hero) => {
      worn.push(`${key} of ${hero}`)
      return Promise.resolve(null)
    },
  })
  const own = await listen(t, (request, response) => {
    const answer = link(new URL(request.url!, "https://aov.test"))
    if (answer) void Promise.resolve(answer(response)).catch(() => response.writeHead(503).end())
    else response.writeHead(418).end()
  })
  return { asked, worn, get: (address: string) => fetch(own + address) }
}

const content = (html: string, name: string) =>
  html.match(new RegExp(`(?:property|name)="${name}" content="([^"]*)"`))?.[1]?.replaceAll("&amp;", "&")

test("a link into a game gets the page with a head that describes what it names", async (t) => {
  const { get } = await serve(t)
  const response = await get("/stream/matches/series?game=3&player=p1")
  const html = await response.text()
  assert.equal(response.headers.get("cache-control"), "no-cache")
  assert.equal(content(html, "og:title"), "Build Yue của SLEEPY (AAA), ván 3 AAA gặp BBB")
  assert.ok(content(html, "og:description")?.startsWith("Chung kết tổng, Giải &lt;thử"), "its words are escaped")
  assert.equal(content(html, "og:url"), "https://aov.test/stream/matches/series?game=3&player=p1")
  assert.match(content(html, "og:image")!, /^https:\/\/aov\.test\/share\/game\/vi\/series\/3\.jpg\?player=p1&v=\w+$/)
  assert.ok(html.includes('rel="canonical" href="https://aov.test/stream/competitions/cup/matches/F"'))

  const titles = async (address: string) => content(await (await get(address)).text(), "og:title")
  assert.match((await titles("/stream/matches/series?game=3&fight=404"))!, /^Giao tranh 6:44/)
  assert.match((await titles("/stream/competitions/cup/matches/F?game=3"))!, /^Ván 3: BBB thắng AAA/)
  assert.match((await titles("/stream/games/game-3?game=3&player=red-support"))!, /^Build Alice/)
})

test("a link to a game nobody published opens the page as it is, and so does any while the API is away", async (t) => {
  t.mock.method(console, "error", () => {})
  const { get } = await serve(t)
  for (const address of ["/stream/matches/series?game=9", "/stream/matches/other?game=3", "/stream/games/gone"]) {
    const response = await get(address)
    assert.deepEqual([response.status, await response.text()], [200, PAGE], address)
  }
  const away = await serve(t, { down: true })
  const response = await away.get("/stream/matches/series?game=3")
  assert.deepEqual([response.status, await response.text()], [200, PAGE])
})

test("addresses that are not its own are left to the rest of the service", async (t) => {
  const { asked, get } = await serve(t)
  for (const address of [
    "/stream/",
    "/stream/matches/series",
    "/stream/matches/series?second=40",
    "/stream/teams/a?game=3",
    "/stream/matches/..%2Fgames?game=3",
    "/vi/kho/build?items=giay",
    "/share/build/vi/yue.jpg?items=giay",
  ])
    assert.equal((await get(address)).status, 418, address)
  assert.deepEqual(asked, [])
})

test("the picture of a game is a 1200×630 JPEG, kept a day under the stamp of the page alone", async (t) => {
  const { get } = await serve(t)
  const named = gameCardPath(sharedGame(sharedGameOf(), {}, "vi-VN"), "vi")
  const current = await get(named)
  assert.equal(current.headers.get("content-type"), "image/jpeg")
  const keeps = async (address: string) => (await get(address)).headers.get("cache-control")
  const whole = named.replace(/\?.*/, "")
  assert.equal(current.headers.get("cache-control"), "public, max-age=86400")
  assert.equal(await keeps(whole), "public, max-age=300", "the app shows it before its page has a stamp")
  assert.equal(await keeps(`${whole}?v=old`), "no-store")
  assert.equal(await keeps(`${whole}?fight=404`), "no-store", "the map has no pictures of the objectives here")
  const { width, height } = await loadImage(Buffer.from(await current.arrayBuffer()))
  assert.deepEqual([width, height], [1200, 630])
  for (const query of ["?player=p1", "?player=red-support", "?fight=404"])
    assert.equal((await get(whole + query)).headers.get("content-type"), "image/jpeg", query)
  for (const address of ["/share/game/xx/series/3.jpg", "/share/game/vi/series/9.jpg", "/share/game/vi/series/3.png"])
    assert.equal((await get(address)).status, 404, address)
})

test("a player's picture follows its look, and the upright one is saved apart from the link's", async (t) => {
  const { worn, get } = await serve(t)
  const size = async (query: string) => {
    const { width, height } = await loadImage(Buffer.from(await (await get(query)).arrayBuffer()))
    return [width, height]
  }
  const player = "/share/game/vi/series/3.jpg?player=p1"
  const all = "show=spell,emblems,arcana,order&names=items,spell,emblems,arcana"
  assert.deepEqual(await size(`${player}&${all}`), [1200, 630])
  assert.deepEqual(await size(`${player}&show=items&names=items`), [1200, 630])
  assert.deepEqual(await size(`${player}&${all}&tall=1`), [1080, 1350])
  assert.deepEqual(await size(`${player}&skin=yue-1&tall=1`), [1080, 1350])
  assert.deepEqual(await size("/share/game/vi/series/3.jpg?fight=404&tall=1"), [1200, 630], "only a build has one")
  assert.deepEqual(worn, ["yue-1 of yue"])
})

test("the picture of a match shows its score and its games, in either language", async (t) => {
  const { asked, get } = await serve(t)
  for (const locale of ["vi-VN", "en-US"]) {
    const response = await get(matchPicture(matchesOf(cup)[0]!, locale)!.url)
    assert.deepEqual([response.status, response.headers.get("content-type")], [200, "image/jpeg"])
    assert.equal(response.headers.get("cache-control"), "public, max-age=86400")
  }
  assert.deepEqual(asked, ["/api/community/v1/competitions/cup", "/api/community/v1/games?seriesId=series"])
  for (const address of ["/share/match/vi/cup/S9.jpg", "/share/match/vi/gone/F.jpg", "/share/match/th/cup/F.jpg"])
    assert.equal((await get(address)).status, 404, address)
})
