import { queryOptions, useQuery } from "@tanstack/react-query"
import { Check, Copy } from "lucide-react"
import { changeKindIcons } from "@aov/ui/components/change-kind-icons"
import { changeKindLabel, changeKindRank } from "@aov/ui/lib/change-kinds"
import { backendRequest } from "@/app/auth/session"
import { cn } from "@aov/ui/lib/utils"
import { changeTone, useChangeColors } from "../../../publishing/components/patch-changes/change-color-preferences"
import type { PublicationOverview } from "../../../publishing/api/publication-overview"
import type { TimelineCount } from "../../../publishing/components/catalog/timeline-model"
import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { warehouseKeys } from "../../api/warehouse-api"
import { type CatalogFilter } from "@/lib/catalog-scope"

/** The kinds a catalog change is filed under, named as the Wiki names them; only the data import is Admin's own. */
export const catalogChangeKinds = {
  DATA_BASELINE: { label: "Nhập dữ liệu", icon: changeKindIcons.DATA_BASELINE },
  ADDED: { label: changeKindLabel("ADDED", "vi-VN"), icon: changeKindIcons.ADDED },
  UPDATED: { label: changeKindLabel("UPDATED", "vi-VN"), icon: changeKindIcons.UPDATED },
  REMOVED: { label: changeKindLabel("REMOVED", "vi-VN"), icon: changeKindIcons.REMOVED },
  BUFF: { label: changeKindLabel("BUFF", "vi-VN"), icon: changeKindIcons.BUFF },
  NERF: { label: changeKindLabel("NERF", "vi-VN"), icon: changeKindIcons.NERF },
  BALANCE: { label: changeKindLabel("BALANCE", "vi-VN"), icon: changeKindIcons.BALANCE },
  REWORK: { label: changeKindLabel("REWORK", "vi-VN"), icon: changeKindIcons.REWORK },
  FIX: { label: changeKindLabel("FIX", "vi-VN"), icon: changeKindIcons.FIX },
} as const
export type CatalogChangeKind = keyof typeof catalogChangeKinds
export type CatalogBadgeKind = CatalogChangeKind | "UNCHANGED" | "INHERITED"

export interface CatalogChange {
  id: string
  domain: string
  ownerId: string
  code: string
  name: string
  iconAssetId: string | null
  rulesetId: string
  patchVariantId: string
  fromRevisionId: string | null
  toRevisionId: string
  kinds: CatalogChangeKind[]
  summary: string | null
  actualLocale: string | null
  sourceUrl: string | null
  confirmed: boolean
  recordedAt: string
}
export const changeDomain: Record<WarehouseKind, string> = {
  items: "ITEM",
  arcana: "ARCANA",
  spells: "SPELL",
  enchantments: "ENCHANTMENT",
}
export const catalogChangesOptions = (kind: WarehouseKind, rulesetId: string, locale: string) =>
  queryOptions({
    queryKey: warehouseKeys.changes(kind, rulesetId, locale),
    queryFn: ({ signal }) =>
      backendRequest<CatalogChange[]>(
        `/admin/catalog-changes?${new URLSearchParams({ domain: changeDomain[kind], rulesetId, locale })}`,
        { signal },
      ),
    enabled: !!rulesetId,
    staleTime: 60000,
  })
export const useCatalogChanges = (kind: WarehouseKind, rulesetId: string, locale: string) =>
  useQuery(catalogChangesOptions(kind, rulesetId, locale))
export function scopedChanges(changes: CatalogChange[], data: PublicationOverview | undefined, scope: CatalogFilter) {
  const variants = new Set(
    data?.variants
      .filter(
        (v) => (!scope.seasonId || v.seasonId === scope.seasonId) && (!scope.variantId || v.id === scope.variantId),
      )
      .map((v) => v.id) ?? [],
  )
  return changes.filter((c) => variants.has(c.patchVariantId))
}
export function isGameplayChange(change: Pick<CatalogChange, "kinds">) {
  return change.kinds.some((kind) => kind !== "DATA_BASELINE")
}

/** Where a change stands in the order readers look for: by the first of its kinds in that order. */
export function catalogChangeRank(change: { kinds: readonly string[] }) {
  return Math.min(99, ...change.kinds.map(changeKindRank))
}
export function changeCounts(changes: CatalogChange[]) {
  const result = new Map<string, TimelineCount>()
  const seen = new Set<string>()
  for (const change of changes) {
    const key = `${change.patchVariantId}/${change.ownerId}`
    if (seen.has(key)) continue
    seen.add(key)
    const count = result.get(change.patchVariantId) ?? { changes: 0, baseline: 0 }
    if (change.kinds.includes("DATA_BASELINE")) count.baseline++
    else count.changes++
    result.set(change.patchVariantId, count)
  }
  return result
}
export function CatalogChangeBadges({
  kinds,
  compact = false,
}: {
  kinds: readonly CatalogBadgeKind[]
  compact?: boolean
}) {
  const { colors } = useChangeColors()
  const shown = [...new Set(kinds)]
  if (!shown.length) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {shown.map((kind) => {
        const config =
          kind === "UNCHANGED"
            ? { label: "Không thay đổi", icon: Check }
            : kind === "INHERITED"
              ? { label: "Kế thừa", icon: Copy }
              : catalogChangeKinds[kind]
        if (!config) return null
        const Icon = config.icon
        const tone =
          kind === "BUFF" || kind === "NERF"
            ? changeTone(kind, colors)
            : kind === "INHERITED" || kind === "UNCHANGED"
              ? "border-transparent bg-muted/30 text-muted-foreground"
              : kind === "ADDED"
                ? "border-(--aov-info)/25 bg-(--aov-info-soft) text-(--aov-info)"
                : "border-border bg-muted/40 text-foreground"
        return (
          <span
            key={kind}
            title={
              kind === "INHERITED"
                ? "Kế thừa dữ liệu trước đó; patch chưa được xác nhận rà soát hoàn tất."
                : config.label
            }
            data-catalog-change={kind}
            className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs leading-4", tone)}
          >
            <Icon className="size-4" aria-hidden />
            <span className={compact ? "sr-only" : ""}>{config.label}</span>
          </span>
        )
      })}
    </span>
  )
}
