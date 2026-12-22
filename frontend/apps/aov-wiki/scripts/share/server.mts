import { readFile } from "node:fs/promises"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import path from "node:path"
import { loadImage, type Image } from "@napi-rs/canvas"
import { readWikiAddress, WIKI_LOCALES, type WikiLocale } from "@aov/ui/lib/wiki-routes"
import {
  NO_HERO,
  readSharedBuild,
  SHARED_BUILD_PATH,
  sharedBuildMeta,
  sharedBuildPicture,
  type SharedBuild,
} from "../../src/features/warehouse/build/shared-build.ts"
import { BUILD_KEYS, buildPath, isEmptyBuild, readBuildQuery } from "../../src/lib/build-address.ts"
import { buildHeroOf } from "../../src/lib/hero-forms.ts"
import { describePage } from "../../src/lib/seo/static-pages.ts"
import type { ShareCatalog } from "./catalog.mts"
import { drawBuild } from "./draw-build.mts"
import type { PictureReader } from "./pictures.mts"
import { Recent } from "./recent.mts"

/** Cards kept drawn, about 120 KB each. */
const KEPT_CARDS = 200
/** Cards drawn at once; past this a request is turned away instead of piling up. */
const MOST_DRAWING = 12
/** A real build's query stays far below this; a longer one is not read. */
const LONGEST_QUERY = 4_000

export interface ShareServerOptions {
  /** The folder Caddy serves the Wiki from, read for the page a link opens. */
  siteDir: string
  siteUrl: string
  catalogOf: (locale: WikiLocale) => Promise<ShareCatalog>
  picture: PictureReader
}

interface Card {
  image: Buffer
  /** Every picture was there; a card that misses one is drawn again for the next reader. */
  whole: boolean
}

/**
 * The service behind links to a build (ADR-066). It answers two addresses, and nothing of it is needed to read the Wiki:
 *
 * - the Build page itself with a build in its query: the page Caddy would serve, its head describing that build;
 * - `/share/build/<language>/<hero>.jpg` with the same query: the picture that head names.
 */
export function createShareServer({ siteDir, siteUrl, catalogOf, picture }: ShareServerOptions) {
  const cards = new Recent<Card>(KEPT_CARDS)
  const drawing = new Map<string, Promise<Card>>()
  let mark: Promise<Image | null> | undefined
  /** The Wiki's mark, a file of the site it serves; a card is drawn without it as well. */
  const readMark = () =>
    (mark ??= readFile(path.join(siteDir, "aov-mark.svg"))
      .then(loadImage)
      .catch(() => null))

  function cardOf(build: SharedBuild, locale: WikiLocale, prefix: string): Promise<Card> | null {
    const key = sharedBuildPicture(build, prefix)
    const held = cards.get(key)
    if (held) return Promise.resolve(held)
    const started = drawing.get(key)
    if (started) return started
    if (drawing.size >= MOST_DRAWING) return null
    let whole = true
    const pictureOrGap: PictureReader = async (url) => {
      const found = await picture(url)
      if (!found) whole = false
      return found
    }
    const next = readMark()
      .then((own) => drawBuild(build, locale, pictureOrGap, own))
      .then((image) => {
        const card = { image, whole }
        if (whole) cards.set(key, card)
        return card
      })
      .finally(() => drawing.delete(key))
    drawing.set(key, next)
    return next
  }

  async function answerPicture(url: URL, response: ServerResponse) {
    const [, prefix, file] = url.pathname.slice(SHARED_BUILD_PATH.length).match(/^\/([a-z]+)\/([^/]+)\.jpg$/) ?? []
    const locale = WIKI_LOCALES.find((row) => row.prefix === prefix)?.locale
    const query = readBuildQuery(url.searchParams)
    if (!locale || isEmptyBuild(query)) return end(response, 404)
    const catalog = await catalogOf(locale)
    const code = decodeURIComponent(file!)
    const build = readSharedBuild(query, catalog, code === NO_HERO ? null : heroOf(catalog, code), locale)
    if (isEmptyBuild(build.query)) return end(response, 404)
    const card = await cardOf(build, locale, prefix!)
    if (!card) return end(response, 503, { "retry-after": "5" })
    end(
      response,
      200,
      {
        "content-type": "image/jpeg",
        "cache-control": card.whole ? "public, max-age=86400" : "no-store",
      },
      card.image,
    )
  }

  /** The page as Caddy looks for it: its own file, else the one for addresses without a file. */
  async function pageFile(pathname: string) {
    const own = path.resolve(siteDir, `.${decodeURIComponent(pathname)}`, "index.html")
    const inside = own.startsWith(path.resolve(siteDir) + path.sep)
    return (
      (inside && (await readFile(own, "utf8").catch(() => null))) || readFile(path.join(siteDir, "200.html"), "utf8")
    )
  }

  async function describedPage(url: URL) {
    const html = await pageFile(url.pathname)
    try {
      const locale = WIKI_LOCALES.find((row) => url.pathname.startsWith(`/${row.prefix}/`))!.locale
      const catalog = await catalogOf(locale)
      const address = readWikiAddress(url.pathname, catalog.lookup)
      if (address.kind !== "page") return html
      const code = address.internalPath.slice(buildPath().length + 1)
      const build = readSharedBuild(
        readBuildQuery(url.searchParams),
        catalog,
        heroOf(catalog, decodeURIComponent(code)),
        locale,
      )
      if (isEmptyBuild(build.query)) return html
      const prefix = WIKI_LOCALES.find((row) => row.locale === locale)!.prefix
      const meta = sharedBuildMeta(build, locale, prefix)
      // Drawn already when the app asks for the picture right after the page.
      cardOf(build, locale, prefix)?.catch(() => {})
      const search = meta.path.slice(meta.path.indexOf("?"))
      return describePage(html, { ...meta, path: `${address.canonical}${search}` }, siteUrl)
    } catch (error) {
      console.error("A shared build could not be described:", error)
      return html
    }
  }

  async function answer(request: IncomingMessage, response: ServerResponse) {
    if (request.method !== "GET" && request.method !== "HEAD") return end(response, 405, { allow: "GET, HEAD" })
    if (request.url === "/health") return end(response, 200, { "content-type": "text/plain" }, "ok")
    const url = URL.parse(request.url ?? "", siteUrl)
    if (!url || url.search.length > LONGEST_QUERY) return end(response, 400)
    if (url.pathname.startsWith(`${SHARED_BUILD_PATH}/`)) return answerPicture(url, response)
    if (!isSharedBuild(url)) return end(response, 404)
    end(
      response,
      200,
      { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
      await describedPage(url),
    )
  }

  return createServer((request, response) => {
    answer(request, response).catch((error: unknown) => {
      // An address with a broken "%" escape is the asker's mistake.
      if (error instanceof URIError) return end(response, 400)
      console.error(`${request.method} ${request.url} failed:`, error)
      if (response.headersSent) response.destroy()
      else end(response, 503)
    })
  })
}

const heroOf = (catalog: ShareCatalog, code: string) => {
  const hero = code ? buildHeroOf(catalog.heroes, code) : undefined
  return hero ? { code: hero.code, name: hero.name, art: hero.portrait?.currentVersion?.url } : null
}

/** Whether an address is the Build page, in a language, with a part of a build in its query. */
function isSharedBuild(url: URL) {
  const address = readWikiAddress(url.pathname)
  return (
    address.kind === "page" &&
    (address.internalPath === buildPath() || address.internalPath.startsWith(`${buildPath()}/`)) &&
    BUILD_KEYS.some((key) => url.searchParams.has(key))
  )
}

function end(response: ServerResponse, status: number, headers: Record<string, string> = {}, body?: Buffer | string) {
  response.writeHead(status, { ...headers, "content-length": Buffer.byteLength(body ?? "") })
  response.end(body)
}
