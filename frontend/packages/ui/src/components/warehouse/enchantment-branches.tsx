import { useWarehouseText } from "./warehouse-view"
import { cardChangeKinds, WarehouseBadges as CatalogChangeBadges } from "./warehouse-view"
import type { CSSProperties } from "react"
import { Pencil } from "lucide-react"
import { Badge } from "@aov/ui/components/badge"
import { Button } from "@aov/ui/components/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"
import { cn } from "@aov/ui/lib/utils"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { WarehouseAsset as HeroAsset } from "./warehouse-view"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import {
  enchantmentColumn,
  ENCHANTMENT_COLUMNS,
  warehouseText,
  type EnchantmentContent,
  type WarehouseEntry,
  type WarehouseMetadata,
} from "@aov/ui/lib/warehouse-content"

// The tier column is as wide as the branch emblem above it and starts at the same edge, so one line runs from the
// emblem down through the tier marks. Lines and rims stay quiet; the branch's colour lights the cards from the top.
const rowClass = "grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2"
const railClass = "absolute left-1/2 w-0.5 -translate-x-1/2 bg-[var(--branch-rail)]"

export function EnchantmentBranches<E extends WarehouseEntry<EnchantmentContent>, B extends WarehouseMetadata>({
  records,
  branches,
  active,
  onSelect,
  onOpen,
  selectedId,
  locale,
  search,
  canWrite,
  onEditBranch,
  scoped = false,
}: {
  records: E[]
  branches: B[]
  active: string
  onSelect: (code: string) => void
  onOpen: (entry: E) => void
  selectedId: string
  locale: string
  search: string
  canWrite?: boolean
  onEditBranch?: (branch: B) => void
  scoped?: boolean
}) {
  const t = useWarehouseText()
  const shown =
    search || (scoped && !active)
      ? branches.filter((branch) => records.some((entry) => entry.content.branchCode === branch.code))
      : branches.filter((branch) => branch.code === active)
  return (
    <div className="space-y-5">
      <FilterTabs label={t("Các hệ phù hiệu", "Enchantment branches")}>
        {scoped && (
          <FilterTab active={!active} onClick={() => onSelect("")}>
            {t("Tất cả hệ", "All branches")}
          </FilterTab>
        )}
        {branches.map((branch) => {
          const text = warehouseText(branch.translations, locale)
          return (
            <Tooltip key={branch.code} delayDuration={250}>
              <TooltipTrigger asChild>
                <FilterTab
                  active={branch.code === active}
                  count={records.filter((entry) => entry.content.branchCode === branch.code).length}
                  onClick={() => onSelect(branch.code)}
                  aria-label={text?.name ?? branch.code}
                >
                  <HeroAsset
                    id={branch.iconAssetId}
                    alt=""
                    frameAspectRatio={1}
                    className="size-5 shrink-0 rounded-full border-0 bg-transparent"
                  />
                  {text?.name ?? branch.code}
                </FilterTab>
              </TooltipTrigger>
              <TooltipContent
                side="top"
                sideOffset={10}
                collisionPadding={12}
                style={
                  {
                    "--branch-color": enchantmentBranchColor(branch),
                    borderColor: "color-mix(in srgb, var(--branch-color) 30%, var(--border))",
                  } as CSSProperties
                }
                className="max-w-60 rounded-xl border bg-popover px-3 py-2.5 text-left text-popover-foreground shadow-xl shadow-black/15 motion-reduce:animate-none [&_svg]:invisible"
              >
                <div className="flex items-center gap-2.5">
                  <span aria-hidden className="h-8 w-0.5 shrink-0 rounded-full bg-[var(--branch-color)]" />
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                      {t("Hệ phù hiệu", "Branch")}
                    </p>
                    <p className="text-sm leading-5 font-semibold">{text?.name ?? branch.code}</p>
                  </div>
                </div>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </FilterTabs>
      {shown.map((branch) => {
        const text = warehouseText(branch.translations, locale)
        const entries = records.filter((entry) => entry.content.branchCode === branch.code)
        const tiers = [1, 2, 3].filter(
          (tier) => (!scoped && !search) || entries.some((entry) => entry.content.tier === tier),
        )
        // Three places in every tier, each enchantment in the one its position names, so columns line up down the branch.
        const columns = Math.max(
          ENCHANTMENT_COLUMNS,
          ...tiers.map((tier) => entries.filter((entry) => entry.content.tier === tier).length),
        )
        return (
          <section
            key={branch.code}
            aria-label={text?.name ?? branch.code}
            className="@container/enchantments overflow-hidden rounded-2xl border border-[var(--branch-border)] bg-[linear-gradient(180deg,var(--branch-tint),transparent_160px)] px-3.5 pt-3.5 pb-4 @min-[520px]/enchantments:px-4"
            style={
              {
                "--branch-color": enchantmentBranchColor(branch),
                "--branch-border": "color-mix(in srgb, var(--branch-color) 24%, var(--border))",
                "--branch-tint": "color-mix(in srgb, var(--branch-color) 10%, transparent)",
                "--branch-rail": "color-mix(in srgb, var(--branch-color) 45%, var(--border))",
              } as CSSProperties
            }
          >
            <header className="enchantment-branch-heading relative flex items-start gap-3 border-b border-[var(--branch-border)] pb-2.5">
              {/* From under the emblem's rim to the rule below the heading, where the tiers' line takes over. */}
              <span aria-hidden className={cn(railClass, "top-11 -bottom-px left-[1.375rem]")} />
              <div className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-[var(--branch-rail)] bg-[radial-gradient(circle,color-mix(in_srgb,var(--branch-color)_28%,transparent),transparent_72%)] p-1">
                <HeroAsset
                  id={branch.iconAssetId}
                  alt=""
                  frameAspectRatio={1}
                  className="size-full border-0 bg-transparent"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5 pt-0.5">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="tracking-tight text-[color-mix(in_srgb,var(--branch-color)_70%,var(--foreground))] type-section-title">
                    {text?.name ?? branch.code}
                  </h2>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {entries.length}
                    <span className="sr-only"> {t("phù hiệu", "enchantments")}</span>
                  </span>
                </div>
                {text?.description && <p className="text-xs leading-4 text-muted-foreground">{text.description}</p>}
              </div>
              {canWrite && (
                <Button variant="ghost" size="sm" className="shrink-0" onClick={() => onEditBranch?.(branch)}>
                  <Pencil className="size-3.5" />
                  <span className="sr-only @min-[520px]/enchantments:not-sr-only">
                    {t("Chỉnh sửa hệ", "Edit branch")}
                  </span>
                </Button>
              )}
            </header>
            <div className="grid gap-2 pt-2">
              {tiers.map((tier, tierIndex) => {
                const roman = ["I", "II", "III"][tier - 1]
                const nodes = entries
                  .filter((entry) => entry.content.tier === tier)
                  .sort(
                    (a, b) => (a.content.position ?? 999) - (b.content.position ?? 999) || a.code.localeCompare(b.code),
                  )
                return (
                  <div key={tier} className={rowClass}>
                    {/* The tier as the game numbers it, a mark on the line beside the enchantments to choose between. */}
                    <div className="relative grid place-items-center">
                      <span
                        aria-hidden
                        className={cn(railClass, "-top-2", tierIndex === tiers.length - 1 ? "bottom-1/2" : "bottom-0")}
                      />
                      <span
                        title={`${t("Cấp", "Tier")} ${roman}`}
                        aria-hidden
                        className="relative grid size-7 place-items-center rounded-full border-2 border-[var(--branch-rail)] bg-background font-serif text-xs font-bold text-[color-mix(in_srgb,var(--branch-color)_75%,var(--foreground))]"
                      >
                        {roman}
                      </span>
                    </div>
                    <div
                      className="grid min-w-0 gap-2"
                      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
                      role="group"
                      aria-label={t(`Phù hiệu cấp ${roman}`, `Tier ${roman} enchantments`)}
                    >
                      {nodes.map((entry) => {
                        const label = warehouseText(entry.content.translations, locale)
                        const name = label?.name ?? entry.code
                        const selected = selectedId === entry.id
                        const changeKinds = cardChangeKinds(entry.changeKinds)
                        const marked = entry.revision.state === "DRAFT" || !!changeKinds.length
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => onOpen(entry)}
                            style={{ gridColumn: enchantmentColumn(entry.content.position) ?? undefined }}
                            aria-label={`${t("Xem", "View")} ${name}`}
                            aria-pressed={selected}
                            title={label?.summary ? `${name} · ${label.summary}` : name}
                            className={cn(
                              "enchantment-node group flex min-w-0 cursor-pointer flex-col items-center justify-start gap-1 rounded-xl border px-1.5 pt-2.5 pb-2 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--branch-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-card @min-[500px]/enchantments:flex-row @min-[500px]/enchantments:items-center @min-[500px]/enchantments:gap-2.5 @min-[500px]/enchantments:py-2 @min-[500px]/enchantments:pr-3 @min-[500px]/enchantments:pl-2 @min-[500px]/enchantments:text-left",
                              marked
                                ? "min-h-25 @min-[500px]/enchantments:min-h-16"
                                : "h-25 @min-[500px]/enchantments:h-16",
                              selected
                                ? "border-[color-mix(in_srgb,var(--branch-color)_55%,var(--border))] bg-[var(--branch-tint)]"
                                : "border-border/70 bg-[radial-gradient(90%_70%_at_50%_0%,color-mix(in_srgb,var(--branch-color)_14%,transparent),transparent_75%)] hover:border-[color-mix(in_srgb,var(--branch-color)_45%,var(--border))] hover:bg-[radial-gradient(90%_80%_at_50%_0%,color-mix(in_srgb,var(--branch-color)_26%,transparent),transparent_80%)]",
                            )}
                          >
                            <HeroAsset
                              id={entry.content.iconAssetId}
                              alt=""
                              frameAspectRatio={1}
                              className="size-10 shrink-0 rounded-full border-0 bg-transparent transition-transform group-hover:scale-105 motion-reduce:transform-none"
                            />
                            <span className="grid w-full min-w-0 gap-px">
                              {/* A narrow card gives the name two lines and leaves the note to the entry. */}
                              <strong className="line-clamp-2 text-xs leading-4 font-semibold @min-[500px]/enchantments:truncate @min-[500px]/enchantments:text-sm @min-[500px]/enchantments:leading-5">
                                {name}
                              </strong>
                              {label?.summary && (
                                <span className="hidden truncate text-xs leading-4 text-muted-foreground @min-[500px]/enchantments:block">
                                  {label.summary}
                                </span>
                              )}
                              {marked && (
                                <span className="mt-1 flex flex-wrap items-center justify-center gap-1 @min-[500px]/enchantments:justify-start">
                                  {entry.revision.state === "DRAFT" && (
                                    <Badge variant="outline" className="px-1.5 py-0 text-xs leading-4">
                                      {t("Nháp", "Draft")}
                                    </Badge>
                                  )}
                                  {entry.revision.state === "DRAFT" && !entry.revision.effectiveFromPatchVariantId && (
                                    <Badge variant="outline" className="px-1.5 py-0 text-xs leading-4">
                                      {t("Chưa gắn patch", "No patch yet")}
                                    </Badge>
                                  )}
                                  <CatalogChangeBadges kinds={changeKinds} compact />
                                </span>
                              )}
                            </span>
                          </button>
                        )
                      })}
                      {!nodes.length && (
                        <p className="col-span-full rounded-xl border border-dashed py-8 text-center text-xs text-muted-foreground">
                          {t(`Chưa có phù hiệu cấp ${roman}.`, `No tier ${roman} enchantments yet.`)}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
