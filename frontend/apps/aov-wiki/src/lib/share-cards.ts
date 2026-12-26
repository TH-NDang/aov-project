/**
 * The pictures the share service draws for link previews (ADR-066, ADR-067) and the addresses that name them. The
 * static pages and the app write those addresses into the page's head; the service reads the same descriptions here to
 * draw them, so a page and its picture cannot tell an entry apart.
 */
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { itemReaderContent } from "@aov/ui/lib/item-description"
import { isVietnameseLocale, localeText } from "@aov/ui/lib/locale-text"
import { productName } from "@aov/ui/lib/product-names"
import { warehouseText } from "@aov/ui/lib/warehouse-content"
import { placeSearch, type PatchPlace } from "./patch-address.ts"
import { WAREHOUSE_TABS } from "./wiki-catalog.ts"
import { WIKI_LOGO } from "./wiki-logo.ts"

/** The 1.91:1 that every app shows as a large card. */
export const SHARE_CARD = { width: 1200, height: 630, type: "image/jpeg" } as const

/**
 * The site's own card, for pages without a picture of their own, in Vietnamese and in English: its words are part of
 * the picture. `pnpm build` draws both from the site's name and logo (scripts/site-cards.mts).
 */
export const SITE_CARD_FILES = ["/images/og-default.jpg", "/images/og-default-en.jpg"] as const

/**
 * The language a page's pictures are drawn in. The font of the cards has neither Chinese nor Thai letters, so the
 * languages of a phrasebook show the English picture.
 */
export const cardLocale = (locale: string) => (isVietnameseLocale(locale) ? "vi-VN" : "en-US")

/** What every drawn card shows of the site. It is part of each card's stamp, so a new name or logo renews them all. */
const CARD_BRAND = [productName("wiki"), WIKI_LOGO.large]

/** Where the pictures of the patch notes are drawn (ADR-087): `/share/patch/vi/2026-11-17.jpg?hero=dyadia&v=…`. */
export const PATCH_CARD_PATH = "/share/patch"

/** The address of the picture of a patch, or of a place in its notes; without a stamp it is kept for a few minutes. */
export function patchCardPath(code: string, place: PatchPlace | null, prefix: string, stamp?: string) {
  const query = new URLSearchParams(placeSearch(place))
  if (stamp) query.set("v", stamp)
  return `${PATCH_CARD_PATH}/${prefix}/${encodeURIComponent(code)}.jpg${query.size ? `?${query}` : ""}`
}

/** Where an armory entry's picture is drawn: `/share/entry/items/vi/kiem-truy-hon.jpg?v=…`. */
export const ENTRY_CARD_PATH = "/share/entry"

export type EntryTab = (typeof WAREHOUSE_TABS)[number]

/** An armory entry as the public API answers it, with what its card can show. */
export interface EntryCardSource {
  code: string
  content: {
    iconAssetId: string | null
    translations: readonly {
      locale: string
      name: string
      summary?: string | null
      description?: string | null
      statLabels?: Record<string, string>
    }[]
    stats?: readonly { key: string; value: number; unit: string | null }[]
    cooldownSeconds?: number | null
  }
  media?: Record<string, { currentVersion?: { url: string } | null } | null | undefined> | null
}

/** What an entry's card shows: its picture, the armory part it belongs to, its name, then a few lines. */
export interface EntryCard {
  tab: EntryTab
  code: string
  name: string
  part: string
  icon?: string
  /** Its fixed stats, or its cooldown; at most four. */
  lines: string[]
  /** Its effect in words, for an entry with no stats to list. */
  summary?: string
}

const PARTS: Record<EntryTab, readonly [string, string]> = {
  items: ["Trang bị", "Item"],
  enchantments: ["Phù hiệu", "Enchantment"],
  arcana: ["Ngọc", "Arcana"],
  spells: ["Phụ trợ", "Talent"],
}

const MOST_LINES = 4

export const isEntryTab = (value: string): value is EntryTab => WAREHOUSE_TABS.some((tab) => tab === value)

const plain = (value: string | null | undefined) =>
  (value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim() || undefined

/** Reads an entry as its card shows it, in the page's language. */
export function entryCard(tab: EntryTab, entry: EntryCardSource, locale: string): EntryCard {
  const text = warehouseText(entry.content.translations, locale)
  const words = localeText(locale)
  const iconId = entry.content.iconAssetId
  const stat = (value: number, percent: boolean, label: string) =>
    `${value < 0 ? "−" : "+"}${formatGameNumber(Math.abs(value))}${percent ? "%" : ""} ${label}`
  const stats =
    tab === "items"
      ? itemReaderContent({ stats: entry.content.stats?.map((row) => ({ ...row })) }, text, locale).stats.map((row) =>
          stat(row.value, row.percent, row.label),
        )
      : tab === "arcana"
        ? (entry.content.stats ?? []).map((row) =>
            stat(row.value, row.unit === "%" || row.unit === "PERCENT", text?.statLabels?.[row.key] || row.key),
          )
        : []
  // An enchantment or a talent is its effect, which its description tells; a talent's cooldown is part of that text.
  const said = tab === "enchantments" || tab === "spells"
  const summary = said
    ? (plain(text?.description) ?? plain(text?.summary))
    : stats.length
      ? undefined
      : (plain(text?.summary) ?? plain(text?.description))
  const cooldown = entry.content.cooldownSeconds
  const lines =
    tab === "spells" && cooldown && !summary
      ? [words(`Hồi chiêu: ${formatGameNumber(cooldown)} giây`, `Cooldown: ${formatGameNumber(cooldown)} seconds`)]
      : stats.slice(0, MOST_LINES)
  return {
    tab,
    code: entry.code,
    name: text?.name || entry.code,
    part: words(...PARTS[tab]),
    icon: (iconId && entry.media?.[iconId]?.currentVersion?.url) || undefined,
    lines,
    ...(summary ? { summary } : {}),
  }
}

/**
 * A short mark of what a card shows. Apps keep a preview's picture by its address, so the address changes with the
 * picture: a new icon, name or stat gives the page a new picture to fetch.
 */
export function cardStamp(value: unknown) {
  let hash = 0x811c9dc5
  for (const char of JSON.stringify(value)) {
    hash ^= char.codePointAt(0)!
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(36)
}

/** The stamp of a drawn card: what it shows of its subject and of the site. */
export const drawnStamp = (card: unknown) => cardStamp([card, CARD_BRAND])

export const entryCardStamp = (card: EntryCard) => drawnStamp(card)

/** The address of an entry's card, for a language named by the prefix of its addresses (`vi`). */
export function entryCardPath(card: EntryCard, prefix: string) {
  return `${ENTRY_CARD_PATH}/${card.tab}/${prefix}/${encodeURIComponent(card.code)}.jpg?v=${entryCardStamp(card)}`
}

/** Where a section's picture is drawn: `/share/section/arcana/vi.jpg?v=…`. */
export const SECTION_CARD_PATH = "/share/section"

/**
 * The drawing of the sections' cards, with the line each card says; a new one renews every section page's picture.
 * What a card shows of the catalog changes its picture but not its address: an overview need not be fetched again for
 * each new entry, and a page names its card without reading the catalog.
 */
const SECTION_CARD_LOOK = 3

/** The stamp of a section's card: its section, its name in the card's language, its drawing and the site. */
export const sectionCardStamp = (key: string, name: string) => cardStamp([key, name, SECTION_CARD_LOOK, CARD_BRAND])

/** The address of a section's card, for a language named by the prefix of its addresses (`vi`). */
export const sectionCardPath = (key: string, name: string, prefix: string) =>
  `${SECTION_CARD_PATH}/${key}/${prefix}.jpg?v=${sectionCardStamp(key, name)}`
