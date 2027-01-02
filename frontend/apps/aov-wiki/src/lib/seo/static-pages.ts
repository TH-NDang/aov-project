import { formLabelRole, formerFormKeys, heroFormPath } from "../hero-forms.ts"
import type { HeroRole } from "../hero-classifications.ts"
import type { OtherHeroNames } from "../hero-names.ts"
import { warehousePath, WAREHOUSE_TABS } from "../wiki-catalog.ts"
import { buildPath } from "../build-address.ts"
import { absoluteUrl, renderHeadTags } from "./head-tags.ts"
import { localizedPageMeta } from "./localized-meta.ts"
import {
  battlePassMeta,
  buildMeta,
  contactMeta,
  heroMeta,
  heroPositionLabels,
  heroRoleLabels,
  homeMeta,
  isDefaultImage,
  mapMeta,
  modeMeta,
  patchDayText,
  patchMeta,
  patchRelease,
  plainText,
  sectionMeta,
  SECTIONS,
  settingsSetMeta,
  settingsTopicMeta,
  SITE_NAME,
  termMeta,
  testServerMeta,
  TEST_SERVER_PAGE,
  warehouseEntryMeta,
  type BattlePassMetaSource,
  type HeroMetaSource,
  type MapMetaSource,
  type MediaVersionLike,
  type ModeMetaSource,
  type PageImage,
  type PageMeta,
  type PatchLike,
  type SectionKey,
  type WarehouseEntryLike,
  type WarehouseTab,
} from "./page-meta.ts"
import { warehouseText } from "@aov/ui/lib/warehouse-content"
import { changeKindRank } from "@aov/ui/lib/change-kinds"
import { localeText, marketName } from "@aov/ui/lib/locale-text"
import {
  addressLocale,
  DEFAULT_WIKI_LOCALE,
  hreflangOf,
  localizeWikiPath,
  wikiPathSubject,
  withWikiPathSubject,
  type WikiLocale,
  type WikiSlugLookup,
} from "@aov/ui/lib/wiki-routes"
import { resizedImageUrl, sizedImageSources, type ImageResize } from "@aov/ui/lib/sized-image"
import type { NoteSkill } from "../patch-note-lines.ts"
import { patchesNewestFirst, renderPatchNotes, type PatchNotes } from "./patch-notes.ts"
import { statLimitsBody } from "./stat-limits-body.ts"
import { described, escapeHtml, link, list, paragraph, time, unescapeHtml } from "./static-html.ts"
import { HOME_BANNERS, HOME_BANNER_WIDTH } from "../home-banners.ts"
import { changeSetKind } from "../wiki-change-format.ts"
import { SETTINGS_TOPICS, settingsPath, topicEntries } from "../game-settings/settings-topics.ts"
import { LINK_MARKETS, LINK_NEEDS, NEED_NAMES, OFFICIAL_LINKS, type LinkMarket } from "../official-links.ts"

/**
 * Static pages describe the default market, once per language of the Wiki, each at its own address (ADR-039). The
 * market stays a view of the same address (ADR-022).
 */
export const STATIC_REGION = "VN"

/** One build as a static page lists it: the warehouse entries by id, in slot order. */
export interface PublishedBuild {
  source: string
  items: readonly string[]
  enchantments: readonly string[]
  arcana: readonly { id: string; quantity: number }[]
  spellId?: string | null
}

export interface PublishedHero extends HeroMetaSource {
  id: string
  positions?: readonly string[]
  /** Each skill's key, kind and order also place a patch note's change in the kit. */
  skills: readonly (NoteSkill & { description?: string | null })[]
  skins: readonly { name?: string | null }[]
  /** The first build of each source; older callers may leave them out. */
  builds?: readonly PublishedBuild[]
  /** The published forms of a hero that holds forms, default form first (ADR-024). */
  forms?: readonly PublishedHeroForm[]
}

export interface PublishedHeroForm {
  id: string
  code: string
  formKey: string
  /** Codes the form had before; their addresses lead to the form's page. */
  formerCodes?: readonly string[]
  name: string
  roles: readonly HeroRole[]
  positions?: readonly string[]
  summary?: string | null
  media?: HeroMetaSource["media"]
  skills: PublishedHero["skills"]
  skins: PublishedHero["skins"]
  builds?: PublishedHero["builds"]
}

export interface PublishedEntry extends WarehouseEntryLike {
  id: string
  revision?: { state?: string | null; publishedAt?: string | null } | null
}

export interface PublishedPatch extends PatchLike {
  id?: string
  /** The order patches were created in; it settles two patches of one day. */
  sequence?: number | null
  variantId?: string
  effectiveAt?: string | null
  /** The day the game's test server opened the patch (ADR-052). */
  testOpenedOn?: string | null
  /** What the patch changed, read for the newest patches only; without it the page shows the patch's own text. */
  notes?: PatchNotes
}

/** What the public API shows in one language. */
export interface PublishedCatalog {
  heroes: readonly PublishedHero[]
  skins: readonly { heroCode: string; heroName: string; name: string }[]
  warehouse: Record<WarehouseTab, readonly PublishedEntry[]>
  terms: readonly { id: string; name: string; description?: string | null; locale?: string }[]
  patches: readonly PublishedPatch[]
  /** The patches on the game's test server, newest first (ADR-052); older callers may leave them out. */
  testServer?: readonly PublishedPatch[]
  /** Published game modes; older callers may leave them out. */
  modes?: readonly PublishedMode[]
  /** The battlefield maps of the modes that have one, in the order of the modes; older callers may leave them out. */
  maps?: readonly PublishedMap[]
  /** The battle passes, newest first; older callers may leave them out. */
  battlePasses?: readonly BattlePassMetaSource[]
}

export interface PublishedMode extends ModeMetaSource {
  group: string
  publishedAt?: string | null
  /** Whether the mode has a published battlefield map (GET /game-modes/{code}/map). */
  hasMap?: boolean
}

export interface PublishedMap extends MapMetaSource {
  publishedAt?: string | null
}

export interface LocaleCatalog {
  locale: WikiLocale
  catalog: PublishedCatalog
}

export interface StaticPage {
  /** Where the page is served: the canonical address of a page, or an older address that leads to one. */
  path: string
  /** The page's description, its addresses in its language. */
  meta: PageMeta
  /** The path the app's routes match, the same for every language of a page. */
  internalPath: string
  body: string
  /** Only indexed canonical pages belong in the sitemap. */
  listed: boolean
  lastmod?: string | null
  /** Markup for the head beside the page's tags, such as the preload of the picture the app draws first. */
  head?: string
  /**
   * An address that only sends readers on: an older address of the page or an earlier slug. It lists the page's address
   * per language and the language to use when the reader has chosen none.
   */
  redirect?: { targets: Partial<Record<WikiLocale, string>>; locale: WikiLocale }
}

/** What the static pages need to know about the build they are written into. */
export interface StaticPageOptions {
  /** How the build asks for resized pictures (`VITE_IMAGE_RESIZE`); without it, every picture at full size. */
  imageResize?: ImageResize
  /** The public slug index, for the addresses of every page (ADR-039); without it, codes stand in for slugs. */
  lookup?: WikiSlugLookup
}

/** How a build names the entries it holds: each links to that entry's own page. */
type EntryNames = ReadonlyMap<string, { tab: WarehouseTab; code: string; name: string }>

/** A page of one language before its addresses are localized: every path in it is internal. */
type DraftPage = Omit<StaticPage, "internalPath" | "redirect"> & {
  aliases?: readonly string[]
  /** Internal paths the page had in every language before, such as a form's earlier key (ADR-024, V111). */
  formerPaths?: readonly string[]
}

/** What else a hero is called, each name in a market's own language marked as such. */
function otherNamesLine(names: OtherHeroNames | undefined, locale: string) {
  if (!names) return ""
  const known = names.known.length
    ? [`${localeText(locale)("Tên gọi khác", "Also called")}: ${escapeHtml(names.known.join(", "))}`]
    : []
  const elsewhere = names.elsewhere.map(
    (other) =>
      `${escapeHtml(marketName(other.market, locale))}: <span lang="${escapeHtml(other.locale)}">${escapeHtml(other.name)}</span>`,
  )
  return `<p>${[...known, ...elsewhere].join(". ")}.</p>`
}

/**
 * The page's picture for readers without JavaScript. It is lazy: with JavaScript the static page stays hidden until the
 * app replaces it, and a hidden lazy picture is never fetched, so the full-size file does not compete with the copy the
 * app draws.
 */
function picture(image: PageImage | undefined) {
  if (!image) return ""
  const size = image.width && image.height ? ` width="${image.width}" height="${image.height}"` : ""
  return `<img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.alt ?? "")}"${size} loading="lazy" decoding="async" />`
}

/** Starts the picture the app draws first while its code still loads; the address must be the one the app asks for. */
function preloadImage(url: string, srcSet?: string) {
  const set = srcSet ? ` imagesrcset="${escapeHtml(srcSet)}"` : ""
  return `<link rel="preload" as="image" href="${escapeHtml(url)}"${set} fetchpriority="high" />`
}

/** The width the hero page's artwork frame asks for (hero-detail.tsx). */
const HERO_ARTWORK_WIDTH = 768

/** The large artwork of a hero page, at the size and in the order the page draws it (hero-detail.tsx). */
function heroArtworkPreload(hero: PublishedHero, options: StaticPageOptions) {
  const url = hero.media?.SPLASH?.currentVersion?.url ?? hero.media?.PORTRAIT?.currentVersion?.url
  if (!url) return undefined
  const sources = sizedImageSources(url, HERO_ARTWORK_WIDTH, options.imageResize ?? "off")
  return preloadImage(sources.src, sources.srcSet)
}

/**
 * The home page shows one banner a day, chosen by the reader's own date, so a script picks it before the app starts.
 * The script is public/banner-preload.js, a file the content security policy allows; it repeats `bannerOfDay` in
 * home-banners.ts, and a test keeps the two choosing the same banner.
 */
export function homeBannerPreload(options: StaticPageOptions) {
  const urls = HOME_BANNERS.map((banner) =>
    resizedImageUrl(banner.image, HOME_BANNER_WIDTH, options.imageResize ?? "off"),
  )
  return `<script src="/banner-preload.js" data-banners="${escapeHtml(JSON.stringify(urls))}" async></script>`
}

/** The newest of the dates that have already passed: a list changes when the last of its entries went live. */
function latest(values: readonly (string | null | undefined)[], now = new Date().toISOString()) {
  const passed = values.filter((value): value is string => !!value && value <= now)
  return passed.length ? passed.reduce((newest, value) => (value > newest ? value : newest)) : null
}

/**
 * The splash art a patch page's head is drawn over (patch-detail-page.tsx): that of the first hero with the strongest
 * kind of change. A hero that holds forms has no picture of its own there; each form has its own (ADR-024).
 */
function patchArt(patch: PublishedPatch, heroes: readonly PublishedHero[]): MediaVersionLike | null {
  const splashes = new Map<string, MediaVersionLike>()
  for (const hero of heroes) {
    const own = hero.forms?.length ? null : hero.media?.SPLASH?.currentVersion
    if (own) splashes.set(hero.id, own)
    for (const form of hero.forms ?? []) {
      const splash = form.media?.SPLASH?.currentVersion
      if (splash) splashes.set(form.id, splash)
    }
  }
  const rank = (row: { overallKind?: string | null }) => changeKindRank(changeSetKind(row) ?? "UPDATED")
  const rows = [...(patch.notes?.HERO ?? [])].sort((a, b) => rank(a) - rank(b))
  for (const row of rows) {
    const splash = row.heroId ? splashes.get(row.heroId) : undefined
    if (splash) return splash
  }
  return null
}

/** Writes the pages of one language. Every path in them is internal; `buildStaticPages` gives them their addresses. */
function localePages(catalog: PublishedCatalog, locale: WikiLocale, options: StaticPageOptions): DraftPage[] {
  const t = localeText(locale)
  const sectionName = (key: SectionKey) => t(...SECTIONS[key].name)
  const every = (key: SectionKey) =>
    t(`Tất cả ${sectionName(key).toLowerCase()}`, `All ${sectionName(key).toLowerCase()}`)
  const contents = `<nav aria-label="${escapeHtml(t("Mục lục", "Contents"))}">${list(
    (Object.keys(SECTIONS) as SectionKey[]).map((key) => link(SECTIONS[key].path, sectionName(key))),
  )}</nav>`

  /**
   * `internalPath` names the page the app shows here, so its address resolves before the slug index arrives; `heroId`
   * names the hero a page is about, so the app can ask for its details before the hero list arrives.
   */
  function page(heading: string, content: string, internalPath: string, heroId?: string) {
    const hero = heroId ? ` data-hero-id="${escapeHtml(heroId)}"` : ""
    return `<div data-prerendered data-internal-path="${escapeHtml(internalPath)}"${hero}><header>${link("/", SITE_NAME)}${contents}</header><main><h1>${escapeHtml(heading)}</h1>${content}</main></div>`
  }

  /** The builds as lists of linked names; an entry the catalog does not know is left out. */
  function buildSection(builds: readonly PublishedBuild[], names: EntryNames) {
    const named = (ids: readonly string[]) =>
      ids.flatMap((id) => {
        const entry = names.get(id)
        return entry ? [link(warehousePath(entry.tab, entry.code), entry.name)] : []
      })
    const rows = builds.flatMap((build) => {
      const parts = [
        [sectionName("items"), named(build.items)],
        [sectionName("enchantments"), named(build.enchantments)],
        [
          sectionName("arcana"),
          build.arcana.flatMap((row) => {
            const [name] = named([row.id])
            return name ? [`${name} ×${row.quantity}`] : []
          }),
        ],
        [sectionName("spells"), named(build.spellId ? [build.spellId] : [])],
      ] as const
      const lines = parts.flatMap(([label, values]) => (values.length ? [`${label}: ${values.join(", ")}`] : []))
      return lines.length ? [`<h3>${escapeHtml(build.source)}</h3>${list(lines)}`] : []
    })
    return rows.length ? `<h2>${escapeHtml(t("Lên đồ", "Build"))}</h2>${rows.join("")}` : ""
  }

  /**
   * A hero that holds forms has one page per form (ADR-024): the default form at the hero's own address, every other
   * at /hero/<hero>/<form key>. The forms' former addresses and ids lead to the same page.
   */
  function heroFormPages(hero: PublishedHero, forms: readonly PublishedHeroForm[], names: EntryNames): DraftPage[] {
    return forms.map((form, index) => {
      const role = formLabelRole(form, forms)
      const label = (role && heroRoleLabels([role], locale)[0]) || form.name
      const formPage = heroPage(
        {
          ...hero,
          roles: form.roles,
          positions: form.positions,
          summary: form.summary || hero.summary,
          media: { ...hero.media, ...form.media },
          skills: form.skills,
          skins: [...hero.skins, ...form.skins],
          builds: form.builds,
          form: { key: form.formKey, label, isDefault: index === 0 },
          forms: undefined,
        },
        names,
      )[0]
      const switcher = list(forms.map((other) => link(heroFormPath(hero.code, other.formKey, forms), other.name)))
      const aliases = [
        form.code,
        form.id,
        ...(form.formerCodes ?? []),
        ...formerFormKeys(hero.code, form).map((key) => `${hero.code}/${key}`),
        ...(index === 0 ? [hero.id, `${hero.code}/${form.formKey}`] : []),
      ]
      return {
        ...formPage,
        body: formPage.body.replace("</main>", `<h2>${escapeHtml(t("Dạng", "Forms"))}</h2>${switcher}</main>`),
        aliases: aliases.map((alias) => `/hero/${alias}`),
        formerPaths: formerFormKeys(hero.code, form).map((key) => `/hero/${hero.code}/${key}`),
      }
    })
  }

  function heroPage(hero: PublishedHero, names: EntryNames): DraftPage[] {
    if (hero.forms?.length) return heroFormPages(hero, hero.forms, names)
    const meta = heroMeta({ ...hero, hasBuild: !!hero.builds?.length }, locale)
    const roles = heroRoleLabels(hero.roles, locale)
    const positions = heroPositionLabels(hero.positions, locale)
    const skills = hero.skills.flatMap((skill) =>
      skill.name ? [`<strong>${escapeHtml(skill.name)}</strong>: ${escapeHtml(plainText(skill.description))}`] : [],
    )
    const skins = hero.skins.flatMap((skin) => (skin.name ? [escapeHtml(skin.name)] : []))
    const body = page(
      hero.name,
      [
        picture(meta.image),
        paragraph(hero.title),
        otherNamesLine(hero.otherNames, locale),
        paragraph(plainText(hero.summary)),
        roles.length ? paragraph(`${t("Vai trò", "Roles")}: ${roles.join(", ")}`) : "",
        positions.length ? paragraph(`${t("Vị trí", "Positions")}: ${positions.join(", ")}`) : "",
        skills.length ? `<h2>${escapeHtml(t("Kỹ năng", "Abilities"))}</h2>${list(skills)}` : "",
        buildSection(hero.builds ?? [], names),
        skins.length ? `<h2>${escapeHtml(sectionName("skins"))}</h2>${list(skins)}` : "",
        `<p>${link("/hero", t("Tất cả tướng", "All heroes"))}</p>`,
      ].join(""),
      meta.path,
      hero.id,
    )
    // Rich text in the wiki linked heroes by id, so that address leads to the same page.
    const aliases = [`/hero/${encodeURIComponent(hero.id)}`]
    return [{ path: meta.path, meta, body, listed: true, head: heroArtworkPreload(hero, options), aliases }]
  }

  function warehouseEntryPage(tab: WarehouseTab, entry: PublishedEntry): DraftPage {
    const meta = warehouseEntryMeta(tab, entry, locale)
    const text = warehouseText(entry.content.translations, locale)
    const body = page(
      text?.name ?? entry.code,
      [
        picture(meta.image?.url.startsWith("/images/") ? undefined : meta.image),
        paragraph(plainText(text?.summary)),
        paragraph(plainText(text?.description)),
        `<p>${link(warehousePath(tab), every(tab))}</p>`,
      ].join(""),
      meta.path,
    )
    return {
      path: meta.path,
      meta,
      body,
      listed: true,
      lastmod: entry.revision?.publishedAt,
      aliases: [warehousePath(tab, entry.id)],
    }
  }

  /**
   * The Build page made for one hero (build-page.tsx). It stays out of search, as buildMeta says, but a link to it still
   * previews as that hero's build. A hero that holds forms builds one form at a time; its own address opens the first.
   */
  function heroBuildPages(hero: PublishedHero, names: EntryNames): DraftPage[] {
    const builders = hero.forms?.length
      ? hero.forms.map((form, index) => ({
          code: form.code,
          name: form.name,
          builds: form.builds ?? [],
          aliases: index === 0 ? [buildPath(hero.code)] : undefined,
        }))
      : [{ code: hero.code, name: hero.name, builds: hero.builds ?? [], aliases: undefined }]
    return builders.map(({ code, name, builds, aliases }) => {
      const meta = buildMeta({ code, name }, locale)
      return {
        path: meta.path,
        meta,
        body: page(
          meta.heading,
          paragraph(meta.description) +
            buildSection(builds, names) +
            `<p>${link(`/hero/${encodeURIComponent(hero.code)}`, hero.name)}</p>`,
          meta.path,
        ),
        listed: false,
        aliases,
      }
    })
  }

  /** A section's own page: its description and a line per entry. */
  function sectionPage(key: SectionKey, content: string, lastmod?: string | null): DraftPage {
    const meta = sectionMeta(key, locale)
    return {
      path: meta.path,
      meta,
      body: page(meta.heading, paragraph(meta.description) + content, meta.path),
      listed: true,
      lastmod,
    }
  }

  /** The official pages of one market, need by need. */
  function marketLinks(market: LinkMarket) {
    const rows = LINK_NEEDS.flatMap((need) =>
      (OFFICIAL_LINKS[market][need] ?? []).map(
        (official) => `${escapeHtml(t(...NEED_NAMES[need]))}: ${link(official.url, t(...official.name))}`,
      ),
    )
    return `<h2>${escapeHtml(marketName(market, locale))}</h2>${list(rows)}`
  }

  function skinsPage(): DraftPage {
    const byHero = new Map<string, { name: string; skins: string[] }>()
    for (const skin of catalog.skins) {
      const hero = byHero.get(skin.heroCode) ?? { name: skin.heroName, skins: [] }
      hero.skins.push(skin.name)
      byHero.set(skin.heroCode, hero)
    }
    const groups = [...byHero].map(
      ([code, hero]) =>
        `<h2>${link(`/hero/${encodeURIComponent(code)}`, hero.name)}</h2>${list(hero.skins.map(escapeHtml))}`,
    )
    return sectionPage("skins", groups.join(""))
  }

  const pages: DraftPage[] = []
  const home = homeMeta(locale)
  pages.push({
    head: homeBannerPreload(options),
    path: home.path,
    meta: home,
    body: page(
      SITE_NAME,
      paragraph(home.description) +
        list(
          (Object.keys(SECTIONS) as SectionKey[]).map((key) =>
            described(link(SECTIONS[key].path, sectionName(key)), t(...SECTIONS[key].description)),
          ),
        ),
      home.path,
    ),
    listed: true,
  })

  const contact = contactMeta(locale)
  pages.push({
    path: contact.path,
    meta: contact,
    body: page(contact.heading, paragraph(contact.description), contact.path),
    listed: true,
  })

  pages.push(sectionPage("officialLinks", LINK_MARKETS.map(marketLinks).join("")))

  pages.push(
    sectionPage(
      "heroes",
      list(
        catalog.heroes.map((hero) =>
          described(
            link(`/hero/${encodeURIComponent(hero.code)}`, hero.name),
            heroRoleLabels(hero.roles, locale).join(", "),
          ),
        ),
      ),
    ),
  )
  const names: EntryNames = new Map(
    WAREHOUSE_TABS.flatMap((tab) =>
      catalog.warehouse[tab]
        .filter((entry) => entry.revision?.state === "PUBLISHED")
        .map((entry) => [
          entry.id,
          { tab, code: entry.code, name: warehouseText(entry.content.translations, locale)?.name ?? entry.code },
        ]),
    ),
  )
  pages.push(...catalog.heroes.flatMap((hero) => heroPage(hero, names)))
  pages.push(skinsPage())

  for (const tab of WAREHOUSE_TABS) {
    const entries = catalog.warehouse[tab].filter((entry) => entry.revision?.state === "PUBLISHED")
    const rows = entries.map((entry) => {
      const text = warehouseText(entry.content.translations, locale)
      return described(link(warehousePath(tab, entry.code), text?.name ?? entry.code), plainText(text?.summary))
    })
    // A bare /warehouse opened the first tab.
    const aliases = tab === WAREHOUSE_TABS[0] ? ["/warehouse"] : undefined
    pages.push({
      ...sectionPage(tab, list(rows), latest(entries.map((entry) => entry.revision?.publishedAt))),
      aliases,
    })
    pages.push(...entries.map((entry) => warehouseEntryPage(tab, entry)))
  }
  // The Build page is a tool; its page names the heroes it has recommended builds for.
  pages.push(
    sectionPage(
      "builds",
      list(catalog.heroes.filter((hero) => hero.builds?.length).map((hero) => link(buildPath(hero.code), hero.name))),
    ),
  )
  pages.push(...catalog.heroes.flatMap((hero) => heroBuildPages(hero, names)))

  pages.push(
    sectionPage(
      "terms",
      list(
        catalog.terms.map((term) =>
          described(link(`/terms/${encodeURIComponent(term.id)}`, term.name), plainText(term.description)),
        ),
      ),
    ),
  )
  for (const term of catalog.terms) {
    const meta = termMeta(term, locale)
    pages.push({
      path: meta.path,
      meta,
      body: page(
        term.name,
        paragraph(plainText(term.description)) + `<p>${link("/terms", every("terms"))}</p>`,
        meta.path,
      ),
      listed: true,
    })
  }

  // The game's Settings menu is the Wiki's own text, so its pages need no published data.
  pages.push(
    sectionPage(
      "settings",
      list(
        SETTINGS_TOPICS.map((topic) => described(link(settingsPath(topic.key), t(...topic.name)), t(...topic.blurb))),
      ),
    ),
  )
  const setMeta = settingsSetMeta(locale)
  pages.push({
    path: setMeta.path,
    meta: setMeta,
    body: page(
      setMeta.heading,
      paragraph(setMeta.description) + `<p>${link("/settings", every("settings"))}</p>`,
      setMeta.path,
    ),
    listed: true,
  })
  for (const topic of SETTINGS_TOPICS) {
    const meta = settingsTopicMeta(topic, locale)
    const rows = topicEntries(topic).map((entry) => {
      const about = entry.kind === "panel" ? entry.lines[0] : (entry.explain ?? entry.hint?.lines[0])
      return described(
        `<a href="${escapeHtml(`${meta.path}#${entry.key}`)}">${escapeHtml(t(...entry.name))}</a>`,
        about && t(...about),
      )
    })
    pages.push({
      path: meta.path,
      meta,
      body: page(
        meta.heading,
        paragraph(meta.description) + list(rows) + `<p>${link("/settings", every("settings"))}</p>`,
        meta.path,
      ),
      listed: true,
    })
  }

  const passes = (catalog.battlePasses ?? []).map((pass) => ({ pass, meta: battlePassMeta(pass, locale) }))
  pages.push(
    sectionPage(
      "battlePass",
      list(passes.map(({ meta }) => link(meta.path, meta.heading))),
      latest(passes.map(({ pass }) => pass.opened)),
    ),
  )
  for (const { pass, meta } of passes)
    pages.push({
      path: meta.path,
      meta,
      body: page(
        meta.heading,
        picture(pass.art ? meta.image : undefined) +
          paragraph(meta.description) +
          list(pass.skins.map((skin) => escapeHtml(`${skin.name} (${skin.heroName})`))) +
          `<p>${link("/battle-pass", every("battlePass"))}</p>`,
        meta.path,
      ),
      listed: true,
      lastmod: latest([pass.opened]),
    })

  const modes = catalog.modes ?? []
  pages.push(
    sectionPage(
      "modes",
      list(
        modes.map((mode) =>
          described(link(`/modes/${encodeURIComponent(mode.code)}`, mode.name), plainText(mode.summary)),
        ),
      ),
      latest(modes.map((mode) => mode.publishedAt)),
    ),
  )
  for (const mode of modes) {
    const meta = modeMeta(mode, locale)
    pages.push({
      path: meta.path,
      meta,
      body: page(mode.name, paragraph(plainText(mode.summary)) + `<p>${link("/modes", every("modes"))}</p>`, meta.path),
      listed: true,
      lastmod: mode.publishedAt,
    })
  }
  // Each mode's battlefield map, previewed by the drawing it is laid over; a bare /map opened the first one.
  for (const [index, map] of (catalog.maps ?? []).entries()) {
    const meta = mapMeta(map, locale)
    pages.push({
      path: meta.path,
      meta,
      body: page(
        meta.heading,
        picture(isDefaultImage(meta.image?.url) ? undefined : meta.image) +
          paragraph(meta.description) +
          `<p>${link(`/modes/${encodeURIComponent(map.code)}`, map.modeName)}</p>`,
        meta.path,
      ),
      listed: true,
      lastmod: map.publishedAt,
      aliases: index === 0 ? ["/map"] : undefined,
    })
  }

  // The videos are read from the official channels while the page runs: the page says what they are, so a link to it
  // names it.
  pages.push(sectionPage("videos", ""))
  // So with the matchups, whose figures come with the page's own code.
  pages.push(sectionPage("matchups", ""))
  // The limits of the stats are words, which the page says in full.
  const pieces = new Map([
    ...catalog.heroes.map((hero) => [`hero:${hero.code}`, { name: hero.name }] as const),
    ...catalog.warehouse.items.map(
      (item) =>
        [`item:${item.code}`, { name: warehouseText(item.content.translations, locale)?.name ?? item.code }] as const,
    ),
  ])
  pages.push(sectionPage("statLimits", statLimitsBody(locale, pieces)))

  // Patch notes, newest first, each dated by the day it reached Vietnamese players.
  const patches = patchesNewestFirst(catalog.patches)
  const patchPath = (patch: PublishedPatch) => `/updates/${encodeURIComponent(patch.code)}`
  const dayOf = (patch: PublishedPatch) => patchRelease(patch)?.day ?? null
  const dated = (day: string | null | undefined) => (day ? time(day, patchDayText(day, locale)) : "")
  const noteLinks = { heroes: catalog.heroes, entries: names }
  const testServerPath = `/updates/${TEST_SERVER_PAGE}`
  pages.push(
    sectionPage(
      "updates",
      `<p>${link(testServerPath, t("Máy chủ thử nghiệm", "Test server"))}</p>` +
        list(
          patches.map((patch) => {
            const day = dayOf(patch)
            const name = link(patchPath(patch), plainText(patch.title) || patch.code)
            return day ? `${name} — ${dated(day)}` : name
          }),
        ),
      latest(patches.map(dayOf)),
    ),
  )
  for (const patch of patches) {
    const meta = patchMeta(patch, locale, patchArt(patch, catalog.heroes))
    const day = dayOf(patch)
    pages.push({
      path: meta.path,
      meta,
      body: page(
        meta.heading,
        (day ? `<p>${escapeHtml(t("Ngày cập nhật", "Released"))}: ${dated(day)}</p>` : "") +
          paragraph(plainText(patch.summary)) +
          paragraph(plainText(patch.description)) +
          renderPatchNotes(patch.notes, noteLinks, locale) +
          `<p>${link("/updates", every("updates"))}</p>`,
        meta.path,
      ),
      listed: true,
      lastmod: latest([day ?? patch.effectiveAt]),
    })
  }

  // The test server's patches (ADR-052): what each one is trying before it comes out, or where to read the last one.
  const testServer = catalog.testServer ?? []
  const testMeta = testServerMeta(locale, testServer[0]?.code)
  const testPatches = testServer.map((patch) => {
    const expected = dayOf(patch)
    const facts = [
      patch.testOpenedOn && `${escapeHtml(t("Mở từ", "Open since"))}: ${dated(patch.testOpenedOn)}`,
      expected && `${escapeHtml(t("Dự kiến ra mắt", "Expected"))}: ${dated(expected)}`,
    ].filter(Boolean)
    return (
      `<h2>${escapeHtml(plainText(patch.title) || patch.code)}</h2>` +
      (facts.length ? `<p>${facts.join(" · ")}</p>` : "") +
      paragraph(t("Có thể thay đổi trước khi ra mắt.", "May change before release.")) +
      paragraph(plainText(patch.summary)) +
      paragraph(plainText(patch.description)) +
      renderPatchNotes(patch.notes, noteLinks, locale, 3)
    )
  })
  const newest = patches[0]
  const nothingOnTest =
    paragraph(t("Hiện chưa có bản thử nghiệm.", "Nothing on the test server right now.")) +
    (newest
      ? `<p>${escapeHtml(t("Bản cập nhật mới nhất", "Latest patch notes"))}: ${link(patchPath(newest), plainText(newest.title) || newest.code)}${dayOf(newest) ? ` — ${dated(dayOf(newest))}` : ""}</p>`
      : "")
  pages.push({
    path: testMeta.path,
    meta: testMeta,
    body: page(
      testMeta.heading,
      paragraph(testMeta.description) +
        (testPatches.length ? testPatches.join("") : nothingOnTest) +
        `<p>${link("/updates", every("updates"))}</p>`,
      testMeta.path,
    ),
    listed: true,
    // The page changes when a patch opens on the test server; while none is there, when the last one came out.
    lastmod: testServer.length
      ? latest(testServer.map((patch) => patch.testOpenedOn))
      : latest([newest && dayOf(newest)]),
  })
  return pages
}

/** The links of a body in its language. The internal path a static page names for the app is not a link. */
function localizeBody(body: string, locale: WikiLocale, lookup: WikiSlugLookup | undefined) {
  return body.replace(
    / href="(\/[^"]*)"/g,
    (_, href: string) => ` href="${escapeHtml(localizeWikiPath(unescapeHtml(href), locale, lookup))}"`,
  )
}

/**
 * Every page crawlers can reach, from published data only: anything the public API does not return has no page. Each
 * language's pages live at their own addresses and list each other (hreflang) when both are indexed. Older addresses,
 * those without a language and earlier slugs, lead to the page (ADR-039).
 */
export function buildStaticPages(catalogs: readonly LocaleCatalog[], options: StaticPageOptions = {}): StaticPage[] {
  const { lookup } = options
  const pages: StaticPage[] = []
  const drafts = new Map<WikiLocale, DraftPage[]>()
  for (const { locale, catalog } of catalogs) {
    const own = localePages(catalog, locale, options)
    drafts.set(locale, own)
    for (const draft of own) {
      const meta = localizedPageMeta(draft.meta, lookup)
      pages.push({
        path: meta.path,
        meta,
        internalPath: draft.meta.path,
        body: localizeBody(draft.body, locale, lookup),
        listed: draft.listed && !meta.noindex,
        lastmod: draft.lastmod,
        head: draft.head,
      })
    }
  }

  // Each indexed page lists itself and its indexed siblings in the other languages.
  const siblings = new Map<string, StaticPage[]>()
  for (const page of pages.filter((candidate) => candidate.listed))
    siblings.set(page.internalPath, [...(siblings.get(page.internalPath) ?? []), page])
  for (const group of siblings.values())
    if (group.length > 1) {
      const alternates = group.map((page) => ({ locale: page.meta.locale, path: page.meta.path }))
      for (const page of group) page.meta = { ...page.meta, alternates }
    }

  const served = new Set(pages.map((page) => page.path))
  const redirects = new Map<string, StaticPage>()
  const redirect = (path: string, target: StaticPage, targets: Partial<Record<WikiLocale, string>>) => {
    if (served.has(path) || redirects.has(path)) return
    const locale = target.meta.locale as WikiLocale
    redirects.set(path, { ...target, path, listed: false, head: undefined, redirect: { targets, locale } })
  }

  // Addresses from before the language prefixes: every page of the default language and its aliases had one.
  const fallback = drafts.has(DEFAULT_WIKI_LOCALE) ? DEFAULT_WIKI_LOCALE : catalogs[0]?.locale
  const addresses = (internalPath: string) =>
    Object.fromEntries(catalogs.map(({ locale }) => [locale, localizeWikiPath(internalPath, locale, lookup)]))
  for (const draft of fallback ? (drafts.get(fallback) ?? []) : []) {
    const target = pages.find((page) => page.internalPath === draft.meta.path && page.meta.locale === fallback)
    if (target)
      for (const path of [draft.path, ...(draft.aliases ?? [])]) redirect(path, target, addresses(draft.meta.path))
  }

  // A form's address under its earlier key, such as /vi/tuong/flowborn/mid, leads to the form in that language.
  for (const [locale, own] of drafts)
    for (const draft of own) {
      const target = pages.find((page) => page.internalPath === draft.meta.path && page.meta.locale === locale)
      if (target)
        for (const path of draft.formerPaths ?? [])
          redirect(localizeWikiPath(path, locale, lookup), target, { [locale]: target.meta.path })
    }

  // Earlier slugs keep leading to the entry, in their own language.
  for (const page of pages) {
    const locale = page.meta.locale as WikiLocale
    const subject = wikiPathSubject(page.internalPath)
    const entry = subject && lookup?.find(subject.kind, subject.code, locale)
    for (const slug of entry?.retired?.[addressLocale(locale)] ?? [])
      redirect(localizeWikiPath(withWikiPathSubject(page.internalPath, slug), locale), page, {
        [locale]: page.meta.path,
      })
  }
  return [...pages, ...redirects.values()]
}

const renderHead = (meta: PageMeta, siteUrl: string) => renderHeadTags(meta, siteUrl)

const replaceBetween = (html: string, pattern: RegExp, value: string, label: string) => {
  if (!pattern.test(html)) throw new Error(`The page template has no ${label}.`)
  // A function keeps "$" in published text from being read as a replacement pattern.
  return html.replace(pattern, () => value)
}

/**
 * An address that moved: a script picks the language and keeps the query and hash (public/address-redirect.js), and a
 * reader without JavaScript is sent to the page in its own language. The canonical link names that page.
 */
function renderRedirectPage(page: StaticPage, siteUrl: string) {
  const { targets, locale } = page.redirect!
  const target = targets[locale] ?? page.meta.path
  return `<!doctype html>
<html lang="${escapeHtml(locale)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(page.meta.title)}</title>
    <link rel="canonical" href="${escapeHtml(`${siteUrl}${target}`)}" />
    <script src="/address-redirect.js" data-targets="${escapeHtml(JSON.stringify(targets))}" data-default="${escapeHtml(locale)}"></script>
    <noscript><meta http-equiv="refresh" content="0; url=${escapeHtml(target)}" /></noscript>
  </head>
  <body>
    <p><a href="${escapeHtml(target)}">${escapeHtml(page.meta.heading)}</a></p>
  </body>
</html>
`
}

/** A page of the Wiki, or the template of one, with its language, title and head describing `meta`. */
export function describePage(html: string, meta: PageMeta, siteUrl: string, extra?: string) {
  const inLanguage = html.replace(/<html lang="[^"]*"/, () => `<html lang="${escapeHtml(meta.locale)}"`)
  return replaceBetween(
    replaceBetween(inLanguage, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(meta.title)}</title>`, "title"),
    /<!-- seo:head -->[\s\S]*?<!-- \/seo:head -->/,
    `<!-- seo:head -->\n    ${renderHead(meta, siteUrl)}${extra ? `\n    ${extra}` : ""}\n    <!-- /seo:head -->`,
    "head marker",
  )
}

/** The app replaces the body when it starts, so what is written here is only ever read without JavaScript. */
export function renderStaticPage(template: string, page: StaticPage, siteUrl: string) {
  if (page.redirect) return renderRedirectPage(page, siteUrl)
  const html = describePage(template, page.meta, siteUrl, page.head)
  return replaceBetween(html, /<!-- seo:body -->/, page.body, "body marker")
}

/** Full timestamps are valid too, but only the day is known to be meaningful across markets. */
const sitemapDate = (value: string | null | undefined) =>
  value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null

/** A page's own art, for Google Images; the shared preview card is not the page's picture. */
function sitemapImage(page: StaticPage, siteUrl: string) {
  const url = page.meta.image?.url
  const image = url && !isDefaultImage(url) ? absoluteUrl(url, siteUrl) : null
  return image ? `<image:image><image:loc>${escapeHtml(image)}</image:loc></image:image>` : ""
}

/** The page in each indexed language and the Vietnamese one as the default, as its hreflang links list them. */
function sitemapAlternates(page: StaticPage, siteUrl: string) {
  const alternates = page.meta.alternates ?? []
  if (!alternates.length) return ""
  const fallback = alternates.find((alternate) => alternate.locale === DEFAULT_WIKI_LOCALE) ?? alternates[0]
  return [
    ...alternates.map((alternate) => [hreflangOf(alternate.locale), alternate.path] as const),
    ["x-default", fallback.path] as const,
  ]
    .map(([lang, path]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${escapeHtml(`${siteUrl}${path}`)}"/>`)
    .join("")
}

export function renderSitemap(pages: readonly StaticPage[], siteUrl: string) {
  const urls = pages
    .filter((page) => page.listed)
    .map((page) => {
      const lastmod = sitemapDate(page.lastmod)
      return `  <url><loc>${escapeHtml(`${siteUrl}${page.meta.path}`)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}${sitemapAlternates(page, siteUrl)}${sitemapImage(page, siteUrl)}</url>`
    })
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join("\n")}\n</urlset>\n`
}

/** Two pages of one language sharing a title or description compete with each other in search results. */
export function repeatedMeta(pages: readonly StaticPage[]) {
  const repeated: string[] = []
  for (const field of ["title", "description"] as const) {
    const seen = new Map<string, string>()
    for (const page of pages.filter((candidate) => candidate.listed)) {
      const key = `${page.meta.locale} ${page.meta[field]}`
      const other = seen.get(key)
      if (other) repeated.push(`${field}: ${other} and ${page.path}`)
      else seen.set(key, page.path)
    }
  }
  return repeated
}
