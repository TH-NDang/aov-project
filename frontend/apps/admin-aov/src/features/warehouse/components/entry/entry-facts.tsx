import { ItemPrice } from "@aov/ui/components/warehouse/item-price"
import { MetaFacts, type MetaFact } from "@aov/ui/components/meta-facts"
import { enchantmentUseFacts } from "@aov/ui/lib/enchantment-use"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import {
  warehouseText,
  type ArcanaContent,
  type EnchantmentContent,
  type ItemContent,
  type SpellContent,
  type WarehouseContent,
  type WarehouseKind,
} from "@aov/ui/lib/warehouse-content"
import type { WarehouseMetadata } from "../../model/warehouse-types"
import { ItemCategoryIcon } from "../items/item-category-view"

const TIERS = ["I", "II", "III"]
const COLORS = { RED: "Đỏ", PURPLE: "Tím", GREEN: "Xanh" }
const AVAILABILITY = { AVAILABLE: "Đang có", REMOVED: "Đã gỡ", UNKNOWN: "Chưa xác định" }
const vietnamese = (vi: string) => vi

/** What sets an entry apart at a glance, under its name: where the shop files it, its tier, what it costs or how it is used. */
export function EntryFacts({
  kind,
  content,
  metadata,
  locale,
}: {
  kind: WarehouseKind
  content: WarehouseContent
  metadata: readonly WarehouseMetadata[]
  locale: string
}) {
  const nameOf = (group?: WarehouseMetadata) => group && (warehouseText(group.translations, locale)?.name || group.code)
  return <MetaFacts look="pairs" facts={facts(kind, content, metadata, nameOf)} />
}

function facts(
  kind: WarehouseKind,
  content: WarehouseContent,
  metadata: readonly WarehouseMetadata[],
  nameOf: (group?: WarehouseMetadata) => string | undefined,
): (MetaFact | false)[] {
  if (kind === "items") {
    const { categoryCode, tier, price } = content as ItemContent
    const group = metadata.find((entry) => entry.code === categoryCode)
    return [
      {
        key: "group",
        label: "Nhóm",
        value: (
          <span className="inline-flex items-center gap-1.5">
            {group && <ItemCategoryIcon category={group} />}
            {nameOf(group) ?? categoryCode ?? "Chưa xếp"}
          </span>
        ),
      },
      { key: "tier", label: "Cấp", value: tier ?? "Chưa rõ" },
      { key: "price", label: "Giá", value: price == null ? "Chưa rõ" : <ItemPrice amount={price} /> },
    ]
  }
  if (kind === "enchantments") {
    const enchantment = content as EnchantmentContent
    const branch = metadata.find((entry) => entry.code === enchantment.branchCode)
    return [
      { key: "branch", label: "Hệ", value: (nameOf(branch) ?? enchantment.branchCode) || "Chưa chọn" },
      { key: "tier", label: "Cấp", value: TIERS[enchantment.tier - 1] ?? enchantment.tier },
      { key: "position", label: "Vị trí", value: enchantment.position == null ? "Chưa xếp" : enchantment.position + 1 },
      ...enchantmentUseFacts(enchantment, vietnamese),
    ]
  }
  if (kind === "arcana") {
    const { color, tier } = content as ArcanaContent
    return [
      { key: "color", label: "Màu", value: COLORS[color] },
      { key: "tier", label: "Bậc", value: TIERS[tier - 1] ?? tier },
    ]
  }
  const spell = content as SpellContent
  const seconds = (value: number) => `${formatGameNumber(value)} giây`
  return [
    {
      key: "cooldown",
      label: "Hồi chiêu",
      value: spell.cooldownSeconds == null ? "Chưa rõ" : seconds(spell.cooldownSeconds),
    },
    { key: "availability", label: "Khả dụng", value: AVAILABILITY[spell.availability] },
    spell.maxCharges != null && { key: "charges", label: "Tích trữ", value: spell.maxCharges },
    spell.chargeRechargeSeconds != null && {
      key: "recharge",
      label: "Mỗi lần tích",
      value: seconds(spell.chargeRechargeSeconds),
    },
    spell.legacy && { key: "legacy", label: "Phân loại", value: "Phụ trợ cũ" },
  ]
}
