import { localeText } from "@aov/ui/lib/locale-text"
import { HERO_POSITIONS, HERO_ROLES, localizedHeroOptions } from "../hero-classifications.ts"
import { warehousePath, WAREHOUSE_TABS } from "../wiki-catalog.ts"
import { BUILD_TAB, buildPath } from "../build-address.ts"
import { matchupsPath } from "../matchup-address.ts"
import { PRODUCT_ABOUT } from "@aov/ui/lib/product-names"
import { warehouseText } from "@aov/ui/lib/warehouse-content"
import {
  SET_SEGMENT,
  settingsPath,
  settingsSetPath,
  topicBySegment,
  topicEntries,
  type SettingsTopic,
} from "../game-settings/settings-topics.ts"
import { wikiPrefix } from "@aov/ui/lib/wiki-routes"
import { everyOtherName, type OtherHeroNames } from "../hero-names.ts"
import type { PatchPlace } from "../patch-address.ts"
import { releaseSummary } from "../patch-summary.ts"
import {
  cardLocale,
  entryCard,
  entryCardPath,
  patchCardPath,
  sectionCardPath,
  SHARE_CARD,
  SITE_CARD_FILES,
  type EntryCardSource,
} from "../share-cards.ts"
import { WIKI_LOGO } from "../wiki-logo.ts"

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
   * address in the page's language is the canonical URL: `localizedPageMeta` puts that address here. Empty for the
   * app shell, which stands for many addresses.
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
  /** What the page is about, when it goes by other names too: a hero's former name, or its name in another market. */
  about?: { name: string; alternateNames: readonly string[] }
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
  /** What else the hero is called, in the page's language and in other markets (ADR-082). */
  otherNames?: OtherHeroNames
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
  /** What the patch did, in a sentence or two; a patch without a summary of its own is described by it. */
  told?: string
  effectiveAt?: string | null
  /** When each market got the patch (ADR-038); the static pages read the day of the Vietnamese one. */
  markets?: readonly PatchMarketLike[] | null
}

/** A market's release: an exact moment when the hour is known, else the day on the market's own calendar. */
export interface PatchMarketLike {
  region: string
  timeZone?: string | null
  effectiveAt?: string | null
  effectiveOn?: string | null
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
  /** The language its finest skin's name came in: a page of names in another language stays out of search. */
  contentLocale?: string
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
  | "matchups"
  | "battlePass"
  | "statLimits"
  | "settings"
  | "officialLinks"

const pick = (locale: string, vietnamese: string, english: string) => localeText(locale)(vietnamese, english)

/** A language can put a common noun first, such as "Item Arena of Valor" in Indonesian; a title starts with a capital. */
const titled = (heading: string) => `${heading.charAt(0).toUpperCase()}${heading.slice(1)} | ${SITE_NAME}`

/** Readers search with the game's name, so every title carries it once. */
const gameName = (locale: string) => pick(locale, "Liên Quân Mobile", "Arena of Valor")
const namesGame = (text: string) =>
  /li[eê]n qu[aâ]n|arena of valor|\baov\b|\brov\b|傳說對決/i.test(text.replace(SITE_NAME, ""))

/** An entry named with its section and the game, such as "Cloak — Arena of Valor equipment". */
const ofGame = (name: string, section: string, locale: string) =>
  pick(locale, `${name} — ${section} Liên Quân`, `${name} — Arena of Valor ${section.toLowerCase()}`)

const homeCrumb = (locale: string): Crumb => ({ name: pick(locale, "Trang chủ", "Home"), path: "/" })

const sectionCrumb = (key: SectionKey, locale: string): Crumb => ({
  name: pick(locale, ...SECTIONS[key].name),
  path: SECTIONS[key].path,
})

const crumbs = (locale: string, ...rest: Crumb[]) => [homeCrumb(locale), ...rest]

/** What the site is, as its home page and its own card say it. */
const siteTitle = (locale: string) => `${SITE_NAME} — ${pick(locale, ...PRODUCT_ABOUT.wiki)}`

/** The wide card for pages without art of their own: link previews crop to about 1.91:1. */
export const DEFAULT_IMAGE: PageImage = {
  url: SITE_CARD_FILES[0],
  ...SHARE_CARD,
  alt: siteTitle("vi-VN"),
}

/** Whether a picture is the site's own card rather than one of the page. */
export const isDefaultImage = (url: string | undefined) => !!url && (SITE_CARD_FILES as readonly string[]).includes(url)

/** The wide card in the page's language: its words are part of the picture. */
const defaultImage = (locale: string): PageImage => ({
  ...DEFAULT_IMAGE,
  url: pick(locale, ...SITE_CARD_FILES),
  alt: siteTitle(locale),
})

/** The square logo, for structured data that asks for one. */
export const LOGO_IMAGE = WIKI_LOGO.large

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
  matchups: {
    path: "/matchups",
    name: ["Tương quan tướng", "Hero Matchups"],
    description: [
      "Tướng nào khắc chế tướng nào trong Liên Quân Mobile: tướng khắc chế, tướng bị khắc chế và đồ khắc chế của từng tướng, cùng thứ hạng T0 đến T4 theo giải đấu, đấu hạng và tuyển thủ.",
      "Who counters whom in Arena of Valor: the counters, the victims and the counter items of every hero, with a T0 to T4 tier list from tournaments, ranked and pro players.",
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
  statLimits: {
    path: "/stat-limits",
    name: ["Giới hạn chỉ số", "Stat Limits"],
    description: [
      "Giới hạn từng chỉ số trong Liên Quân Mobile: tốc đánh, tốc chạy, giảm hồi chiêu, chí mạng, hút máu, kháng hiệu ứng, xuyên giáp; phần vượt mức đi đâu và cách cộng dồn, thử trong game.",
      "The limit of every stat in Arena of Valor: attack speed, movement speed, cooldown reduction, critical chance, lifesteal, resistance and pierce; what goes past it and how it adds up, tried in the game.",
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
    .replace(/%(?=\p{Script=Latin})/gu, "% ")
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

export const pageImage = (media: MediaLike | null | undefined, alt: string): PageImage | undefined => {
  const version = media?.currentVersion
  return version
    ? { url: version.url, width: version.width, height: version.height, type: version.mimeType, alt }
    : undefined
}

/**
 * The sections whose link shows a card of its own, drawn by the share service from the section's name and its entries
 * (ADR-067). The patch notes are left to their own pages.
 */
export type CardSectionKey = Exclude<SectionKey, "updates">

export function isCardSection(key: string): key is CardSectionKey {
  return Object.hasOwn(SECTIONS, key) && key !== "updates"
}

/** A section's card in the language its pictures are drawn in. */
export function sectionCard(key: SectionKey, locale: string): PageImage {
  const shown = cardLocale(locale)
  const name = pick(shown, ...SECTIONS[key].name)
  return { url: sectionCardPath(key, name, wikiPrefix(shown)), ...SHARE_CARD, alt: name }
}

export function sectionMeta(key: SectionKey, locale: string): PageMeta {
  const section = SECTIONS[key]
  const name = pick(locale, ...section.name)
  // A shared link shows the heading alone, and a bare "Heroes" does not say which game.
  const heading = pick(locale, `${name} Liên Quân Mobile`, `Arena of Valor ${name.toLowerCase()}`)
  return {
    title: titled(heading),
    heading,
    description: pick(locale, ...section.description),
    path: section.path,
    locale,
    image: defaultImage(locale),
    // The site's card says only which site a link is on; the section's card shows the section.
    ...(isCardSection(key) ? { card: { ...sectionCard(key, locale), alt: heading } } : {}),
    breadcrumbs: crumbs(locale, sectionCrumb(key, locale)),
  }
}

export function homeMeta(locale: string): PageMeta {
  const heading = siteTitle(locale)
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

/**
 * The app shell, served for any address without a page of its own: the site's words and wide card, so a shared link
 * still shows what it leads to. It names no address and is never indexed.
 */
export function shellMeta(locale: string): PageMeta {
  return { ...homeMeta(locale), path: "", home: false, noindex: true }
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

/**
 * The library pages whose description does not depend on loaded data; pages about one thing describe themselves, and so
 * does the skin library, for the skin open over it.
 */
export function libraryPageMeta(pathname: string, locale: string): PageMeta | null {
  const segments = pathname.split("/").filter(Boolean)
  const [root, tab, entry] = segments
  if (root === "hero" && !tab) return sectionMeta("heroes", locale)
  if (root === "updates" && !tab) return sectionMeta("updates", locale)
  if (root === "updates" && tab === TEST_SERVER_PAGE) return testServerMeta(locale)
  if (root === "terms" && !tab) return sectionMeta("terms", locale)
  if (root === "modes" && !tab) return sectionMeta("modes", locale)
  if (root === "videos") return sectionMeta("videos", locale)
  if (root === "battle-pass" && !tab) return sectionMeta("battlePass", locale)
  if (root === "ranked") return sectionMeta("ranked", locale)
  if (root === "matchups" && !tab) return sectionMeta("matchups", locale)
  if (root === "stat-limits") return sectionMeta("statLimits", locale)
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
  // The best known other name stands beside the name: readers still search "Batman" for the hero renamed Kaine.
  const known = form ? undefined : hero.otherNames?.known[0]
  const called = known ? `${named} (${known})` : named
  const heading = hero.title ? `${called} — ${hero.title}` : called
  const alternateNames = everyOtherName(hero.otherNames)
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
    title: titled(pick(locale, `${called} Liên Quân: ${contents}`, `${called} — Arena of Valor ${contents}`)),
    heading,
    description: clampDescription(`${identity} ${details}`),
    path,
    locale,
    contentLocale: hero.contentLocale,
    type: "article",
    image: pageImage(hero.media?.SPLASH ?? hero.media?.PORTRAIT ?? hero.media?.HEAD, hero.name) ?? defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("heroes", locale), { name: named, path }),
    about: alternateNames.length ? { name: hero.name, alternateNames } : undefined,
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
      url: entryCardPath(entryCard(tab, entry, cardLocale(locale)), wikiPrefix(cardLocale(locale))),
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
    title: titled(pick(locale, `${heading} — Liên Quân Mobile`, `${heading} — Arena of Valor`)),
    heading,
    description: pick(
      locale,
      `Lên build ${hero.name}: 6 món đồ, phù hiệu, bảng ngọc và phụ trợ, bắt đầu từ build đề cử.`,
      `Build ${hero.name}: six items, enchantments, an arcana page and a talent, starting from the recommended builds.`,
    ),
    path,
    locale,
    // Nothing is put in yet, so the picture is the Build section's.
    card: { ...sectionCard("builds", locale), alt: heading },
    image: defaultImage(locale),
    noindex: true,
    breadcrumbs: crumbs(locale, sectionCrumb("builds", locale), { name: hero.name, path }),
  }
}

/** One hero between those that counter it and those it counters. Like the Build page it stays out of search for now. */
export function matchupMeta(hero: { code: string; name: string }, locale: string): PageMeta {
  const heading = pick(locale, `Khắc chế ${hero.name}`, `${hero.name} counters`)
  const path = matchupsPath(hero.code)
  return {
    title: titled(pick(locale, `${heading} — Liên Quân Mobile`, `${heading} — Arena of Valor`)),
    heading,
    description: pick(
      locale,
      `Tướng nào khắc chế ${hero.name}, ${hero.name} khắc chế ai, và lên đồ gì khi gặp ${hero.name}.`,
      `Who counters ${hero.name}, whom ${hero.name} counters, and what to build against ${hero.name}.`,
    ),
    path,
    locale,
    card: { ...sectionCard("matchups", locale), alt: heading },
    image: defaultImage(locale),
    noindex: true,
    breadcrumbs: crumbs(locale, sectionCrumb("matchups", locale), { name: hero.name, path }),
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
  contentLocale?: string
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
    contentLocale: mode.contentLocale,
    type: "article",
    image: mode.art
      ? { url: mode.art.url, width: mode.art.width, height: mode.art.height, alt: mode.name }
      : defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("modes", locale), { name: mode.name, path }),
  }
}

export interface MapMetaSource {
  code: string
  contentLocale?: string
  modeName: string
  name?: string | null
  /** The map's own words about itself, when it has them. */
  summary?: string | null
  /** The drawing the map is laid over; a link to the map previews it. */
  art?: { url: string; width?: number; height?: number } | null
}

/** The skins of a pass by name, each with the heroes that got it: the three rewards of a pass may share a name. */
function passSkinNames(skins: BattlePassMetaSource["skins"]) {
  const heroes = new Map<string, string[]>()
  for (const skin of skins) heroes.set(skin.name, [...(heroes.get(skin.name) ?? []), skin.heroName])
  return [...heroes].map(([name, wearers]) => `${name} (${wearers.join(", ")})`).join(", ")
}

/** One battle pass at its own address, shown with the artwork of its most valuable prize. */
export function battlePassMeta(pass: BattlePassMetaSource, locale: string): PageMeta {
  const name = pick(locale, `Sổ sứ mệnh ${pass.number}`, `Battle Pass ${pass.number}`)
  const ofTheGame = pick(locale, `Sổ sứ mệnh ${pass.number} Liên Quân`, `Arena of Valor Battle Pass ${pass.number}`)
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
    title: titled(themed(ofTheGame)),
    heading,
    description: clampDescription([pass.when && `${pass.when}.`, hero, held, rest].filter(Boolean).join(" ")),
    path,
    locale,
    contentLocale: pass.contentLocale,
    image: (pass.art && pageImage(pass.art.media, pass.art.alt)) ?? defaultImage(locale),
    breadcrumbs: crumbs(locale, sectionCrumb("battlePass", locale), { name: heading, path }),
  }
}

/** One mode's battlefield map; its tabs and chosen places share this address. */
export function mapMeta(map: MapMetaSource, locale: string): PageMeta {
  const section = pick(locale, ...SECTIONS.map.name)
  const name = map.name || section
  const heading = `${name} — ${map.modeName}`
  const path = `/map/${encodeURIComponent(map.code)}`
  return {
    title: titled(ofGame(`${name} ${map.modeName}`, section, locale)),
    heading,
    description: clampDescription(
      plainText(map.summary) ||
        pick(
          locale,
          `${name} chế độ ${map.modeName}: vị trí trụ, quái rừng, Caesar, Rồng, thời điểm xuất hiện, các đường và nhịp điệu trận đấu Liên Quân Mobile.`,
          `${name} of ${map.modeName}: where towers, jungle monsters, Caesar and the dragon stand, when they spawn, the lanes and the tempo of an Arena of Valor match.`,
        ),
    ),
    path,
    locale,
    contentLocale: map.contentLocale,
    image: map.art
      ? { url: map.art.url, width: map.art.width, height: map.art.height, alt: heading }
      : defaultImage(locale),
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
    title: titled(pick(locale, `${heading} — Cài đặt Liên Quân Mobile`, `${heading} — Arena of Valor settings`)),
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
    title: titled(pick(locale, `${heading} — Cài đặt Liên Quân Mobile`, `${heading} — Arena of Valor settings`)),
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

/**
 * The page of the patches on the game's test server, under the patch notes (ADR-052); `onTest` is the code of the patch
 * it opens with, whose picture previews it.
 */
export function testServerMeta(locale: string, onTest?: string): PageMeta {
  const heading = pick(locale, "Máy chủ thử nghiệm", "Test server")
  const path = `/updates/${TEST_SERVER_PAGE}`
  return {
    title: titled(pick(locale, `${heading} Liên Quân Mobile`, `Arena of Valor ${heading.toLowerCase()}`)),
    heading,
    description: pick(
      locale,
      "Thay đổi đang thử nghiệm của Liên Quân Mobile trước khi ra mắt: tướng, trang bị và video trải nghiệm.",
      "What the Arena of Valor test server is trying before release: heroes, equipment and gameplay videos.",
    ),
    path,
    locale,
    image: defaultImage(locale),
    card: onTest ? patchPicture(onTest, null, heading, locale) : undefined,
    breadcrumbs: crumbs(locale, sectionCrumb("updates", locale), { name: heading, path }),
  }
}

/** The picture the share service draws of a patch, or of one place in its notes, for the page's preview. */
export const patchPicture = (
  code: string,
  place: PatchPlace | null,
  alt: string,
  locale: string,
  stamp?: string,
): PageImage => ({
  url: patchCardPath(code, place, wikiPrefix(cardLocale(locale)), stamp),
  ...SHARE_CARD,
  alt,
})

/**
 * Patch notes are dated on the calendar of the Vietnamese market, whose players the Wiki writes for and whose day the
 * app shows by default (ADR-038), so every reader and every crawler sees the same day.
 */
const PATCH_MARKET = { region: "VN", timeZone: "Asia/Ho_Chi_Minh" } as const
const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/

function dayInZone(moment: string, timeZone: string) {
  const date = new Date(moment)
  if (Number.isNaN(date.getTime())) return null
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
      date,
    )
  } catch {
    return null
  }
}

/**
 * When a patch reached the Vietnamese market: the calendar day there, and the moment when the hour is known (else the
 * same day). Older answers without markets fall back to the patch's own moment, read on the same calendar.
 */
export function patchRelease(patch: Pick<PatchLike, "markets" | "effectiveAt">): { day: string; at: string } | null {
  const market = patch.markets?.find((candidate) => candidate.region === PATCH_MARKET.region)
  if (market?.effectiveOn && CALENDAR_DAY.test(market.effectiveOn))
    return { day: market.effectiveOn, at: market.effectiveOn }
  const moment = market?.effectiveAt || patch.effectiveAt
  if (!moment) return null
  if (CALENDAR_DAY.test(moment)) return { day: moment, at: moment }
  const day = dayInZone(moment, market?.timeZone || PATCH_MARKET.timeZone)
  return day ? { day, at: moment } : null
}

/** A calendar day as readers write it: 10/12/2026 in Vietnamese, December 10, 2026 in English. */
export function patchDayText(day: string, locale: string) {
  const [year, month, date] = day.split("-")
  const english = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })
  return pick(
    locale,
    `${date}/${month}/${year}`,
    english.format(Date.UTC(Number(year), Number(month) - 1, Number(date))),
  )
}

/** Titles that already carry their day, such as one ending in 30/10, keep their words: the day would only repeat. */
const DATED =
  /\b\d{4}-\d{1,2}-\d{1,2}\b|\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b|\b\d{1,2}[/-]\d{4}\b|\b(?:ngày|tháng)\s+\d{1,2}|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i
export const namesDay = (text: string) => DATED.test(text)

/**
 * A patch page; `art` is the picture its head is drawn over, the splash of the hero it changed most, when the caller
 * knows it. Without it the page previews the site's card.
 */
export function patchMeta(
  patch: PatchLike,
  locale: string,
  art?: { url: string; width?: number; height?: number } | null,
): PageMeta {
  const named = plainText(patch.title) || patch.code
  const release = patchRelease(patch)
  const day = release && patchDayText(release.day, locale)
  const heading = day && !namesDay(named) ? `${named} (${day})` : named
  // Without the line an imported patch keeps for its editors.
  const details = plainText(releaseSummary(patch.summary).text) || plainText(patch.description) || patch.told
  const path = `/updates/${encodeURIComponent(patch.code)}`
  const fallback = day
    ? pick(
        locale,
        `${named} — tướng, trang bị, phù hiệu, bảng ngọc và phụ trợ đã thay đổi.`,
        `${named} — the heroes, equipment, enchantments, arcana and talents that changed.`,
      )
    : pick(
        locale,
        `Ghi chú cập nhật ${patch.code} của Liên Quân Mobile: tướng, trang bị, phù hiệu, bảng ngọc và phụ trợ đã thay đổi. ${heading}.`,
        `Arena of Valor patch notes ${patch.code}: changed heroes, equipment, enchantments, arcana and talents. ${heading}.`,
      )
  const lead = day && pick(locale, `Cập nhật Liên Quân Mobile ngày ${day}: `, `Arena of Valor update of ${day}: `)
  return {
    title: titled(namesGame(heading) ? heading : `${heading} — ${gameName(locale)}`),
    heading,
    description: clampDescription(`${lead || ""}${details || fallback}`),
    path,
    locale,
    contentLocale: patch.actualLocale ?? "vi-VN",
    type: "article",
    image: art ? { url: art.url, width: art.width, height: art.height, alt: heading } : defaultImage(locale),
    card: patchPicture(patch.code, null, heading, locale),
    breadcrumbs: crumbs(locale, sectionCrumb("updates", locale), { name: heading, path }),
    published: release?.at ?? patch.effectiveAt,
  }
}
