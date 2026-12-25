import { readFile } from "node:fs/promises"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import path from "node:path"
import { loadImage, type Image } from "@napi-rs/canvas"
import { readWikiAddress, WIKI_LOCALES, wikiPrefix, type WikiLocale } from "@aov/ui/lib/wiki-routes"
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
import { skinMeta, type SharedSkin } from "../../src/components/shared-skin.ts"
import { SKIN_PARAM } from "../../src/lib/skin-address.ts"
import { describePage } from "../../src/lib/seo/static-pages.ts"
import {
  cardLocale,
  cardStamp,
  ENTRY_CARD_PATH,
  entryCard,
  entryCardPath,
  entryCardStamp,
  isEntryTab,
  SECTION_CARD_PATH,
  sectionCardStamp,
} from "../../src/lib/share-cards.ts"
import { CARD_SECTIONS } from "../../src/lib/seo/page-meta.ts"
import { WIKI_LOGO } from "../../src/lib/wiki-logo.ts"
import {
  BUILDER_TAB,
  readSharedLineup,
  SHARED_LINEUP_PATH,
  sharedLineupMeta,
  sharedLineupPicture,
  type SharedGuide,
  type SharedLineup,
} from "../../src/features/modes/shared-lineup.ts"
import type { ShareCatalog } from "./catalog.mts"
import { drawBuild } from "./draw-build.mts"
import { drawEntry } from "./draw-entry.mts"
import { drawLineup } from "./draw-lineup.mts"
import { drawSection } from "./draw-section.mts"
import { sectionCardOf, sectionPictures } from "./section-card.mts"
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
  /** Every skin by its key. */
  skinsOf: (locale: WikiLocale) => Promise<ReadonlyMap<string, SharedSkin>>
  /** The published guide of a mode in a language, null for a mode without one. */
  guideOf: (code: string, locale: WikiLocale) => Promise<SharedGuide | null>
  picture: PictureReader
}

interface Card {
  image: Buffer
  /** Every picture was there; a card that misses one is drawn again for the next reader. */
  whole: boolean
}

/**
 * The service behind link previews (ADR-066, ADR-067). It answers these addresses, and nothing of it is needed to read
 * the Wiki:
 *
 * - the Build page itself with a build in its query: the page Caddy would serve, its head describing that build;
 * - `/share/build/<language>/<hero>.jpg` with the same query: the picture that head names;
 * - `/share/entry/<armory part>/<language>/<code>.jpg`: the picture of an item's, enchantment's, arcana's or talent's
 *   page, which the static page names itself;
 * - `/share/section/<section>/<language>.jpg`: the picture of a section's page (the heroes, the arcana…), which the
 *   page names itself, drawn with a few of the section's own entries;
 * - the lineup builder of the auto-chess mode with a lineup in its query, and `/share/lineup/<language>/<mode>.jpg`
 *   with the same query, as for a build;
 * - the skin library with a skin open over it (`?skin=`): its head describes the skin, whose own artwork is the picture.
 */
export function createShareServer({ siteDir, siteUrl, catalogOf, skinsOf, guideOf, picture }: ShareServerOptions) {
  const cards = new Recent<Card>(KEPT_CARDS)
  const drawing = new Map<string, Promise<Card>>()
  let logo: Promise<Image | null> | undefined
  /** The Wiki's logo, the file of the site it serves that the header shows; a card is drawn without it as well. */
  const readLogo = () =>
    (logo ??= readFile(path.join(siteDir, WIKI_LOGO.large))
      .then(loadImage)
      .catch(() => null))

  /** The card kept under its address, or the one being drawn; null when too many are being drawn already. */
  function cardOf(key: string, draw: (picture: PictureReader, logo: Image | null) => Promise<Buffer>) {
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
    const next = readLogo()
      .then((own) => draw(pictureOrGap, own))
      .then((image) => {
        const card = { image, whole }
        if (whole) cards.set(key, card)
        return card
      })
      .finally(() => drawing.delete(key))
    drawing.set(key, next)
    return next
  }

  const buildCardOf = (build: SharedBuild, locale: WikiLocale, prefix: string) =>
    cardOf(sharedBuildPicture(build, prefix), (pictures, own) => drawBuild(build, locale, pictures, own))
  const lineupCardOf = (lineup: SharedLineup, locale: WikiLocale, prefix: string) =>
    cardOf(sharedLineupPicture(lineup, prefix), (pictures, own) => drawLineup(lineup, locale, pictures, own))

  /** A card kept a day where it is whole and current; one missing a picture, or older than the page, is drawn again. */
  function sendCard(response: ServerResponse, card: Card, current = true) {
    end(
      response,
      200,
      {
        "content-type": "image/jpeg",
        "cache-control": card.whole && current ? "public, max-age=86400" : "no-store",
      },
      card.image,
    )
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
    const card = await buildCardOf(build, locale, prefix!)
    if (!card) return end(response, 503, { "retry-after": "5" })
    sendCard(response, card)
  }

  async function answerLineup(url: URL, response: ServerResponse) {
    const [, prefix, file] = url.pathname.slice(SHARED_LINEUP_PATH.length).match(/^\/([a-z]+)\/([^/]+)\.jpg$/) ?? []
    const locale = WIKI_LOCALES.find((row) => row.prefix === prefix)?.locale
    if (!locale || !url.searchParams.has("u")) return end(response, 404)
    const guide = await guideOf(decodeURIComponent(file!), locale)
    if (!guide) return end(response, 404)
    const lineup = readSharedLineup(url.search, guide)
    if (!lineup.units.length) return end(response, 404)
    const card = await lineupCardOf(lineup, locale, prefix!)
    if (!card) return end(response, 503, { "retry-after": "5" })
    sendCard(response, card)
  }

  async function answerEntry(url: URL, response: ServerResponse) {
    const [, tab, prefix, file] =
      url.pathname.slice(ENTRY_CARD_PATH.length).match(/^\/([a-z]+)\/([a-z]+)\/([^/]+)\.jpg$/) ?? []
    const locale = WIKI_LOCALES.find((row) => row.prefix === prefix)?.locale
    if (!locale || !tab || !isEntryTab(tab)) return end(response, 404)
    const catalog = await catalogOf(locale)
    const code = decodeURIComponent(file!)
    const entry = catalog[tab].find((row) => row.code === code)
    if (!entry) return end(response, 404)
    const card = entryCard(tab, entry, locale)
    const drawn = await cardOf(entryCardPath(card, prefix!), (pictures, own) => drawEntry(card, pictures, own))
    if (!drawn) return end(response, 503, { "retry-after": "5" })
    // The page names the card it was written with; a page newer than the catalog here gets no card to keep.
    sendCard(response, drawn, url.searchParams.get("v") === entryCardStamp(card))
  }

  async function answerSection(url: URL, response: ServerResponse) {
    const [, key, prefix] = url.pathname.slice(SECTION_CARD_PATH.length).match(/^\/([A-Za-z]+)\/([a-z]+)\.jpg$/) ?? []
    const locale = WIKI_LOCALES.find((row) => row.prefix === prefix)?.locale
    const section = CARD_SECTIONS.find((candidate) => candidate === key)
    if (!locale || !section || cardLocale(locale) !== locale) return end(response, 404)
    const catalog = await catalogOf(locale)
    const skins = section === "skins" ? await skinsOf(locale) : null
    const card = sectionCardOf(
      section,
      locale,
      sectionPictures(section, catalog, () => skins?.values() ?? []),
    )
    // The address stays while the catalog changes; the card kept here is drawn again when what it shows does.
    const kept = `${SECTION_CARD_PATH}/${section}/${prefix}#${cardStamp(card)}`
    const drawn = await cardOf(kept, (pictures, own) => drawSection(card, pictures, own))
    if (!drawn) return end(response, 503, { "retry-after": "5" })
    sendCard(response, drawn, url.searchParams.get("v") === sectionCardStamp(section, [card.name, card.about]))
  }

  /** The page as Caddy looks for it: its own file, else the one for addresses without a file. */
  async function pageFile(pathname: string) {
    const own = path.resolve(siteDir, `.${decodeURIComponent(pathname)}`, "index.html")
    const inside = own.startsWith(path.resolve(siteDir) + path.sep)
    return (
      (inside && (await readFile(own, "utf8").catch(() => null))) || readFile(path.join(siteDir, "200.html"), "utf8")
    )
  }

  /** The library's page describing the skin open over it. Facebook reads the preview again from og:url, so it is named. */
  async function skinPage(html: string, url: URL, locale: WikiLocale) {
    const address = readWikiAddress(url.pathname)
    const skin = (await skinsOf(locale)).get(url.searchParams.get(SKIN_PARAM)!)
    if (!skin || address.kind !== "page") return html
    const path = `${address.canonical}?${new URLSearchParams({ [SKIN_PARAM]: skin.skinKey })}`
    return describePage(html, { ...skinMeta(skin, locale), path, noindex: true }, siteUrl)
  }

  async function describedPage(url: URL) {
    const html = await pageFile(url.pathname)
    try {
      const locale = WIKI_LOCALES.find((row) => url.pathname.startsWith(`/${row.prefix}/`))!.locale
      if (isSharedSkin(url)) return await skinPage(html, url, locale)
      const catalog = await catalogOf(locale)
      const address = readWikiAddress(url.pathname, catalog.lookup)
      if (address.kind !== "page") return html
      const prefix = wikiPrefix(locale)
      // A language that shows the English picture has none of its own to draw ahead.
      const drawsOwn = cardLocale(locale) === locale
      const mode = address.internalPath.match(LINEUP_PAGE)?.[1]
      if (mode) {
        const guide = await guideOf(decodeURIComponent(mode), locale)
        const lineup = guide && readSharedLineup(url.search, guide)
        if (!lineup?.units.length) return html
        if (drawsOwn) lineupCardOf(lineup, locale, prefix)?.catch(() => {})
        const meta = sharedLineupMeta(lineup, locale)
        return describePage(html, { ...meta, path: `${address.canonical}?${lineup.query}` }, siteUrl)
      }
      const code = address.internalPath.slice(buildPath().length + 1)
      const build = readSharedBuild(
        readBuildQuery(url.searchParams),
        catalog,
        heroOf(catalog, decodeURIComponent(code)),
        locale,
      )
      if (isEmptyBuild(build.query)) return html
      const meta = sharedBuildMeta(build, locale)
      // Drawn already when the app asks for the picture right after the page.
      if (drawsOwn) buildCardOf(build, locale, prefix)?.catch(() => {})
      const search = meta.path.slice(meta.path.indexOf("?"))
      return describePage(html, { ...meta, path: `${address.canonical}${search}` }, siteUrl)
    } catch (error) {
      console.error("A shared link could not be described:", error)
      return html
    }
  }

  async function answer(request: IncomingMessage, response: ServerResponse) {
    if (request.method !== "GET" && request.method !== "HEAD") return end(response, 405, { allow: "GET, HEAD" })
    if (request.url === "/health") return end(response, 200, { "content-type": "text/plain" }, "ok")
    const url = URL.parse(request.url ?? "", siteUrl)
    if (!url || url.search.length > LONGEST_QUERY) return end(response, 400)
    if (url.pathname.startsWith(`${SHARED_BUILD_PATH}/`)) return answerPicture(url, response)
    if (url.pathname.startsWith(`${ENTRY_CARD_PATH}/`)) return answerEntry(url, response)
    if (url.pathname.startsWith(`${SHARED_LINEUP_PATH}/`)) return answerLineup(url, response)
    if (url.pathname.startsWith(`${SECTION_CARD_PATH}/`)) return answerSection(url, response)
    if (!isSharedBuild(url) && !isSharedLineup(url) && !isSharedSkin(url)) return end(response, 404)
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

/** The lineup builder of a mode, by its internal path: `/modes/co-lien-quan/builder`. */
const LINEUP_PAGE = new RegExp(`^/modes/([^/]+)/${BUILDER_TAB}/?$`)

/** Whether an address is a mode's lineup builder, in a language, with a lineup in its query. */
function isSharedLineup(url: URL) {
  const address = readWikiAddress(url.pathname)
  return address.kind === "page" && /^\/modes\/[^/]+\//.test(address.internalPath) && url.searchParams.has("u")
}

/** The skin library, by its internal path. */
const SKINS_PAGE = "/skins"

/** Whether an address is the skin library, in a language, with a skin open over it. */
function isSharedSkin(url: URL) {
  const address = readWikiAddress(url.pathname)
  return address.kind === "page" && address.internalPath === SKINS_PAGE && !!url.searchParams.get(SKIN_PARAM)
}

function end(response: ServerResponse, status: number, headers: Record<string, string> = {}, body?: Buffer | string) {
  response.writeHead(status, { ...headers, "content-length": Buffer.byteLength(body ?? "") })
  response.end(body)
}
