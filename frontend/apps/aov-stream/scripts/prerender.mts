/**
 * Writes one static HTML file per public page of Stream into dist/, plus sitemap.xml, from community-service's public
 * API: the lists, every published competition and its matches, every team, player and person they name, every
 * published page and every post of the public feed.
 *
 * Runs after `vite build` and can run again at any time without rebuilding: it reads the template from dist/200.html
 * and replaces what an earlier run wrote. See backend/docs/adr/ADR-062-stream-static-prerender.md.
 */
import type { CommunityProfile, CompetitionView, FeedPost, PageSlice } from "@aov/community-contracts"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { competitionPlayerNames, playerPageName } from "../src/lib/player-names.ts"
import { parseStreamUrl, streamBasePath } from "../src/lib/seo/site-url.ts"
import {
  buildStaticPages,
  renderSitemap,
  renderStaticPage,
  repeatedMeta,
  type StreamCatalog,
  type StreamStaticPage,
} from "../src/lib/seo/static-pages.ts"

/** A whole competition is large, so they come a few at a time; pages are small. The API allows up to 100. */
const COMPETITION_PAGE_SIZE = 25
const PAGE_SIZE = 100
const ATTEMPTS = 3
const REQUEST_TIMEOUT_MS = 60_000
/** Directories written only by this script; removing them is how what was withdrawn disappears. */
const OWNED_DIRECTORIES = ["competitions", "matches", "teams", "players", "people", "pages", "posts", "credits"]

/** The API answered, with no competition at all: a new system, or a fault that must not wipe the pages online. */
export class NothingPublished extends Error {}

function apiReader(apiBase: string, retryDelayMs: number) {
  return async function read<T>(apiPath: string, params: Record<string, string>): Promise<T> {
    const url = `${apiBase.replace(/\/$/, "")}/api/community/v1${apiPath}?${new URLSearchParams(params)}`
    let failure: unknown
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      try {
        // No credentials: only what any anonymous reader can see may reach a static page.
        const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
        if (response.ok) return (await response.json()) as T
        failure = new Error(`${url} answered ${response.status}`)
        if (response.status !== 429 && response.status < 500) break
      } catch (error) {
        failure = error
      }
      if (attempt < ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt))
    }
    throw failure
  }
}

type Reader = ReturnType<typeof apiReader>

/**
 * Every row of a list. A list that changed while it was read, so that a row moved from one page to another or the
 * count is not the one it began with, is read again from its start rather than published with a row missing.
 */
async function readAll<T>(read: Reader, apiPath: string, size: number, idOf: (row: T) => string) {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const rows = new Map<string, T>()
    let total: number | null = null
    for (let page = 0; ; page++) {
      const slice = await read<PageSlice<T>>(apiPath, { page: String(page), size: String(size) })
      if (total !== null && slice.totalElements !== total) break
      total = slice.totalElements
      for (const item of slice.items) rows.set(idOf(item), item)
      if (!slice.items.length || (page + 1) * size >= total) break
    }
    if (rows.size === total) return [...rows.values()]
  }
  throw new Error(`${apiPath} kept changing while it was read; the next run reads it again.`)
}

/** What anonymous readers see, with names written as Stream shows them (src/lib/player-names.ts). */
export async function readCatalog(apiBase: string, retryDelayMs = 1000): Promise<StreamCatalog> {
  const read = apiReader(apiBase, retryDelayMs)
  // One list after the other, so the API never answers more than one of these reads at a time.
  const competitions = await readAll<CompetitionView>(read, "/competitions", COMPETITION_PAGE_SIZE, ({ id }) => id)
  const pages = await readAll<CommunityProfile>(read, "/pages", PAGE_SIZE, ({ id }) => id)
  const posts = await readAll<FeedPost>(read, "/posts", PAGE_SIZE, ({ post }) => post.id)
  return {
    competitions: competitions.map(competitionPlayerNames),
    pages: pages.map(playerPageName),
    posts,
  }
}

function staticFile(distDir: string, page: StreamStaticPage) {
  const route = page.address ?? page.meta.path
  const relative = route === "/" ? "index.html" : path.join(decodeURI(route.slice(1)), "index.html")
  const file = path.resolve(distDir, relative)
  // Codes come from the API; a malformed one must not be able to write outside the site.
  if (!file.startsWith(path.resolve(distDir) + path.sep)) throw new Error(`Refusing to write ${route}.`)
  return file
}

async function mapLimit<T>(values: readonly T[], limit: number, map: (value: T) => Promise<void>) {
  let next = 0
  const worker = async () => {
    while (next < values.length) await map(values[next++]!)
  }
  await Promise.all(Array.from({ length: limit }, worker))
}

export interface PrerenderOptions {
  distDir: string
  /** Stream's public address with its base path, such as https://athahub.com/stream (parseStreamUrl). */
  siteUrl: string
  apiBase: string
  retryDelayMs?: number
}

export async function prerender({ distDir, siteUrl, apiBase, retryDelayMs }: PrerenderOptions) {
  const template = await readFile(path.join(distDir, "200.html"), "utf8").catch(() => {
    throw new Error(`${distDir} has no 200.html. Run the Stream build first.`)
  })

  // Everything is prepared before anything is touched, so a failing API leaves the previous pages online.
  const catalog = await readCatalog(apiBase, retryDelayMs)
  if (!catalog.competitions.length) throw new NothingPublished("The public API returned no published competitions.")
  const pages = buildStaticPages(catalog, { basePath: streamBasePath(siteUrl) })
  const files = pages.map((page) => ({
    file: staticFile(distDir, page),
    html: renderStaticPage(template, page, siteUrl),
  }))
  const sitemap = renderSitemap(pages, siteUrl)

  await Promise.all(
    OWNED_DIRECTORIES.map((directory) => rm(path.join(distDir, directory), { recursive: true, force: true })),
  )
  await mapLimit(files, 32, async ({ file, html }) => {
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, html)
  })
  await writeFile(path.join(distDir, "sitemap.xml"), sitemap)

  return { pages, catalog }
}

async function main() {
  const { loadEnv } = await import("vite")
  const appRoot = fileURLToPath(new URL("..", import.meta.url))
  const env = loadEnv("production", appRoot, "")
  const siteUrl = parseStreamUrl(env.VITE_STREAM_URL)
  if (!siteUrl)
    throw new Error("VITE_STREAM_URL must be Stream's public address, for example https://example.com/stream.")

  const apiBase = env.COMMUNITY_API_TARGET || "http://localhost:8082"
  const { pages, catalog } = await prerender({ distDir: path.join(appRoot, "dist"), siteUrl, apiBase })

  for (const repeated of repeatedMeta(pages)) console.warn(`Repeated ${repeated}`)
  console.log(
    `Prerendered ${pages.length} pages for ${siteUrl} from ${apiBase}: ${catalog.competitions.length} competitions, ` +
      `${catalog.pages.length} published pages, ${catalog.posts.length} posts.`,
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
