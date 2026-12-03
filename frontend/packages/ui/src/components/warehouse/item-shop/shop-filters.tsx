import type { CSSProperties, ReactNode } from "react"
import { ImageOff, LayoutGrid } from "lucide-react"
import { itemCategoryTone } from "@aov/ui/components/item-category-icons"
import { cn } from "@aov/ui/lib/utils"
import { warehouseText, type WarehouseMetadata } from "@aov/ui/lib/warehouse-content"
import { Button } from "@aov/ui/components/button"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { useWarehouseText } from "../warehouse-view"
import { ItemCategoryIcon } from "../item-category-icon"
import type { Entry } from "./shop-geometry"

/**
 * The item groups as tabs, each with how many items it holds (of those a search leaves). The list adds a first tab
 * for every group at once; the board always shows one group.
 */
export function ShopCategoryTabs({
  categories,
  locale,
  category,
  searching,
  count,
  allTab,
  onCategory,
}: {
  categories: WarehouseMetadata[]
  locale: string
  /** The chosen group; empty for every group, when there is a tab for that. */
  category: string
  searching: boolean
  /** How many items a group holds, or, for null, all the groups together. */
  count: (code: string | null) => number
  /** Adds a first tab that shows every group, chosen when `category` is empty. */
  allTab?: boolean
  onCategory: (code: string) => void
}) {
  const t = useWarehouseText()
  function tab(code: string, label: ReactNode, tone?: string) {
    const total = count(code || null)
    const active = category === code
    return (
      <FilterTab
        key={code || "all"}
        active={active}
        count={total}
        title={
          searching
            ? t(`${total} món khớp tìm kiếm`, `${total} ${total === 1 ? "item matches" : "items match"} the search`)
            : undefined
        }
        // The chosen group is underlined in its own colour, or in the page's edge colour where it sets
        // --warehouse-edge (the Wiki draws every edge grey).
        style={{ "--tab-tone": tone ?? "var(--primary)" } as CSSProperties}
        className={cn(
          "[&_svg]:size-5",
          active && "shadow-[inset_0_-2px_0_var(--warehouse-edge,var(--tab-tone))]",
          searching && !total && !active && "opacity-50",
        )}
        onClick={() => onCategory(code)}
      >
        {label}
      </FilterTab>
    )
  }
  return (
    <FilterTabs label={t("Nhóm trang bị", "Item categories")}>
      {allTab &&
        tab(
          "",
          <>
            <LayoutGrid aria-hidden />
            {t("Tất cả", "All")}
          </>,
        )}
      {categories.map((group) =>
        tab(
          group.code,
          <>
            <ItemCategoryIcon category={group} />
            {warehouseText(group.translations, locale)?.name || group.code}
          </>,
          itemCategoryTone(group.code),
        ),
      )}
    </FilterTabs>
  )
}

/** The row above the board: the item categories with their counts, the items still without an icon and the branch. */
export function ShopFilters({
  items,
  categories,
  locale,
  category,
  matches,
  editable,
  missingIcons,
  variants,
  variant,
  toolbar,
  onCategory,
  onVariant,
  onSelect,
}: {
  items: Entry[]
  categories: WarehouseMetadata[]
  locale: string
  category: string
  matches: ReadonlySet<string> | null
  editable: boolean
  missingIcons: Entry[]
  variants: string[]
  variant: string
  /** A tool at the end of the row, such as a filter. */
  toolbar?: ReactNode
  onCategory: (code: string) => void
  onVariant: (variant: string) => void
  onSelect: (id: string) => void
}) {
  const t = useWarehouseText()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ShopCategoryTabs
        categories={categories}
        locale={locale}
        category={category}
        searching={!!matches}
        count={(code) =>
          items.filter(
            (item) =>
              (!matches || matches.has(item.id)) &&
              item.content.shopPositions.some((position) => position.categoryCode === code),
          ).length
        }
        onCategory={onCategory}
      />
      <span className="flex-1" />
      {toolbar}
      {editable && missingIcons.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 text-amber-700 dark:text-amber-300"
          title={t("Mở món đầu tiên chưa có biểu tượng", "Open the first item without an icon")}
          onClick={() => onSelect(missingIcons[0].id)}
        >
          <ImageOff className="size-4" />
          {missingIcons.length}{" "}
          {t("món thiếu biểu tượng", missingIcons.length === 1 ? "item without an icon" : "items without an icon")}
        </Button>
      )}
      {!!variants.length && (
        <select
          aria-label={t("Nhánh trang bị", "Item branch")}
          className="w-auto rounded-md border bg-background px-3 py-2 text-sm"
          value={variant}
          onChange={(event) => onVariant(event.target.value)}
        >
          <option value="">{t("Mọi nhánh", "All branches")}</option>
          {variants.map((v) => (
            <option key={v} value={v}>
              {items
                .map((item) => warehouseText(item.content.translations, locale)?.variantLabels?.[v])
                .find(Boolean) || v}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
