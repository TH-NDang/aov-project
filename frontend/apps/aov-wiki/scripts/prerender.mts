/**
 * Writes one static HTML file per public page and language into dist/, plus sitemap.xml and robots.txt, from the
 * public API. Older addresses of each page get a file that leads to it (ADR-039).
 *
 * Runs after `vite build` and can run again at any time without rebuilding: it reads the template from dist/200.html
 * and replaces what an earlier run wrote. See backend/docs/adr/ADR-022-wiki-static-prerender.md.
 */
import type { HeroRole } from "../src/lib/hero-classifications.ts"
import { otherHeroNames, type HeroNameIndex } from "../src/lib/hero-names.ts"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { renderRobots } from "../src/lib/seo/head-tags.ts"
import { inOwnLanguage } from "../src/lib/seo/localized-meta.ts"
import { patchMeta } from "../src/lib/seo/page-meta.ts"
import {
  NOTE_DOMAINS,
  patchesNewestFirst,
  type NoteDomain,
  type NoteRow,
  type PatchNotes,
} from "../src/lib/seo/patch-notes.ts"
import { parseSiteUrl } from "../src/lib/seo/site-url.ts"
import { loadPhrases } from "../src/locales/index.ts"
import { imageResizeMode } from "@aov/ui/lib/sized-image"
import {
  buildStaticPages,
  renderSitemap,
  renderStaticPage,
  repeatedMeta,
  STATIC_REGION,
  type LocaleCatalog,
  type PublishedBuild,
  type PublishedCatalog,
  type PublishedEntry,
  type PublishedHero,
  type PublishedMap,
  type PublishedMode,
  type PublishedPatch,
  type StaticPage,
} from "../src/lib/seo/static-pages.ts"
import { BATTLE_PASS_WORDS, passLeadHero, readBattlePasses } from "../src/lib/battle-pass.ts"
import { passMetaSource, type PassMetaSkin } from "../src/lib/battle-pass-meta.ts"
import { PASS_SEASONS } from "../src/lib/battle-pass-seasons.ts"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import { warehouseText } from "@aov/ui/lib/warehouse-content"
import { WIKI_LOCALES, wikiSlugLookup, type WikiLocale, type WikiSlugEntry } from "@aov/ui/lib/wiki-routes"
import {
  apiReader,
  mapLimit,
  NothingPublished,
  NotPublic,
  readPages,
  readSkins,
  type Reader,
  type Slice,
} from "./public-api.mts"

export { NothingPublished }

const DETAIL_CONCURRENCY = 4
/**
 * Patch notes cost a request per domain (and per hundred rows) of every patch, and this job runs after every deploy and
 * every 15 minutes, once per language. So only the newest patches get their full notes, which is what readers and
 * search look for; older pages keep their title, summary and day. Each patch reads only the domains it changed, as GET
 * /patches/changed-variants marks them (five requests a run, shared by the languages), and a language reads only the
 * patches whose page it indexes: a page showing another language's text stays out of search (ADR-039). So a run adds
 * at most 30 × 5 requests a language beside the five marks (a patch usually changed two or three domains, and English
 * pages of Vietnamese notes read none), plus the test server's, never more than DETAIL_CONCURRENCY at a time.
 */
const NOTED_PATCHES = 30
/** The test server rarely holds more than one patch (ADR-052); each one read costs a request per domain. */
const NOTED_TEST_PATCHES = 3
/**
 * Directories written only by this script; removing them is how unpublished content disappears. The language prefixes
 * hold the pages; the rest hold the files that lead from the addresses before them (ADR-039).
 */
const OWNED_DIRECTORIES = [
  ...WIKI_LOCALES.map((row) => row.prefix),
  "hero",
  "skins",
  "warehouse",
  "terms",
  "updates",
  "modes",
  "map",
  "videos",
  "battle-pass",
  "settings",
  "official-links",
  "contact",
]

interface HeroListRow {
  id: string
  code: string
  name: string
  actualLocale?: string
  roles?: string[]
  positions?: string[]
  forms?: {
    id: string
    code: string
    formKey: string
    formerCodes?: string[]
    name: string
    roles?: HeroRole[]
    positions?: string[]
  }[]
}

interface HeroDetailResponse {
  media: PublishedHero["media"]
  content: {
    profile?: { title?: string | null; summary?: string | null } | null
    skills?: { skills?: PublishedHero["skills"][number][] } | null
    skins?: { skins?: { name?: string | null }[] } | null
  }
  forms?: (Omit<HeroDetailResponse, "forms"> & { id: string; formKey: string })[]
}

interface BuildReading {
  sources: {
    sourceLabel: string
    builds: {
      items: { slot: number; itemId: string }[]
      enchantments: { slot: number; enchantmentId: string }[]
      arcana: { arcanaId: string; quantity: number }[]
      spellId: string | null
    }[]
  }[]
}

const bySlot = <T extends { slot: number }>(rows: readonly T[]) => [...rows].sort((a, b) => a.slot - b.slot)

/** Builds already read by hero code: they vary by market only, so every language reads them once. */
type BuildCache = Map<string, Promise<PublishedBuild[]>>

/** The first build of each source; a hero or form without one has an empty list. */
function readBuilds(read: Reader, heroCode: string, cache: BuildCache): Promise<PublishedBuild[]> {
  let builds = cache.get(heroCode)
  if (!builds) cache.set(heroCode, (builds = readBuildsOnce(read, heroCode)))
  return builds
}

async function readBuildsOnce(read: Reader, heroCode: string): Promise<PublishedBuild[]> {
  try {
    const reading = await read<BuildReading>("/builds", { hero: heroCode, region: STATIC_REGION }, false)
    return reading.sources.flatMap((source) =>
      source.builds.slice(0, 1).map((build) => ({
        source: source.sourceLabel,
        items: bySlot(build.items).map((row) => row.itemId),
        enchantments: bySlot(build.enchantments).map((row) => row.enchantmentId),
        arcana: build.arcana.map((row) => ({ id: row.arcanaId, quantity: row.quantity })),
        spellId: build.spellId,
      })),
    )
  } catch (error) {
    if (error instanceof NotPublic) return []
    throw error
  }
}

/** What each hero is called in every language; an API from before the endpoint names none (ADR-082). */
async function readHeroNames(read: Reader) {
  try {
    const index = await read<HeroNameIndex>("/hero-names", { region: STATIC_REGION }, false)
    return new Map(index.heroes.map((entry) => [entry.heroId, entry.names]))
  } catch (error) {
    if (error instanceof NotPublic) return new Map<string, HeroNameIndex["heroes"][number]["names"]>()
    throw error
  }
}

async function readHeroes(read: Reader, locale: WikiLocale, builds: BuildCache) {
  const rows = await readPages<HeroListRow>(read, "/heroes", (body) => (body as { page: Slice<HeroListRow> }).page)
  const names = rows.length ? await readHeroNames(read) : undefined
  const heroes = await mapLimit(rows, DETAIL_CONCURRENCY, async (row): Promise<PublishedHero | null> => {
    try {
      const detail = await read<HeroDetailResponse>(`/heroes/${encodeURIComponent(row.id)}`)
      // A hero that holds forms is read form by form; the list names each published form in order (ADR-024).
      const forms = []
      for (const form of row.forms ?? []) {
        const formDetail = detail.forms?.find((candidate) => candidate.id === form.id)
        if (formDetail)
          forms.push({
            ...form,
            roles: form.roles ?? [],
            summary: formDetail.content.profile?.summary,
            media: formDetail.media,
            skills: formDetail.content.skills?.skills ?? [],
            skins: formDetail.content.skins?.skins ?? [],
            builds: await readBuilds(read, form.code, builds),
          })
      }
      const { actualLocale, ...listed } = row
      return {
        ...listed,
        otherNames: otherHeroNames(names?.get(row.id), row.name, locale),
        contentLocale: actualLocale,
        forms: undefined,
        title: detail.content.profile?.title,
        summary: detail.content.profile?.summary,
        media: detail.media,
        skills: detail.content.skills?.skills ?? [],
        skins: detail.content.skins?.skins ?? [],
        builds: forms.length ? [] : await readBuilds(read, row.code, builds),
        ...(forms.length ? { forms } : {}),
      }
    } catch (error) {
      // A hero withdrawn between the two requests simply has no page.
      if (error instanceof NotPublic) return null
      throw error
    }
  })
  return heroes.filter((hero) => hero !== null)
}

async function readTerms(read: Reader, locale: WikiLocale) {
  const { settings } = await read<{
    settings: {
      fallbackLocale?: string
      entities: {
        id: string
        kind: string
        translations?: { locale: string; name: string; description?: string | null }[]
        inGlossary?: boolean
      }[]
    }
  }>("/reference-catalog")
  return settings.entities.flatMap((entity) => {
    // A word kept only for post translation has no glossary page.
    const text =
      entity.kind === "term" && entity.inGlossary !== false
        ? warehouseText(entity.translations ?? [], locale)
        : undefined
    return text ? [{ id: entity.id, name: text.name, description: text.description, locale: text.locale }] : []
  })
}

/** The patch variants that changed something in each domain; null where the API cannot say, so every patch reads it. */
type ChangeMarks = ReadonlyMap<NoteDomain, ReadonlySet<string> | null>

/** Read once a run: the marks have no language. */
export interface NotesCache {
  marks?: Promise<ChangeMarks>
}

async function readChangeMarks(read: Reader): Promise<ChangeMarks> {
  const marks = await Promise.all(
    NOTE_DOMAINS.map(async ({ domain }) => {
      try {
        const answer = await read<{ variantIds?: string[] }>(
          "/patches/changed-variants",
          { region: STATIC_REGION, domain },
          false,
        )
        return [domain, Array.isArray(answer.variantIds) ? new Set(answer.variantIds) : null] as const
      } catch (error) {
        // An API from before the marks: read every domain of the patches below instead.
        if (error instanceof NotPublic) return [domain, null] as const
        throw error
      }
    }),
  )
  return new Map(marks)
}

/** What a patch changed in the given domains; a patch withdrawn meanwhile, or gone from the test server, has none. */
async function readPatchNotes(
  read: Reader,
  patch: PublishedPatch,
  domains: readonly NoteDomain[],
  testServer: boolean,
) {
  const notes: PatchNotes = {}
  if (!patch.variantId || (!testServer && !patch.id)) return notes
  for (const domain of domains) {
    try {
      const rows = testServer
        ? await readPages<NoteRow>(
            read,
            `/patches/test-server/${encodeURIComponent(patch.variantId)}/changes`,
            undefined,
            { params: { domain } },
          )
        : await readPages<NoteRow>(read, `/patches/${encodeURIComponent(patch.id!)}/changes`, undefined, {
            params: { domain, patchVariantId: patch.variantId },
          })
      if (rows.length) notes[domain] = rows
    } catch (error) {
      if (error instanceof NotPublic) return {}
      throw error
    }
  }
  return notes
}

/** The newest patches whose page this language indexes, each with what it changed (see NOTED_PATCHES). */
async function withNotes(read: Reader, patches: PublishedPatch[], locale: WikiLocale, marks: ChangeMarks) {
  const noted = patchesNewestFirst(patches)
    .filter((patch) => inOwnLanguage(patchMeta(patch, locale), undefined))
    .slice(0, NOTED_PATCHES)
  const notes = new Map(
    await mapLimit(noted, DETAIL_CONCURRENCY, async (patch) => {
      const domains = NOTE_DOMAINS.filter(({ domain }) => {
        const changed = marks.get(domain)
        return !changed || (!!patch.variantId && changed.has(patch.variantId))
      }).map(({ domain }) => domain)
      return [patch, await readPatchNotes(read, patch, domains, false)] as const
    }),
  )
  return patches.map((patch) => (notes.has(patch) ? { ...patch, notes: notes.get(patch) } : patch))
}

/** The patches on the test server, the first few with what they change; none when the API has no test server. */
async function readTestServer(read: Reader) {
  let patches: PublishedPatch[]
  try {
    patches = await readPages<PublishedPatch>(read, "/patches/test-server")
  } catch (error) {
    if (error instanceof NotPublic) return []
    throw error
  }
  const domains = NOTE_DOMAINS.map(({ domain }) => domain)
  const noted = await mapLimit(patches.slice(0, NOTED_TEST_PATCHES), DETAIL_CONCURRENCY, async (patch) => ({
    ...patch,
    notes: await readPatchNotes(read, patch, domains, true),
  }))
  return [...noted, ...patches.slice(NOTED_TEST_PATCHES)]
}

interface MapReading {
  /** The language the map's words came back in: the one asked for, or the one they fell back to. */
  contentLocale?: string
  modeName: string
  publishedAt?: string | null
  content: { name?: string | null; summary?: string | null; backgroundAssetId?: string | null }
  images: Record<string, { url: string; width?: number; height?: number }>
}

/** The battlefield map of each mode that has one; a map withdrawn between the two requests simply has no page. */
async function readMaps(read: Reader, modes: readonly PublishedMode[], locale: WikiLocale): Promise<PublishedMap[]> {
  const maps = await mapLimit(
    modes.filter((mode) => mode.hasMap),
    DETAIL_CONCURRENCY,
    async (mode): Promise<PublishedMap | null> => {
      try {
        const map = await read<MapReading>(`/game-modes/${encodeURIComponent(mode.code)}/map`, { locale }, false)
        const background = map.content.backgroundAssetId
        return {
          code: mode.code,
          contentLocale: map.contentLocale,
          modeName: map.modeName,
          name: map.content.name,
          summary: map.content.summary,
          art: (background && map.images[background]) || null,
          publishedAt: map.publishedAt,
        }
      } catch (error) {
        if (error instanceof NotPublic) return null
        throw error
      }
    },
  )
  return maps.filter((map) => map !== null)
}

/** The most the video library gives per page. */
const VIDEO_PAGE_SIZE = 48

/**
 * The official videos whose titles name the battle pass, from community-service. They only give the passes their
 * themes, so a service that does not answer leaves the passes with their numbers instead of failing the run.
 */
async function readPassVideos(communityBase: string | undefined, retryDelayMs: number): Promise<LibraryVideo[]> {
  if (!communityBase) return []
  const read = apiReader(communityBase, retryDelayMs, WIKI_LOCALES[0].locale, "community")
  const videos: LibraryVideo[] = []
  try {
    for (const words of BATTLE_PASS_WORDS)
      for (let page = 0; ; page++) {
        const query = { q: words, page: String(page), size: String(VIDEO_PAGE_SIZE) }
        const slice = await read<Slice<LibraryVideo>>("/videos", query, false)
        videos.push(...slice.items)
        if (!slice.items.length || (page + 1) * VIDEO_PAGE_SIZE >= slice.totalElements) break
      }
    return videos
  } catch (error) {
    console.warn(`Battle passes go out without their themes: ${error instanceof Error ? error.message : String(error)}`)
    return []
  }
}

export async function readPublishedCatalog(
  apiBase: string,
  retryDelayMs = 1000,
  locale: WikiLocale = WIKI_LOCALES[0].locale,
  builds: BuildCache = new Map(),
  notesCache: NotesCache = {},
  passVideos: readonly LibraryVideo[] = [],
): Promise<PublishedCatalog> {
  const read = apiReader(apiBase, retryDelayMs, locale)
  const [heroes, skins, terms, patches, items, enchantments, arcana, spells, archived, modes, marks] =
    await Promise.all([
      readHeroes(read, locale, builds),
      readSkins<PublishedCatalog["skins"][number] & PassMetaSkin>(read),
      readTerms(read, locale),
      readPages<PublishedPatch>(read, "/patches"),
      readPages<PublishedEntry>(read, "/items"),
      readPages<PublishedEntry>(read, "/enchantments"),
      readPages<PublishedEntry>(read, "/arcana"),
      readPages<PublishedEntry>(read, "/spells"),
      readPages<PublishedEntry>(read, "/spells/archived"),
      read<{ items: PublishedMode[] }>("/game-modes", { locale }, false).then((answer) => answer.items),
      (notesCache.marks ??= readChangeMarks(read)),
    ])
  // The notes come after the lists, so they add no more than DETAIL_CONCURRENCY requests at a time to the API's load.
  const noted = await withNotes(read, patches, locale, marks)
  const testServer = await readTestServer(read)
  const maps = await readMaps(read, modes, locale)
  // Retired talents stay readable in the wiki, so they keep their pages too.
  const currentSpells = new Set(spells.map((entry) => entry.id))
  return {
    heroes,
    skins,
    terms,
    patches: noted,
    testServer,
    modes,
    maps,
    battlePasses: readBattlePasses(passVideos, skins, PASS_SEASONS).passes.map((pass) => {
      const code = passLeadHero(pass)
      const lead = heroes.find((hero) => hero.code === code)
      return passMetaSource(pass, locale, lead && { name: lead.name, art: lead.media?.SPLASH ?? lead.media?.PORTRAIT })
    }),
    warehouse: {
      items,
      enchantments,
      arcana,
      spells: [...spells, ...archived.filter((entry) => !currentSpells.has(entry.id))],
    },
  }
}

function staticFile(distDir: string, page: StaticPage) {
  const relative = page.path === "/" ? "index.html" : path.join(decodeURI(page.path.slice(1)), "index.html")
  const file = path.resolve(distDir, relative)
  // Codes come from the API; a malformed one must not be able to write outside the site.
  if (!file.startsWith(path.resolve(distDir) + path.sep)) throw new Error(`Refusing to write ${page.path}.`)
  return file
}

export interface PrerenderOptions {
  distDir: string
  siteUrl: string
  apiBase: string
  /** Root of community-service, for the themes of the battle passes; without it they go by their numbers. */
  communityBase?: string
  retryDelayMs?: number
  /** How the build asks for resized pictures, so the pages preload those copies. */
  imageResize?: string
}

export async function prerender({
  distDir,
  siteUrl,
  apiBase,
  communityBase,
  retryDelayMs,
  imageResize,
}: PrerenderOptions) {
  const template = await readFile(path.join(distDir, "200.html"), "utf8").catch(() => {
    throw new Error(`${distDir} has no 200.html. Run the Wiki build first.`)
  })

  // Everything is prepared before anything is touched, so a failing API leaves the previous pages online.
  const catalogs: LocaleCatalog[] = []
  const builds: BuildCache = new Map()
  const passVideos = await readPassVideos(communityBase, retryDelayMs ?? 1000)
  const notes: NotesCache = {}
  // One language after the other, so the API never answers more than one language's reads at a time.
  for (const { locale } of WIKI_LOCALES) {
    await loadPhrases(locale)
    catalogs.push({
      locale,
      catalog: await readPublishedCatalog(apiBase, retryDelayMs, locale, builds, notes, passVideos),
    })
  }
  const catalog = catalogs[0].catalog
  if (!catalog.heroes.length) throw new NothingPublished("The public API returned no published heroes.")
  const slugs = await apiReader(apiBase, retryDelayMs ?? 1000, catalogs[0].locale)<{ entries: WikiSlugEntry[] }>(
    "/slugs",
    {},
    false,
  )
  const pages = buildStaticPages(catalogs, {
    imageResize: imageResizeMode(imageResize),
    lookup: wikiSlugLookup(slugs.entries),
  })
  const files = pages.map((page) => ({
    file: staticFile(distDir, page),
    html: renderStaticPage(template, page, siteUrl),
  }))
  const sitemap = renderSitemap(pages, siteUrl)
  const robots = renderRobots(siteUrl)

  await Promise.all(
    OWNED_DIRECTORIES.map((directory) => rm(path.join(distDir, directory), { recursive: true, force: true })),
  )
  await mapLimit(files, 32, async ({ file, html }) => {
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, html)
  })
  await writeFile(path.join(distDir, "sitemap.xml"), sitemap)
  await writeFile(path.join(distDir, "robots.txt"), robots)

  return { pages, catalog }
}

async function main() {
  const { loadEnv } = await import("vite")
  const appRoot = fileURLToPath(new URL("..", import.meta.url))
  const env = loadEnv("production", appRoot, "")
  const siteUrl = parseSiteUrl(env.VITE_WIKI_URL)
  if (!siteUrl)
    throw new Error("VITE_WIKI_URL must be the public origin of the Wiki, for example https://wiki.example.com.")

  const apiBase = env.WIKI_API_TARGET || "http://localhost:8080"
  const { pages, catalog } = await prerender({
    distDir: path.join(appRoot, "dist"),
    siteUrl,
    apiBase,
    communityBase: env.COMMUNITY_API_TARGET,
    imageResize: env.VITE_IMAGE_RESIZE,
  })

  for (const repeated of repeatedMeta(pages)) console.warn(`Repeated ${repeated}`)
  console.log(
    `Prerendered ${pages.length} pages for ${siteUrl} from ${apiBase}: ${catalog.heroes.length} heroes, ` +
      `${pages.filter((page) => page.listed).length} sitemap URLs.`,
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
