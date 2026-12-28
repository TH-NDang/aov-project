import assert from "node:assert/strict"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import path from "node:path"
import { after, test } from "node:test"
import { NothingPublished, prerender } from "../scripts/prerender.mts"
import { ReleasedWithoutPages, runPrerenderJob } from "../scripts/prerender-job.mts"
import { streamCatalog } from "./fixtures/stream-catalog.ts"

const SITE = "https://athahub.com/stream"
const TEMPLATE = `<!doctype html>
<html lang="vi">
  <head>
    <title data-static-head>AOV Stream</title>
    <!-- seo:head -->
    <meta data-static-head name="robots" content="noindex" />
    <!-- /seo:head -->
    <script type="module" src="/stream/assets/app-BUNDLE.js"></script>
  </head>
  <body>
    <div id="root"><!-- seo:body --></div>
  </body>
</html>`

type Answer = (url: URL, request: IncomingMessage) => { status?: number; body?: unknown }
let answer: Answer = () => ({ status: 500 })
const requests: string[] = []
const server = createServer((request: IncomingMessage, response: ServerResponse) => {
  const url = new URL(request.url ?? "/", "http://api")
  requests.push(`${url.pathname}${url.search}`)
  const { status = 200, body } = answer(url, request)
  response.writeHead(status, { "content-type": "application/json" })
  response.end(JSON.stringify(body ?? {}))
})
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
const apiBase = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
const folders: string[] = []
after(async () => {
  server.close()
  await Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true })))
})

/** The public API serving a catalog, one slice per request as the real one pages it. */
function serving(catalog = streamCatalog()): Answer {
  return (url) => {
    const rows =
      url.pathname === "/api/community/v1/competitions"
        ? catalog.competitions
        : url.pathname === "/api/community/v1/pages"
          ? catalog.pages
          : url.pathname === "/api/community/v1/posts"
            ? catalog.posts
            : null
    if (!rows) return { status: 404 }
    const [page, size] = [Number(url.searchParams.get("page")), Number(url.searchParams.get("size"))]
    return { body: { items: rows.slice(page * size, page * size + size), totalElements: rows.length, page, size } }
  }
}

async function folder() {
  const made = await mkdtemp(path.join(tmpdir(), "stream-prerender-"))
  folders.push(made)
  return made
}

/** A Stream build as vite build leaves it: the shell twice and one bundle file. */
async function built(bundle = "one") {
  const dist = await folder()
  await mkdir(path.join(dist, "assets"))
  const shell = TEMPLATE.replace("BUNDLE", bundle)
  await Promise.all([
    writeFile(path.join(dist, "200.html"), shell),
    writeFile(path.join(dist, "index.html"), shell),
    writeFile(path.join(dist, "assets", `app-${bundle}.js`), `// ${bundle}`),
  ])
  return dist
}

const exists = (file: string) =>
  stat(file).then(
    () => true,
    () => false,
  )

test("prerender writes a page per public address and the sitemap, and drops what a run before wrote", async () => {
  answer = serving()
  requests.length = 0
  const dist = await built()
  await mkdir(path.join(dist, "teams", "gone"), { recursive: true })
  await writeFile(path.join(dist, "teams", "gone", "index.html"), "old")

  const { pages } = await prerender({ distDir: dist, siteUrl: SITE, apiBase, retryDelayMs: 1 })

  assert.equal(pages.length, 24)
  assert.deepEqual(requests, [
    "/api/community/v1/competitions?page=0&size=25",
    "/api/community/v1/pages?page=0&size=100",
    "/api/community/v1/posts?page=0&size=100",
  ])
  const team = await readFile(path.join(dist, "teams", "a", "index.html"), "utf8")
  assert.ok(team.includes('<link data-static-head rel="canonical" href="https://athahub.com/stream/teams/a" />'))
  assert.ok(team.includes('<script type="module" src="/stream/assets/app-one.js"></script>'))
  const home = await readFile(path.join(dist, "index.html"), "utf8")
  assert.ok(home.includes('"@type":"WebSite"'))
  assert.ok(!home.includes("noindex"))
  assert.ok((await readFile(path.join(dist, "200.html"), "utf8")).includes("noindex"), "the shell stays unindexed")
  assert.ok(await exists(path.join(dist, "pages", "team-b", "index.html")))
  assert.ok(!(await exists(path.join(dist, "teams", "b"))), "team b has its own page")
  assert.ok(!(await exists(path.join(dist, "teams", "gone"))))
  assert.ok(await exists(path.join(dist, "competitions", "c1", "matches", "F", "index.html")))
  assert.ok(await exists(path.join(dist, "posts", "post-1", "index.html")))
  const bySeries = await readFile(path.join(dist, "matches", "series-f", "index.html"), "utf8")
  assert.ok(
    bySeries.includes('rel="canonical" href="https://athahub.com/stream/competitions/c1/matches/F"'),
    "a match opened by its series names its competition's address",
  )
  const sitemap = await readFile(path.join(dist, "sitemap.xml"), "utf8")
  assert.ok(sitemap.includes("<loc>https://athahub.com/stream/competitions/c1</loc><lastmod>2026-11-11</lastmod>"))
})

test("a failing API leaves the pages of the run before untouched", async () => {
  const dist = await built()
  answer = serving()
  await prerender({ distDir: dist, siteUrl: SITE, apiBase, retryDelayMs: 1 })
  const before = await readFile(path.join(dist, "teams", "a", "index.html"), "utf8")

  requests.length = 0
  answer = (url) => (url.pathname.endsWith("/pages") ? { status: 503 } : serving()(url, undefined!))
  await assert.rejects(prerender({ distDir: dist, siteUrl: SITE, apiBase, retryDelayMs: 1 }), /answered 503/)
  assert.equal(requests.filter((request) => request.includes("/pages")).length, 3, "three tries")
  assert.equal(await readFile(path.join(dist, "teams", "a", "index.html"), "utf8"), before)

  answer = (url) => (url.pathname.endsWith("/pages") ? { status: 403 } : serving()(url, undefined!))
  requests.length = 0
  await assert.rejects(prerender({ distDir: dist, siteUrl: SITE, apiBase, retryDelayMs: 1 }), /answered 403/)
  assert.equal(requests.filter((request) => request.includes("/pages")).length, 1, "a refusal is not tried again")
})

test("a list that changes while it is read is read again from its start", async () => {
  const catalog = streamCatalog()
  let reads = 0
  answer = (url) => {
    if (!url.pathname.endsWith("/pages")) return serving(catalog)(url, undefined!)
    reads++
    // The first read claims more rows than it gives, then the count moves: a page was published meanwhile.
    if (reads === 1) return { body: { items: catalog.pages.slice(0, 1), totalElements: 150 } }
    if (reads === 2) return { body: { items: catalog.pages.slice(1, 2), totalElements: 151 } }
    return serving(catalog)(url, undefined!)
  }
  const { catalog: read } = await prerender({ distDir: await built(), siteUrl: SITE, apiBase, retryDelayMs: 1 })
  assert.equal(read.pages.length, catalog.pages.length)
  assert.equal(reads, 3)
})

test("the job publishes the first build at once, then the pages, and keeps them when the API fails", async () => {
  const site = await folder()
  answer = serving()
  assert.equal(await runPrerenderJob({ distDir: await built(), siteDir: site, siteUrl: SITE, apiBase }), 24)
  assert.ok(await exists(path.join(site, "teams", "a", "index.html")))
  assert.ok(await exists(path.join(site, "sitemap.xml")))
  assert.ok(await exists(path.join(site, ".published-bundle.json")))

  // The same release again, with the API down: the job fails and the site keeps its pages.
  answer = () => ({ status: 500 })
  await assert.rejects(
    runPrerenderJob({ distDir: await built(), siteDir: site, siteUrl: SITE, apiBase, retryDelayMs: 1 }),
    (error) => !(error instanceof ReleasedWithoutPages),
  )
  assert.ok(await exists(path.join(site, "teams", "a", "index.html")))
})

test("a new release goes out without pages when they cannot be made, so its bundle meets its API", async () => {
  const site = await folder()
  answer = serving()
  await runPrerenderJob({ distDir: await built("one"), siteDir: site, siteUrl: SITE, apiBase })

  answer = () => ({ status: 500 })
  await assert.rejects(
    runPrerenderJob({ distDir: await built("two"), siteDir: site, siteUrl: SITE, apiBase, retryDelayMs: 1 }),
    ReleasedWithoutPages,
  )
  assert.ok(await exists(path.join(site, "assets", "app-two.js")))
  assert.ok((await readFile(path.join(site, "index.html"), "utf8")).includes("app-two.js"))
  assert.ok(!(await exists(path.join(site, "teams"))), "pages that load the old bundle go with it")

  // A renderer that cannot even load lets a new release out the same way.
  await assert.rejects(
    runPrerenderJob({
      distDir: await built("three"),
      siteDir: site,
      siteUrl: SITE,
      apiBase,
      loadRenderer: () => Promise.reject(new Error("Cannot find module")),
    }),
    ReleasedWithoutPages,
  )
  assert.ok(await exists(path.join(site, "assets", "app-three.js")))
})

test("a new system with nothing published goes out without pages, a site that had competitions reports it", async () => {
  const site = await folder()
  answer = serving({ competitions: [], pages: [], posts: [] })
  assert.equal(await runPrerenderJob({ distDir: await built(), siteDir: site, siteUrl: SITE, apiBase }), 0)
  assert.ok(await exists(path.join(site, "200.html")))

  answer = serving()
  await runPrerenderJob({ distDir: await built(), siteDir: site, siteUrl: SITE, apiBase })
  answer = serving({ competitions: [], pages: [], posts: [] })
  await assert.rejects(
    runPrerenderJob({ distDir: await built(), siteDir: site, siteUrl: SITE, apiBase }),
    (error) => error instanceof NothingPublished,
  )
  assert.ok(await exists(path.join(site, "competitions", "c1", "index.html")), "the pages stay")
})
