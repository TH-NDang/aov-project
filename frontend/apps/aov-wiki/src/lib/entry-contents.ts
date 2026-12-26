import { itemReaderContent } from "@aov/ui/lib/item-description"
import { localeText } from "@aov/ui/lib/locale-text"
import { referenceInputPlainText } from "@aov/ui/lib/reference-input-dom"
import { spellCooldownText, spellEffectLines } from "@aov/ui/lib/spell-text"
import {
  warehouseImage,
  warehouseName,
  warehouseStatLabel,
  warehouseStatValue,
  warehouseText,
  type WarehouseEntry,
  type WarehouseKind,
} from "./warehouse-types.ts"

/** One thing an entry does: what leads its line, when it has a name of its own, and what happens. */
export interface EntryEffect {
  lead?: string
  text: string
}

/** An item another one is built from. */
export interface EntryPart {
  id: string
  name: string
  image?: string
  quantity: number
}

/** What an entry of the armory gives and costs, ready to stand on a card. */
export interface EntryContents {
  /** The fixed stats, each with its signed amount. */
  stats: { label: string; amount: string }[]
  effects: EntryEffect[]
  price?: number
  /** What it is built from; empty for an entry that is bought whole or whose recipe is not confirmed. */
  parts: EntryPart[]
}

type Entry = WarehouseEntry & { kind: WarehouseKind }

/**
 * What an entry gives, read as its own page reads it: an item's stats and passives (ADR-033), an arcana's stats, and what
 * an enchantment or a talent does in the words of the game. An effect that has no name of its own, or the name of its
 * item, is led by how it works. Undefined when nothing is recorded, so a card can say what else is known.
 */
export function entryContents(
  entry: Entry,
  locale: string,
  itemOf: (id: string) => Entry | undefined = () => undefined,
): EntryContents | undefined {
  const { content } = entry
  const words = warehouseText(content.translations, locale)
  const say = localeText(locale)
  const plain = (text: string | null | undefined) => referenceInputPlainText(text ?? "").trim()
  const contents: EntryContents = { stats: [], effects: [], parts: [] }
  if (entry.kind === "items") {
    const reading = itemReaderContent(content, words && { ...words, description: plain(words.description) }, locale)
    contents.stats = reading.stats.map((stat) => ({
      label: stat.label,
      amount: warehouseStatValue({ key: "", value: stat.value, unit: stat.percent ? "%" : null }, locale),
    }))
    contents.effects = reading.passives.map(({ name, text, active }) => ({
      lead: name && name !== words?.name ? name : active ? say("Kích hoạt", "Active") : say("Nội tại", "Passive"),
      text: plain(text),
    }))
    contents.price = content.price ?? undefined
    contents.parts = (content.recipeStatus === "VERIFIED" ? (content.components ?? []) : []).flatMap(
      ({ itemId, quantity }) => {
        const part = itemOf(itemId)
        return part ? [{ id: itemId, name: warehouseName(part, locale), image: warehouseImage(part), quantity }] : []
      },
    )
  } else if (entry.kind === "spells") {
    const { cooldownSeconds: cooldown } = content
    if (cooldown)
      contents.stats = [{ label: say("Hồi chiêu", "Cooldown"), amount: spellCooldownText(cooldown, locale) }]
    contents.effects = spellEffectLines(plain(words?.description), {
      ...content,
      cooldownSeconds: cooldown ?? null,
    }).map((text) => ({ text }))
  } else {
    contents.stats = (content.stats ?? []).map((stat) => ({
      label: warehouseStatLabel(stat.key, words, locale),
      amount: warehouseStatValue(stat, locale),
    }))
    // An arcana's description repeats its stats.
    const said = contents.stats.length ? "" : plain(words?.description)
    contents.effects = [
      ...said.split("\n").map((text) => ({ text: text.trim() })),
      ...(words?.effects ?? []).map(({ name, description }) => ({ lead: name || undefined, text: plain(description) })),
    ].filter(({ text }) => text)
  }
  if (!contents.stats.length && !contents.effects.length) {
    const summary = plain(words?.summary)
    if (!summary) return undefined
    contents.effects = [{ text: summary }]
  }
  return contents
}

/** The same as words alone, for a place that has no room for a card. */
export function contentsWords({ stats, effects }: EntryContents) {
  const given = stats.map(({ label, amount }) => `${amount} ${label}`).join(", ")
  const done = effects.map(({ lead, text }) => (lead ? `${lead}: ${text}` : text))
  return [given && done.length ? `${given}.` : given, ...done].filter(Boolean).join(" ")
}
