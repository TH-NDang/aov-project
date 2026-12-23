import type { WarehouseMetadata } from "./warehouse-types"
import type {
  ItemContent,
  WarehouseContent,
  WarehouseKind,
  WarehouseStat,
  SpellContent,
} from "@aov/ui/lib/warehouse-content"
import type { EnchantmentUse } from "@aov/ui/lib/enchantment-use"

export type SecondaryKind = "arcana" | "spells" | "enchantments"

export interface SecondaryContent extends WarehouseContent, Omit<EnchantmentUse, "cooldownSeconds"> {
  color?: "RED" | "PURPLE" | "GREEN"
  tier?: number
  stats?: WarehouseStat[]
  branchCode?: string
  position?: number | null
  cooldownSeconds?: number | null
  unlockType?: "ACCOUNT_CREATION" | "LEVEL" | "UNKNOWN"
  unlockLevel?: number | null
  chargeRechargeSeconds?: number | null
  maxCharges?: number | null
  defaultStateKey?: string | null
  referenceImages?: { assetId: string; notes: string | null }[]
  availability?: "AVAILABLE" | "REMOVED" | "UNKNOWN"
  legacy?: boolean
  displayOrder?: number
  states?: SpellContent["states"]
}

export type SecondaryBranch = WarehouseMetadata

/** What a new entry starts from: its name, and nothing claimed about the rest. */
export function newContent(kind: WarehouseKind, locale: string, name: string): SecondaryContent | ItemContent {
  const shared = {
    iconAssetId: null,
    notes: null,
    translations: [{ locale, name, summary: null, description: null }],
  }
  if (kind === "items")
    return {
      ...shared,
      tier: null,
      price: null,
      categoryCode: null,
      shopPositions: [],
      recipeStatus: "UNKNOWN",
      components: [],
      stats: [],
    }
  if (kind === "arcana") return { ...shared, color: "RED", tier: 3, stats: [] }
  if (kind === "enchantments")
    return {
      ...shared,
      branchCode: "",
      tier: 1,
      position: 0,
      activation: "UNKNOWN",
      cooldownSeconds: null,
      cooldownMaxSeconds: null,
      maxUses: null,
      availableFromSeconds: null,
      availableUntilSeconds: null,
    }
  return {
    ...shared,
    cooldownSeconds: null,
    unlockType: "UNKNOWN",
    unlockLevel: null,
    chargeRechargeSeconds: null,
    maxCharges: null,
    defaultStateKey: null,
    referenceImages: [],
    availability: "UNKNOWN",
    legacy: false,
    displayOrder: 0,
    states: [],
  }
}
