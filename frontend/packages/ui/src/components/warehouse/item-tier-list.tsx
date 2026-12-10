import { useMemo, type ReactNode } from "react"
import { Badge } from "@aov/ui/components/badge"
import { itemCardStats, itemReaderContent } from "@aov/ui/lib/item-description"
import { itemMatchesCategory, warehouseItemLayout } from "@aov/ui/lib/item-layout"
import { cn } from "@aov/ui/lib/utils"
import { warehouseName, warehouseText, type WarehouseMetadata } from "@aov/ui/lib/warehouse-content"
import { ItemStatChips } from "./item-facts"
import { ItemPrice } from "./item-price"
import { ItemIcon } from "./item-shop/graph-card"
import type { Entry } from "./item-shop/shop-geometry"
import { ShopCategoryTabs } from "./item-shop/shop-filters"
import { cardChangeKinds, useWarehouseText, WarehouseBadges as CatalogChangeBadges } from "./warehouse-view"

const ROMAN_TIERS = ["I", "II", "III"]

/** The order the list reads in, as on the Wiki: the highest tier first, then the dearest item, then by name. */
function compareItems(locale: string) {
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  return (a: Entry, b: Entry) =>
    (b.content.tier ?? 0) - (a.content.tier ?? 0) ||
    (b.content.price ?? -1) - (a.content.price ?? -1) ||
    compare(warehouseName(a, locale), warehouseName(b, locale))
}

/** The tier as gold pips over grey ones, as the Wiki heads each tier of its list. */
function TierPips({ tier }: { tier: number }) {
  return (
    <span className="inline-flex shrink-0 gap-0.5" aria-hidden="true">
      {ROMAN_TIERS.map((_, index) => (
        <i
          key={index}
          className={cn("size-1.5 rounded-full", index < tier ? "bg-(--aov-game-gold)" : "bg-foreground/15")}
        />
      ))}
    </span>
  )
}

/** One item as the Wiki lists it: the picture, the name over what it is for and its main stats, the price aside. */
function ItemRow({
  item,
  locale,
  selected,
  onOpen,
}: {
  item: Entry
  locale: string
  selected: boolean
  onOpen: () => void
}) {
  const t = useWarehouseText()
  const name = warehouseName(item, locale)
  const text = warehouseText(item.content.translations, locale)
  const summary = text?.summary?.trim()
  const stats = useMemo(
    () => itemCardStats(itemReaderContent(item.content, text, locale)),
    [item.content, text, locale],
  )
  const changeKinds = cardChangeKinds(item.changeKinds)
  const marks = [
    item.revision.state === "DRAFT" && t("Nháp", "Draft"),
    item.revision.state === "DRAFT" &&
      !item.revision.effectiveFromPatchVariantId &&
      t("Chưa gắn patch", "No patch yet"),
    item.revision.state === "PUBLISHED" &&
      !item.revision.effectiveFromPatchVariantId &&
      t("Chưa rõ patch", "Patch unknown"),
  ].filter((mark): mark is string => !!mark)
  return (
    <button
      type="button"
      data-item-row={item.id}
      aria-current={selected || undefined}
      aria-label={`${t("Xem", "View")} ${name}`}
      onClick={onOpen}
      className={cn(
        "flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border border-border/60 bg-card px-3 py-2.5 text-left transition-colors outline-none hover:border-primary/40 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring",
        selected && "border-primary/50 bg-primary/10 hover:bg-primary/10",
      )}
    >
      {/* A finished item's picture has a light ring, as on the board. */}
      <span className={cn("shrink-0 rounded-lg", item.content.tier === 3 && "ring-1 ring-foreground/20")}>
        <ItemIcon item={item} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <strong className="text-sm leading-5 font-semibold break-words text-foreground">{name}</strong>
        {summary && <span className="text-xs leading-4 text-muted-foreground">{summary}</span>}
        <ItemStatChips stats={stats} className="mt-0.5 text-foreground/80" />
        {(marks.length > 0 || changeKinds.length > 0) && (
          <span className="mt-1 flex flex-wrap items-center gap-1">
            {marks.map((mark) => (
              <Badge key={mark} variant="outline" className="px-1.5 py-0 text-xs leading-4">
                {mark}
              </Badge>
            ))}
            {changeKinds.length > 0 && <CatalogChangeBadges kinds={changeKinds} compact />}
          </span>
        )}
      </span>
      <span className="inline-flex shrink-0 items-center rounded-full bg-[color-mix(in_srgb,var(--aov-game-gold)_12%,transparent)] px-2 py-px text-xs">
        <ItemPrice amount={item.content.price} />
      </span>
    </button>
  )
}

/**
 * The items as the Wiki lists them on a phone: the groups as tabs (all of them at once by default), then a section
 * per tier, highest first, of rows that open the item. One row a line on a phone, two or three abreast with room.
 */
export function ItemTierList({
  items,
  categories,
  locale,
  category,
  onCategory,
  matches = null,
  selectedId,
  onSelect,
  toolbar,
}: {
  items: Entry[]
  categories: WarehouseMetadata[]
  locale: string
  /** The group shown; empty for every group. */
  category: string
  onCategory: (code: string) => void
  /** Items a search or filter leaves; null when nothing narrows the list. */
  matches?: ReadonlySet<string> | null
  selectedId: string | null
  onSelect: (id: string) => void
  /** Tools at the end of the tab row, such as a filter or the switch to the board. */
  toolbar?: ReactNode
}) {
  const t = useWarehouseText()
  const left = useMemo(() => (matches ? items.filter((item) => matches.has(item.id)) : items), [items, matches])
  const sections = useMemo(() => {
    const listed = left.filter((item) => !category || itemMatchesCategory(item, category)).sort(compareItems(locale))
    return warehouseItemLayout(listed, "").reverse()
  }, [left, category, locale])
  return (
    <section className="@container/items min-w-0 space-y-4" aria-label={t("Danh sách trang bị", "Item list")}>
      <div className="flex flex-wrap items-center gap-2">
        <ShopCategoryTabs
          categories={categories}
          locale={locale}
          category={category}
          searching={!!matches}
          count={(code) => (code ? left.filter((item) => itemMatchesCategory(item, code)).length : left.length)}
          allTab
          onCategory={onCategory}
        />
        <span className="flex-1" />
        {toolbar}
      </div>
      {sections.map((section) => {
        const title = section.value
          ? `${t("Cấp", "Tier")} ${ROMAN_TIERS[section.value - 1] ?? section.value}`
          : t("Chưa phân cấp", "Tier not assigned")
        return (
          <section key={section.key} aria-label={title} data-tier={section.value || undefined} className="space-y-2">
            <h2 className="flex items-center gap-2.5 border-b pb-2 type-section-title">
              {section.value > 0 && <TierPips tier={section.value} />}
              {title}
              <span className="text-xs font-normal text-muted-foreground tabular-nums">{section.entries.length}</span>
            </h2>
            <div className="grid grid-cols-1 gap-2 @min-[680px]/items:grid-cols-2 @min-[1040px]/items:grid-cols-3">
              {section.entries.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  locale={locale}
                  selected={item.id === selectedId}
                  onOpen={() => onSelect(item.id)}
                />
              ))}
            </div>
          </section>
        )
      })}
      {!sections.length && items.length > 0 && (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          {t("Không có trang bị nào khớp.", "No items match.")}
        </p>
      )}
    </section>
  )
}
