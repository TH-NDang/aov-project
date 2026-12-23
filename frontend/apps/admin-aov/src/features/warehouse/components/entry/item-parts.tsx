import { Plus, Sparkles, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { ItemGrantedStatList, ItemStatList } from "@aov/ui/components/warehouse/item-facts"
import { ITEM_STATS, itemReaderContent, itemStatsFromDescription } from "@aov/ui/lib/item-description"
import { warehouseText, type ItemContent } from "@aov/ui/lib/warehouse-content"
import { NativeSelect } from "@/components/native-select"
import { Field } from "../../../publishing/components/editing/fields"
import type { ArmoryEntry } from "../../model/armory-list"
import { shopColumns } from "../../model/item-shop-position"
import type { WarehouseMetadata } from "../../model/warehouse-types"
import { ItemCategorySelect } from "../items/item-category-icon"
import { ItemCategoryIcon } from "../items/item-category-view"
import { ItemEffectsEditor } from "../items/item-effects-editor"
import { ItemRowPicker } from "../items/item-row-picker"
import { WarehouseStatsEditor } from "./warehouse-stats-editor"

interface ItemFormProps {
  content: ItemContent
  onChange: (patch: Partial<ItemContent>) => void
  locale: string
}

export function ItemDetailsForm({
  content,
  onChange,
  locale,
  categories,
}: ItemFormProps & { categories: WarehouseMetadata[] }) {
  return (
    <div className="grid gap-3 @min-[34rem]:grid-cols-3">
      <ItemCategorySelect
        label="Nhóm chính"
        categories={categories}
        locale={locale}
        value={content.categoryCode}
        allowEmpty
        onChange={(code) => onChange({ categoryCode: code || null })}
      />
      <label className="grid gap-1.5 text-sm">
        Cấp
        <NativeSelect
          className="w-full"
          value={content.tier ?? ""}
          onChange={(event) => onChange({ tier: event.target.value ? Number(event.target.value) : null })}
        >
          <option value="">Chưa xác định</option>
          {[1, 2, 3].map((tier) => (
            <option key={tier} value={tier}>
              Cấp {tier}
            </option>
          ))}
        </NativeSelect>
      </label>
      <Field
        label="Giá (vàng)"
        type="number"
        min="0"
        value={content.price ?? ""}
        onChange={(price) => onChange({ price: price === "" ? null : Number(price) })}
      />
    </div>
  )
}

export function ItemStatsView({
  content,
  before,
  locale,
}: Omit<ItemFormProps, "onChange"> & {
  /** The version compared with. */
  before?: ItemContent
}) {
  const reading = itemReaderContent(content, warehouseText(content.translations, locale))
  const earlier = before && itemReaderContent(before, warehouseText(before.translations, locale)).stats
  return (
    <div className="space-y-2">
      {reading.stats.length || earlier?.length ? (
        <ItemStatList stats={reading.stats} before={earlier} locale={locale} />
      ) : (
        <p className="type-meta">Chưa có chỉ số.</p>
      )}
      <ItemGrantedStatList granted={reading.granted} locale={locale} />
      {!content.stats.length && reading.stats.length > 0 && (
        <p className="type-meta">Đang đọc từ mô tả, chưa lưu thành chỉ số riêng.</p>
      )}
    </div>
  )
}

export function ItemStatsForm({ content, onChange, locale, items }: ItemFormProps & { items: ArmoryEntry<"items">[] }) {
  const described = itemStatsFromDescription(warehouseText(content.translations, locale)?.description)
  return (
    <div className="space-y-5">
      {!content.stats.length && described.length > 0 && (
        <Button type="button" size="sm" variant="secondary" onClick={() => onChange({ stats: described })}>
          <Sparkles />
          Điền {described.length} chỉ số từ mô tả
        </Button>
      )}
      <WarehouseStatsEditor
        stats={content.stats}
        catalog={items}
        locale={locale}
        onChange={(stats) => onChange({ stats })}
        knownStats={ITEM_STATS.map((stat) => ({ key: stat.code, label: stat.vi }))}
      />
      <ItemEffectsEditor
        effects={content.effects ?? []}
        description={warehouseText(content.translations, "vi-VN")?.description}
        onChange={(effects) => onChange({ effects })}
      />
    </div>
  )
}

const groupName = (categories: WarehouseMetadata[], code: string, locale: string) =>
  warehouseText(categories.find((group) => group.code === code)?.translations ?? [], locale)?.name || code

export function ItemPositionsView({
  content,
  categories,
  locale,
}: Omit<ItemFormProps, "onChange"> & { categories: WarehouseMetadata[] }) {
  const text = warehouseText(content.translations, locale)
  if (!content.shopPositions.length) return <p className="type-meta">Chưa xếp vị trí.</p>
  return (
    <ul className="grid gap-2">
      {content.shopPositions.map(({ categoryCode, column, row, variant }, index) => (
        <li key={index} className="type-body flex flex-wrap items-center gap-2">
          <ItemCategoryIcon category={categories.find((group) => group.code === categoryCode)} />
          <span>{groupName(categories, categoryCode, locale) || "Chưa xếp nhóm"}</span>
          <MetaFacts
            look="chips"
            facts={[
              { key: "column", value: column === null ? "Chưa xếp cột" : `Cột ${column + 1}` },
              { key: "row", value: row === null ? "Chưa xếp hàng" : `Hàng ${row + 1}` },
              variant && { key: "variant", value: text?.variantLabels?.[variant] || variant },
            ]}
          />
        </li>
      ))}
    </ul>
  )
}

/** Where the item stands on the shop board, for each group that shows it. */
export function ItemPositionsForm({
  entry,
  content,
  onChange,
  locale,
  categories,
  items,
}: ItemFormProps & { entry: ArmoryEntry<"items">; categories: WarehouseMetadata[]; items: ArmoryEntry<"items">[] }) {
  const { shopPositions } = content
  const change = (index: number, patch: Partial<ItemContent["shopPositions"][number]>) =>
    onChange({
      shopPositions: shopPositions.map((position, i) => (i === index ? { ...position, ...patch } : position)),
    })
  return (
    <div className="space-y-4">
      {shopPositions.map((position, index) => (
        <div key={index} className="are-position">
          <ItemCategorySelect
            label={`Nhóm vị trí ${index + 1}`}
            categories={categories}
            locale={locale}
            value={position.categoryCode}
            onChange={(categoryCode) => change(index, { categoryCode })}
          />
          <label className="type-label grid gap-1">
            Cột
            <NativeSelect
              className="w-full"
              aria-label={`Cột vị trí ${index + 1}`}
              value={position.column ?? ""}
              onChange={(event) =>
                change(index, { column: event.target.value === "" ? null : Number(event.target.value) })
              }
            >
              <option value="">Chọn cột</option>
              {shopColumns(items, position.column).map((column) => (
                <option key={column} value={column}>
                  Cột {column + 1}
                </option>
              ))}
            </NativeSelect>
          </label>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Xóa vị trí ${index + 1}`}
            onClick={() => onChange({ shopPositions: shopPositions.filter((_, i) => i !== index) })}
          >
            <Trash2 className="size-4" />
          </Button>
          <ItemRowPicker
            entry={{ ...entry, content }}
            items={items}
            positionIndex={index}
            locale={locale}
            contextLabel={groupName(categories, position.categoryCode, locale)}
            disabled={false}
            onChange={(row) => change(index, { row })}
          />
          <div className="col-span-full">
            <Field
              label="Nhánh (nếu có)"
              value={position.variant ?? ""}
              onChange={(variant) => change(index, { variant: variant || null })}
            />
          </div>
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() =>
          onChange({
            shopPositions: [
              ...shopPositions,
              {
                categoryCode: content.categoryCode ?? categories[0]?.code ?? "",
                row: null,
                column: null,
                variant: null,
              },
            ],
          })
        }
      >
        <Plus /> Thêm vị trí
      </Button>
    </div>
  )
}
