import { formatGameNumber } from "@aov/ui/lib/game-number"
import { itemStatDefinitionByCode } from "@aov/ui/lib/item-description"
import type {
  ArcanaContent,
  EnchantmentContent,
  ItemContent,
  SpellContent,
  WarehouseContent,
  WarehouseKind,
  WarehouseStat,
} from "@aov/ui/lib/warehouse-content"
import { languageChanges, type TextChange } from "./warehouse-draft-diff"

/** One figure of an entry in two of its versions; null in the one that does not have it. */
export interface FigureChange {
  label: string
  live: string | null
  coming: string | null
}

const seconds = (value: number | null | undefined) => (value == null ? null : `${formatGameNumber(value)} giây`)
const count = (value: number | null | undefined) => (value == null ? null : formatGameNumber(value))

const stats = (list: readonly WarehouseStat[]) =>
  list.map(({ key, value, unit }): [string, string] => [
    itemStatDefinitionByCode(key)?.vi ?? key,
    `${formatGameNumber(value)}${unit === "%" || unit === "PERCENT" ? "%" : ""}`,
  ])

/** What the entry reads in the game as figures, each under the name the game gives it. */
function figures(
  kind: WarehouseKind,
  content: WarehouseContent,
  nameOf: (itemId: string) => string,
): Map<string, string> {
  const rows: [string, string | null][] = []
  if (kind === "items") {
    const { price, components, stats: own } = content as ItemContent
    const recipe = components.flatMap(({ itemId, quantity }) => Array<string>(quantity).fill(nameOf(itemId)))
    rows.push(["Giá", count(price)], ...stats(own), ["Công thức", recipe.sort().join(" + ") || null])
  }
  if (kind === "arcana") rows.push(...stats((content as ArcanaContent).stats))
  if (kind === "enchantments") {
    const use = content as EnchantmentContent
    rows.push(
      ["Hồi chiêu", seconds(use.cooldownSeconds)],
      ["Hồi chiêu tối đa", seconds(use.cooldownMaxSeconds)],
      ["Số lần dùng", count(use.maxUses)],
      ["Dùng được từ", seconds(use.availableFromSeconds)],
      ["Dùng được đến", seconds(use.availableUntilSeconds)],
    )
  }
  if (kind === "spells") {
    const use = content as SpellContent
    rows.push(
      ["Hồi chiêu", seconds(use.cooldownSeconds)],
      ["Hồi mỗi lần tích", seconds(use.chargeRechargeSeconds)],
      ["Số lần tích trữ", count(use.maxCharges)],
      ["Cấp mở khóa", count(use.unlockLevel)],
    )
  }
  return new Map(rows.filter((row): row is [string, string] => row[1] !== null))
}

/** The figures two versions of an entry differ in; for an entry only one of them has, all of its figures. */
export function figureChanges(
  kind: WarehouseKind,
  live: WarehouseContent | undefined,
  coming: WarehouseContent | undefined,
  nameOf: (itemId: string) => string,
): FigureChange[] {
  const before = live ? figures(kind, live, nameOf) : new Map<string, string>()
  const after = coming ? figures(kind, coming, nameOf) : new Map<string, string>()
  return [...new Set([...before.keys(), ...after.keys()])]
    .map((label) => ({ label, live: before.get(label) ?? null, coming: after.get(label) ?? null }))
    .filter((row) => row.live !== row.coming)
}

/** The lines of an item's text that repeat its stats, such as "+150 Ability Power". */
const STAT_LINE = /^\s*\+\s*\d.*$\n?/gm
const withoutStats = (text: string | null) => text?.replace(STAT_LINE, "").trim() || null
/** Two texts that differ in their line breaks alone read the same. */
const spaced = (text: string | null) => text?.replace(/\s+/g, " ")

/** The texts two versions differ in, in the language they are read in, without the stats a text repeats. */
export function wordChanges(
  kind: WarehouseKind,
  live: WarehouseContent,
  coming: WarehouseContent,
  locale: string,
): TextChange[] {
  // The text of an arcana is its stats and nothing else.
  if (kind === "arcana") return []
  const change = languageChanges(live as never, coming as never, locale).find((language) => language.locale === locale)
  return (change?.fields ?? [])
    .map((field) => ({ ...field, before: withoutStats(field.before), after: withoutStats(field.after) }))
    .filter((field) => spaced(field.before) !== spaced(field.after))
}
