import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"

/** One entry of each catalog, as the Wiki addresses, the permissions and the videos call it. */
export const WIKI_KINDS = { items: "item", enchantments: "enchantment", arcana: "arcana", spells: "spell" } as const
export const VIDEO_KINDS = { items: "ITEM", enchantments: "ENCHANTMENT", arcana: "ARCANA", spells: "SPELL" } as const
export const ICON_TYPES = {
  items: "ITEM_ICON",
  enchantments: "ENCHANTMENT_ICON",
  arcana: "ARCANA_ICON",
  spells: "SPELL_ICON",
} as const

export const KIND_NAMES: Record<WarehouseKind, string> = {
  items: "trang bị",
  enchantments: "phù hiệu",
  arcana: "ngọc",
  spells: "phụ trợ",
}
