import { localeText } from "@aov/ui/lib/locale-text"
import { HERO_POSITIONS, HERO_ROLES, localizedHeroOptions } from "../hero-classifications.ts"
import { warehousePath, WAREHOUSE_TABS } from "../wiki-catalog.ts"
import { BUILD_TAB, buildPath } from "../build-address.ts"
import { warehouseText } from "@aov/ui/lib/warehouse-content"
import {
  SET_SEGMENT,
  settingsPath,
  settingsSetPath,
  topicBySegment,
  topicEntries,
  type SettingsTopic,
} from "../game-settings/settings-topics.ts"
import { isWikiLocale, wikiPrefix } from "@aov/ui/lib/wiki-routes"
import { entryCard, entryCardPath, SHARE_CARD, type EntryCardSource } from "../share-cards.ts"

export const SITE_NAME = "AOV WiKi"
const DESCRIPTION_LENGTH = 160

export interface PageImage {
  url: string
  width?: number
  height?: number
  type?: string
  alt?: string
}

export interface PageMeta {
  /** The document title, with the site name. */
  title: string
  /** The name shown on a preview card, which adds the site name by itself. */
  heading: string
  description: string
  /**
   * The internal path of the page (ADR-039), never with a query string, because scope only changes the view. Its
   * address in the page's language is the canonical URL: `localizedPageMeta` puts that address here.
   */
  path: string
  locale: string
  /** The language of the page's own text when it is known; text shown in a fallback language keeps a page unindexed. */
  contentLocale?: string
  /** The home page of the site, which describes the site itself in its structured data. */
  home?: boolean
  /** The same page in each language that is indexed, for hreflang; only static pages know them all. */
  alternates?: readonly { locale: string; path: string }[]
  type?: "website" | "article"
  image?: PageImage
  /**
   * The picture of the link's preview when it is not the page's own picture: one the share service draws from the
   * page's content (ADR-067). The page's body, its structured data and the sitemap keep `image`.
   */
  card?: PageImage
  noindex?: boolean
  /** The way down from the home page to this one, this page last; it becomes the page's BreadcrumbList. */
  breadcrumbs?: readonly Crumb[]
  /** When an article went live, as a date or timestamp: patch notes are read by their date. */
  published?: string | null
}

export interface Crumb {
  name: string
  path: string
}

export interface MediaVersionLike {
  url: string
  width?: number
  height?: number
  mimeType?: string
}

export interface MediaLike {
  currentVersion?: MediaVersionLike | null
}

export interface HeroMetaSource {
  code: string
  name: string
  roles?: readonly string[]
  title?: string | null
  summary?: string | null
  media?: Partial<Record<"HEAD" | "PORTRAIT" | "SPLASH", MediaLike | undefined>> | null
  /** The form being read of a hero that holds forms (ADR-024); the default form keeps the hero's own address. */
  form?: { key: string; label: string; isDefault: boolean } | null
  /** Whether a build is published for the hero; only then do the title and description promise one. */
  hasBuild?: boolean
  /** The language the hero's profile was found in (`actualLocale`). */
  contentLocale?: string
}

export interface TranslationLike {
  locale: string
  name: string
  summary?: string | null
  description?: string | null
}

export interface WarehouseEntryLike extends EntryCardSource {
  content: EntryCardSource["content"] & { translations: readonly TranslationLike[] }
  media?: Record<string, MediaLike | undefined> | null
}

export interface PatchLike {
  code: string
  /** The language the patch's title was found in; patch notes without a title of their own are Vietnamese. */
  actualLocale?: string | null
  title?: string | null
  summary?: string | null
  description?: string | null
  effectiveAt?: string | null
}

/** One battle pass as a link to it describes it (`passMetaSource` in lib/battle-pass-meta.ts). */
export interface BattlePassMetaSource {
  number: number
  /** Its theme, such as "Khe Uoc Hoang Gia"; null when it only goes by its number. */
  theme: string | null
  /** Its days, or the month of its first video, as the page writes them. */
  when: string | null
  /** The hero its highest level gave, for a pass led by a hero instead of a skin. */
  hero?: string | null
  /** Its most valuable skins, the finest first. */
  skins: readonly { name: string; heroName: string }[]
  /** The earlier passes whose skins it offered again, when it had none of its own. */
  again?: { from: number; to: number } | null
  /** The artwork of the hero that leads it, or of its finest skin. */
  art: { media: MediaLike | null | undefined; alt: string } | null
  /** The day it opened, or when its first video went up. */
  opened?: string | null
}

export type WarehouseTab = (typeof WAREHOUSE_TABS)[number]
export type SectionKey =
  | "heroes"
  | "skins"
  | WarehouseTab
  | "builds"
  | "updates"
  | "terms"
  | "modes"
  | "map"
  | "videos"
  | "ranked"
  | "battlePass"
  | "settings"
  | "officialLinks"

const pick = (locale: string, vietnamese: string, english: string) => localeText(locale)(vietnamese, english)

const titled = (heading: string) => `${heading} | ${SITE_NAME}`

/** Readers search with the game's name, so every title carries it once. */
const GAME = { short: ["Liên Quân", "Arena of Valor"], full: ["Liên Quân Mobile", "Arena of Valor"] } as const
const namesGame = (text: string) => /li[eê]n qu[aâ]n|arena of valor|\baov\b/i.test(text.replace(SITE_NAME, ""))

/** An entry named with its section and the game, such as "Cloak — Arena of Valor equipment". */
const ofGame = (name: string, section: string, locale: string) =>
  pick(locale, `${name} — ${section} ${GAME.short[0]}`, `${name} — ${GAME.short[1]} ${section.toLowerCase()}`)

const homeCrumb = (locale: string): Crumb => ({ name: pick(locale, "Trang chủ", "Home"), path: "/" })

const sectionCrumb = (key: SectionKey, locale: string): Crumb => ({
  name: pick(locale, ...SECTIONS[key].name),
  path: SECTIONS[key].path,
})

const crumbs = (locale: string, ...rest: Crumb[]) => [homeCrumb(locale), ...rest]

/** The wide card for pages without art of their own: link previews crop to about 1.91:1. */
export const DEFAULT_IMAGE: PageImage = {
  url: "/images/og-default.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: `${SITE_NAME} — Sổ tay Liên Quân Mobile`,
}

/** The wide card in the page's language. */
const defaultImage = (locale: string): PageImage => ({
  ...DEFAULT_IMAGE,
  alt: pick(locale, DEFAULT_IMAGE.alt!, `${SITE_NAME} — Arena of Valor handbook`),
})

/** The square mark, for structured data that asks for a logo. */
export const LOGO_IMAGE = "/images/mole-logo-v4.png"

export const SECTIONS: Record<SectionKey, { path: string; name: [string, string]; description: [string, string] }> = {
  map: {
    path: "/map",
    name: ["Bản đồ", "Map"],
    description: [
      "Bản đồ chiến trường Liên Quân Mobile: trụ, quái rừng, Caesar, Rồng, các đường và nhịp điệu trận đấu.",
      "The Arena of Valor battlefield: towers, jungle monsters, Caesar, the dragon, the lanes and the tempo of a match.",
    ],
  },
  modes: {
    path: "/modes",
    name: ["Chế độ chơi", "Game modes"],
    description: [
      "Các chế độ chơi Liên Quân Mobile: thời lượng, luật chơi và cẩm nang Cờ Liên quân.",
      "Arena of Valor game modes: match length, rules and the auto-chess guide.",
    ],
  },
  heroes: {
    path: "/hero",
    name: ["Tướng", "Heroes"],
    description: [
      "Danh sách tướng Liên Quân Mobile: vai trò, vị trí, kỹ năng, chỉ số và trang phục của từng tướng.",
      "Every Arena of Valor hero: roles, positions, abilities, stats and skins.",
    ],
  },
  skins: {
    path: "/skins",
    name: ["Trang phục", "Skins"],
    description: [
      "Bộ sưu tập trang phục Liên Quân Mobile, xem theo tướng và theo độ hiếm.",
      "The Arena of Valor skin collection, browsable by hero and rarity.",
    ],
  },
  items: {
    path: warehousePath("items"),
    name: ["Trang bị", "Equipment"],
    description: [
      "Toàn bộ trang bị Liên Quân Mobile: chỉ số, giá vàng, công thức ghép và nội tại.",
      "All Arena of Valor equipment: stats, gold prices, recipes and passives.",
    ],
  },
  enchantments: {
    path: warehousePath("enchantments"),
    name: ["Phù hiệu", "Enchantments"],
    description: [
      "Phù hiệu Liên Quân Mobile theo từng nhánh, cùng hiệu ứng của mỗi phù hiệu.",
      "Arena of Valor enchantments by branch, with the effect of each one.",
    ],
  },
  arcana: {
    path: warehousePath("arcana"),
    name: ["Bảng ngọc", "Arcana"],
    description: [
      "Bảng ngọc Liên Quân Mobile theo màu và cấp, cùng chỉ số mà mỗi viên ngọc mang lại.",
      "Arena of Valor arcana by color and tier, with the stats each one grants.",
    ],
  },
  spells: {
    path: warehousePath("spells"),
    name: ["Phụ trợ", "Talents"],
    description: [
      "Phép bổ trợ Liên Quân Mobile: tác dụng và thời gian hồi chiêu.",
      "Arena of Valor talents: effects and cooldowns.",
    ],
  },
  builds: {
    path: buildPath(),
    name: ["Build", "Builds"],
    description: [
      "Tự lên build Liên Quân Mobile: 6 món đồ, phù hiệu, bảng ngọc và phụ trợ, hoặc lấy build đề cử của từng tướng.",
      "Make an Arena of Valor build: six items, enchantments, an arcana page and a talent, or start from a hero's recommended builds.",
    ],
  },
  updates: {
    path: "/updates",
    name: ["Ghi chú cập nhật", "Patch notes"],
    description: [
      "Những gì đã thay đổi trong từng phiên bản Liên Quân Mobile, đối chiếu với nguồn công bố.",
      "What changed in each Arena of Valor version, checked against the published source.",
    ],
  },
  terms: {
    path: "/terms",
    name: ["Thuật ngữ", "Glossary"],
    description: [
      "Giải thích các từ dùng trong mô tả kỹ năng, trang bị và ghi chú cập nhật của Liên Quân Mobile.",
      "Explains the words used in Arena of Valor ability, item and patch descriptions.",
    ],
  },
  videos: {
    path: "/videos",
    name: ["Video", "Videos"],
    description: [
      "Highlight, hướng dẫn tướng và Shorts mới nhất từ kênh chính thức của Liên Quân Mobile.",
      "Highlights, hero guides and Shorts from the official Arena of Valor channels.",
    ],
  },
  officialLinks: {
    path: "/official-links",
    name: ["Link chính thức", "Official links"],
    description: [
      "Trang chính thức của Liên Quân Mobile ở Việt Nam, Thái Lan, Đài Loan và Indonesia: tải game, nạp quân huy, nhập giftcode, hỗ trợ, tin tức và giải đấu.",
      "The official pages of Arena of Valor in Vietnam, Thailand, Taiwan and Indonesia: downloads, top-up, gift codes, support, news and esports.",
    ],
  },
  ranked: {
    path: "/ranked",
    name: ["Meta tướng", "Hero Meta"],
    description: [
      "Tướng mạnh hiện nay: tier và tỷ lệ thắng, chọn, cấm của từng tướng ở đấu hạng Liên Quân Mobile từ Tinh Anh trở lên, và tăng giảm sau mỗi bản cập nhật.",
      "The strongest heroes right now: tier, win, pick and ban rates of every hero in Arena of Valor ranked, Elite and up, and how each patch moved them.",
    ],
  },
  battlePass: {
    path: "/battle-pass",
    name: ["Sổ sứ mệnh", "Battle Pass"],
    description: [
      "Các mùa Sổ sứ mệnh của Liên Quân Mobile: trang phục từng mùa, phim kỹ xảo và trailer từ kênh chính thức.",
      "Every Arena of Valor battle pass: its skins, cinematics and trailers from the official channels.",
    ],
  },
  settings: {
    path: "/settings",
    name: ["Cài đặt game", "Game settings"],
    description: [
      "Cài đặt Liên Quân Mobile nên chỉnh gì: mục ai cũng nên đổi, mục hợp vài tướng, mục theo máy và mạng; mỗi mục làm gì, kèm ảnh trong game.",
      "What to set in Arena of Valor: settings worth changing for everyone, for some heroes, or for your phone and network; what each one does, with pictures from the game.",
    ],
  },
}

/** Game text carries display markup such as <color=#fff>; worked examples only make sense as tables on the page. */
export function plainText(value: string | null | undefined) {
  return (value ?? "")
    .replace(/<example>[\s\S]*?<\/example>/gi, " ")
    .replace(/<\/?[a-z][^<>]*>/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?)])/g, "$1")
    .trim()
}

/** Search engines cut longer descriptions mid-sentence, so end on a whole word. */
export function clampDescription(value: string, limit = DESCRIPTION_LENGTH) {
  if (value.length <= limit) return value
  const cut = value.slice(0, limit - 1)
  const lastSpace = cut.lastIndexOf(" ")
  return `${(lastSpace > limit / 2 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.–—-]+$/u, "")}…`
}

const pageImage = (media: MediaLike | null | undefined, alt: string): PageImage | undefined => {
  const version = media?.currentVersion
  return version
    ? { url: version.url, width: version.width, height: version.height, type: version.mimeType, alt }
    : undefined
}

export function sectionMeta(key: SectionKey, locale: string): PageMeta {
  const section = SECTIONS[key]
  const heading = pick(locale, ...section.name)
  return {
    title: titled(pick(locale, `${heading} ${GAME.full[0]}`, `${GAME.full[1]} ${heading.toLowerCase()}`)),
    heading,
    description: pick(locale, ...section.description),
    path: section.path,
    locale,
    image: defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb(key, locale)),
  }
}

export function homeMeta(locale: string): PageMeta {
  const heading = pick(locale, `${SITE_NAME} — Sổ tay Liên Quân Mobile`, `${SITE_NAME} — Arena of Valor handbook`)
  return {
    title: heading,
    heading,
    description: pick(
      locale,
      "Sổ tay Liên Quân Mobile: tướng, trang phục, trang bị, phù hiệu, bảng ngọc, phụ trợ và ghi chú cập nhật theo từng phiên bản.",
      "An Arena of Valor handbook: heroes, skins, equipment, enchantments, arcana, talents and patch notes for each version.",
    ),
    path: "/",
    locale,
    home: true,
    image: defaultImage(locale),
  }
}

export function contactMeta(locale: string): PageMeta {
  const heading = pick(locale, "Liên hệ", "Contact")
  return {
    title: titled(heading),
    heading,
    description: pick(
      locale,
      `Gửi góp ý, báo sai dữ liệu hoặc đề xuất gỡ ảnh cho đội ngũ biên tập ${SITE_NAME}.`,
      `Send feedback, report wrong data or ask for an image to be removed by the ${SITE_NAME} editors.`,
    ),
    path: "/contact",
    locale,
    image: defaultImage(locale),
    breadcrumbs: crumbs(locale, { name: heading, path: "/contact" }),
  }
}

/** A page that does not exist must not compete in search results with the section it falls back to. */
export function notFoundMeta(locale: string, path: string, section?: SectionKey): PageMeta {
  const heading = section
    ? pick(locale, ...SECTIONS[section].name)
    : pick(locale, "Không tìm thấy trang", "Page not found")
  return {
    title: titled(heading),
    heading,
    description: pick(
      locale,
      `Không tìm thấy nội dung này trên ${SITE_NAME}.`,
      `This page was not found on ${SITE_NAME}.`,
    ),
    path,
    locale,
    image: defaultImage(locale),
    noindex: true,
  }
}

/** The library pages whose description does not depend on loaded data; pages about one thing describe themselves. */
export function libraryPageMeta(pathname: string, locale: string): PageMeta | null {
  const segments = pathname.split("/").filter(Boolean)
  const [root, tab, entry] = segments
  if (root === "hero" && !tab) return sectionMeta("heroes", locale)
  if (root === "skins") return sectionMeta("skins", locale)
  if (root === "updates" && !tab) return sectionMeta("updates", locale)
  if (root === "updates" && tab === TEST_SERVER_PAGE) return testServerMeta(locale)
  if (root === "terms" && !tab) return sectionMeta("terms", locale)
  if (root === "modes" && !tab) return sectionMeta("modes", locale)
  if (root === "videos") return sectionMeta("videos", locale)
  if (root === "battle-pass" && !tab) return sectionMeta("battlePass", locale)
  if (root === "ranked") return sectionMeta("ranked", locale)
  if (root === "official-links") return sectionMeta("officialLinks", locale)
  if (root === "settings") {
    if (tab === SET_SEGMENT) return settingsSetMeta(locale)
    const opened = topicBySegment(tab)
    return opened ? settingsTopicMeta(opened, locale) : tab ? null : sectionMeta("settings", locale)
  }
  if (root === "warehouse" && tab === BUILD_TAB) return entry ? null : sectionMeta("builds", locale)
  if (root === "warehouse" && !entry) {
    const section = WAREHOUSE_TABS.find((candidate) => candidate === tab) ?? "items"
    return sectionMeta(section, locale)
  }
  return null
}

export const heroRoleLabels = (roles: readonly string[] | undefined, locale: string) =>
  localizedHeroOptions(HERO_ROLES, locale)
    .filter((role) => roles?.includes(role.value))
    .map((role) => role.label)

export const heroPositionLabels = (positions: readonly string[] | undefined, locale: string) =>
  localizedHeroOptions(HERO_POSITIONS, locale)
    .filter((position) => positions?.includes(position.value))
    .map((position) => position.label)

export function heroMeta(hero: HeroMetaSource, locale: string): PageMeta {
  const form = hero.form && !hero.form.isDefault ? hero.form : undefined
  const named = form ? `${hero.name} (${form.label})` : hero.name
  const heading = hero.title ? `${named} — ${hero.title}` : named
  const contents = hero.hasBuild
    ? pick(locale, "lên đồ, bảng ngọc, kỹ năng", "build, arcana and abilities")
    : pick(locale, "kỹ năng, trang phục", "abilities and skins")
  const roles = heroRoleLabels(hero.roles, locale)
  const identity = pick(
    locale,
    `${heading}: tướng${roles.length ? ` ${roles.join(", ")}` : ""} trong Liên Quân Mobile.`,
    `${heading}: ${roles.length ? `${roles.join(", ")} ` : ""}hero in Arena of Valor.`,
  )
  const details =
    plainText(hero.summary) ||
    (hero.hasBuild
      ? pick(
          locale,
          `Cách lên đồ, bảng ngọc, phù hiệu, kỹ năng và trang phục của ${hero.name}.`,
          `How to build ${hero.name}: items, arcana, enchantments, abilities and skins.`,
        )
      : pick(
          locale,
          `Kỹ năng, chỉ số, trang phục và lịch sử thay đổi của ${hero.name}.`,
          `Abilities, stats, skins and change history of ${hero.name}.`,
        ))
  const path = form
    ? `/hero/${encodeURIComponent(hero.code)}/${encodeURIComponent(form.key)}`
    : `/hero/${encodeURIComponent(hero.code)}`
  return {
    title: titled(pick(locale, `${named} ${GAME.short[0]}: ${contents}`, `${named} — ${GAME.short[1]} ${contents}`)),
    heading,
    description: clampDescription(`${identity} ${details}`),
    path,
    locale,
    contentLocale: hero.contentLocale,
    type: "article",
    image: pageImage(hero.media?.SPLASH ?? hero.media?.PORTRAIT ?? hero.media?.HEAD, hero.name) ?? defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("heroes", locale), { name: named, path }),
  }
}

export function warehouseEntryMeta(tab: WarehouseTab, entry: WarehouseEntryLike, locale: string): PageMeta {
  const text = warehouseText(entry.content.translations, locale)
  const name = text?.name ?? entry.code
  const section = pick(locale, ...SECTIONS[tab].name)
  const heading = `${name} — ${section}`
  const icon = entry.content.iconAssetId ? entry.media?.[entry.content.iconAssetId] : undefined
  const summary = plainText(text?.summary)
  const details = plainText(text?.description)
  const body = [summary, details].filter(Boolean).join(". ")
  const path = warehousePath(tab, entry.code)
  return {
    title: titled(ofGame(name, section, locale)),
    heading,
    description: clampDescription(
      `${name}: ${section} ${pick(locale, "trong Liên Quân Mobile", "in Arena of Valor")}.${body ? ` ${body}` : ""}`,
    ),
    path,
    locale,
    contentLocale: text?.locale,
    type: "article",
    image: pageImage(icon, name) ?? defaultImage(locale),
    // An icon is a little square, smaller than the apps show; the card draws it large with what the entry gives.
    card: {
      url: entryCardPath(entryCard(tab, entry, locale), isWikiLocale(locale) ? wikiPrefix(locale) : "vi"),
      ...SHARE_CARD,
      alt: name,
    },
    breadcrumbs: crumbs(locale, sectionCrumb(tab, locale), { name, path }),
  }
}

/**
 * The Build page made for one hero. It repeats the hero's recommended builds with tools around them, so it stays out of
 * search results: the hero's own page is the one to find.
 */
export function buildMeta(hero: { code: string; name: string }, locale: string): PageMeta {
  const heading = pick(locale, `Build ${hero.name}`, `${hero.name} build`)
  const path = buildPath(hero.code)
  return {
    title: titled(pick(locale, `${heading} — ${GAME.full[0]}`, `${heading} — ${GAME.full[1]}`)),
    heading,
    description: pick(
      locale,
      `Lên build ${hero.name}: 6 món đồ, phù hiệu, bảng ngọc và phụ trợ, bắt đầu từ build đề cử.`,
      `Build ${hero.name}: six items, enchantments, an arcana page and a talent, starting from the recommended builds.`,
    ),
    path,
    locale,
    image: defaultImage(locale),
    noindex: true,
    breadcrumbs: crumbs(locale, sectionCrumb("builds", locale), { name: hero.name, path }),
  }
}

export function termMeta(
  term: { id: string; name: string; description?: string | null; locale?: string },
  locale: string,
): PageMeta {
  const section = pick(locale, ...SECTIONS.terms.name)
  const heading = `${term.name} — ${section}`
  const details = plainText(term.description)
  const path = `/terms/${encodeURIComponent(term.id)}`
  return {
    title: titled(ofGame(term.name, section, locale)),
    heading,
    description: clampDescription(
      details
        ? `${term.name}: ${details}`
        : pick(
            locale,
            `${term.name}: thuật ngữ trong Liên Quân Mobile.`,
            `${term.name}: a term used in Arena of Valor.`,
          ),
    ),
    path,
    locale,
    contentLocale: term.locale,
    type: "article",
    image: defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("terms", locale), { name: term.name, path }),
  }
}

/** What the mode page needs for its head; the art is the cleaned lobby image. */
export interface ModeMetaSource {
  code: string
  name: string
  summary?: string | null
  hasGuide?: boolean
  art?: { url: string; width?: number; height?: number } | null
}

export function modeMeta(mode: ModeMetaSource, locale: string): PageMeta {
  const section = pick(locale, ...SECTIONS.modes.name)
  const heading = `${mode.name} — ${section}`
  const details = plainText(mode.summary)
  const path = `/modes/${encodeURIComponent(mode.code)}`
  return {
    title: titled(ofGame(mode.name, section, locale)),
    heading,
    description: clampDescription(
      details ||
        pick(
          locale,
          `${mode.name}: chế độ chơi trong Liên Quân Mobile — thời lượng và luật chơi${mode.hasGuide ? ", cùng cẩm nang chi tiết" : ""}.`,
          `${mode.name}: an Arena of Valor game mode — match length and rules${mode.hasGuide ? ", with a detailed guide" : ""}.`,
        ),
    ),
    path,
    locale,
    type: "article",
    image: mode.art
      ? { url: mode.art.url, width: mode.art.width, height: mode.art.height, alt: mode.name }
      : defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("modes", locale), { name: mode.name, path }),
  }
}

export interface MapMetaSource {
  code: string
  modeName: string
  name?: string | null
}

/** The skins of a pass by name, each with the heroes that got it: the three rewards of a pass may share a name. */
function passSkinNames(skins: BattlePassMetaSource["skins"]) {
  const heroes = new Map<string, string[]>()
  for (const skin of skins) heroes.set(skin.name, [...(heroes.get(skin.name) ?? []), skin.heroName])
  return [...heroes].map(([name, wearers]) => `${name} (${wearers.join(", ")})`).join(", ")
}

/** One battle pass at its own address, shown with the artwork of its most valuable prize. */
export function battlePassMeta(pass: BattlePassMetaSource, locale: string): PageMeta {
  const name = `${pick(locale, ...SECTIONS.battlePass.name)} ${pass.number}`
  const themed = (words: string) => (pass.theme ? `${words}: ${pass.theme}` : words)
  const heading = themed(name)
  const names = passSkinNames(pass.skins)
  const held = pass.again
    ? pick(
        locale,
        `Chọn lại trang phục của Sổ sứ mệnh ${pass.again.from}–${pass.again.to}: ${names}.`,
        `Pick again the skins of passes ${pass.again.from}–${pass.again.to}: ${names}.`,
      )
    : names && pick(locale, `Trang phục: ${names}.`, `Skins: ${names}.`)
  const hero = pass.hero && pick(locale, `Tướng ${pass.hero}.`, `Hero ${pass.hero}.`)
  const rest = pick(locale, "Quà theo cấp, vòng quay và video.", "Rewards by level, the wheel and videos.")
  const path = `/battle-pass/${pass.number}`
  return {
    title: titled(themed(pick(locale, `${name} ${GAME.short[0]}`, `${GAME.short[1]} ${name}`))),
    heading,
    description: clampDescription([pass.when && `${pass.when}.`, hero, held, rest].filter(Boolean).join(" ")),
    path,
    locale,
    image: (pass.art && pageImage(pass.art.media, pass.art.alt)) ?? defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("battlePass", locale), { name: heading, path }),
  }
}

/** One mode's battlefield map; its tabs and chosen places share this address. */
export function mapMeta(map: MapMetaSource, locale: string): PageMeta {
  const section = pick(locale, ...SECTIONS.map.name)
  const name = map.name || section
  const path = `/map/${encodeURIComponent(map.code)}`
  return {
    title: titled(ofGame(`${name} ${map.modeName}`, section, locale)),
    heading: `${name} — ${map.modeName}`,
    description: clampDescription(
      pick(
        locale,
        `${name} chế độ ${map.modeName}: vị trí trụ, quái rừng, Caesar, Rồng, thời điểm xuất hiện, các đường và nhịp điệu trận đấu Liên Quân Mobile.`,
        `${name} of ${map.modeName}: where towers, jungle monsters, Caesar and the dragon stand, when they spawn, the lanes and the tempo of an Arena of Valor match.`,
      ),
    ),
    path,
    locale,
    image: defaultImage(locale),
    breadcrumbs: crumbs(
      locale,
      sectionCrumb("modes", locale),
      { name: map.modeName, path: `/modes/${encodeURIComponent(map.code)}` },
      { name: section, path },
    ),
  }
}

/** One topic of the settings page: its name, and the settings and panels it gathers. */
export function settingsTopicMeta(topic: SettingsTopic, locale: string): PageMeta {
  const heading = pick(locale, ...topic.name)
  const path = settingsPath(topic.key)
  const holds = topicEntries(topic)
    .map((entry) => pick(locale, ...entry.name))
    .join(", ")
  return {
    title: titled(pick(locale, `${heading} — Cài đặt ${GAME.full[0]}`, `${heading} — ${GAME.full[1]} settings`)),
    heading,
    description: clampDescription(
      pick(
        locale,
        `${heading} trong cài đặt Liên Quân Mobile: ${holds}.`,
        `${heading} in the Arena of Valor settings: ${holds}.`,
      ),
    ),
    path,
    locale,
    image: defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("settings", locale), { name: heading, path }),
  }
}

/** The reader's own set of settings (ADR-075), which a shared link opens with the set it carries. */
export function settingsSetMeta(locale: string): PageMeta {
  const heading = pick(locale, "Bộ cài đặt", "My setup")
  const path = settingsSetPath
  return {
    title: titled(pick(locale, `${heading} — Cài đặt ${GAME.full[0]}`, `${heading} — ${GAME.full[1]} settings`)),
    heading,
    description: pick(
      locale,
      "Chọn cài đặt Liên Quân Mobile của bạn rồi gửi cả bộ bằng một link hoặc mã; dán mã của người khác để xem.",
      "Pick your Arena of Valor settings and send them all in one link or code; paste someone's code to see theirs.",
    ),
    path,
    locale,
    image: defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("settings", locale), { name: heading, path }),
  }
}

export const TEST_SERVER_PAGE = "test-server"

/** The page of the patches on the game's test server, under the patch notes (ADR-052). */
export function testServerMeta(locale: string): PageMeta {
  const heading = pick(locale, "Máy chủ thử nghiệm", "Test server")
  const path = `/updates/${TEST_SERVER_PAGE}`
  return {
    title: titled(`${heading} ${pick(locale, ...GAME.full)}`),
    heading,
    description: pick(
      locale,
      "Thay đổi đang thử nghiệm của Liên Quân Mobile trước khi ra mắt: tướng, trang bị và video trải nghiệm.",
      "What the Arena of Valor test server is trying before release: heroes, equipment and gameplay videos.",
    ),
    path,
    locale,
    image: defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("updates", locale), { name: heading, path }),
  }
}

export function patchMeta(patch: PatchLike, locale: string): PageMeta {
  const heading = plainText(patch.title) || patch.code
  const details = plainText(patch.summary) || plainText(patch.description)
  const path = `/updates/${encodeURIComponent(patch.code)}`
  return {
    title: titled(namesGame(heading) ? heading : `${heading} — ${pick(locale, ...GAME.full)}`),
    heading,
    description: clampDescription(
      details ||
        pick(
          locale,
          `Ghi chú cập nhật ${patch.code} của Liên Quân Mobile: tướng, trang bị, phù hiệu, bảng ngọc và phụ trợ đã thay đổi. ${heading}.`,
          `Arena of Valor patch notes ${patch.code}: changed heroes, equipment, enchantments, arcana and talents. ${heading}.`,
        ),
    ),
    path,
    locale,
    contentLocale: patch.actualLocale ?? "vi-VN",
    type: "article",
    image: defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("updates", locale), { name: heading, path }),
    published: patch.effectiveAt,
  }
}
