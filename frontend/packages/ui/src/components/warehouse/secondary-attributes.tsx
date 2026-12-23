import type { ReactNode } from "react"
import { useWarehouseText, WarehouseAsset } from "./warehouse-view"
import { SpellCooldown } from "./spell-cooldown"
import { warehouseText, type WarehouseMetadata } from "@aov/ui/lib/warehouse-content"
import type { WarehouseContents, WarehouseTranslation, WarehouseStat } from "@aov/ui/lib/warehouse-content"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { statShifts } from "@aov/ui/lib/stat-shifts"
import { ShiftedFigure, ShiftedName } from "./shifted"

type SecondaryKind = Exclude<keyof WarehouseContents, "items">
type SecondaryContent = Partial<
  WarehouseContents["spells"] & WarehouseContents["enchantments"] & WarehouseContents["arcana"]
> & { translations: WarehouseTranslation[]; stats?: WarehouseStat[] }

export function SecondaryAttributes({
  kind,
  content,
  before,
  branches,
  locale,
  part,
  showPlacement = true,
}: {
  kind: SecondaryKind
  content: SecondaryContent
  /** The version compared with, whose figures then stand struck beside the stats that changed. */
  before?: SecondaryContent
  branches: WarehouseMetadata[]
  locale: string
  part: "mechanics" | "stats" | "states"
  showPlacement?: boolean
}) {
  const t = useWarehouseText()
  const rows: [ReactNode, ReactNode][] = []
  if (part === "states") {
    return content.states?.length ? (
      <ul className="space-y-1">
        {content.states.map((state, index) => (
          <li key={index} className="flex items-center gap-2 text-sm">
            <WarehouseAsset id={state.iconAssetId} className="size-7 rounded-full" frameAspectRatio={1} />
            {warehouseText(state.translations, locale)?.name || state.key}
            {state.key === content.defaultStateKey && <span className="type-meta">{t("Mặc định", "Default")}</span>}
          </li>
        ))}
      </ul>
    ) : (
      <p className="type-meta">{t("Chưa có trạng thái.", "No states recorded.")}</p>
    )
  }
  if (part === "stats") {
    const labels = {
      ...(before && warehouseText(before.translations, locale)?.statLabels),
      ...warehouseText(content.translations, locale)?.statLabels,
    }
    const figure = (stat: WarehouseStat) => `${formatGameNumber(stat.value)}${stat.unit ?? ""}`
    for (const line of statShifts(content.stats ?? [], before && (before.stats ?? []), (stat) => stat.key))
      rows.push([
        <ShiftedName line={line}>{labels[line.stat.key] || line.stat.key}</ShiftedName>,
        <ShiftedFigure line={line} format={figure} />,
      ])
  } else if (kind === "enchantments") {
    const branch = branches.find((entry) => entry.code === content.branchCode)
    rows.push(
      [
        t("Hệ", "Branch"),
        (branch && warehouseText(branch.translations, locale)?.name) ||
          content.branchCode ||
          t("Chưa chọn", "Unassigned"),
      ],
      [t("Cấp", "Tier"), content.tier ?? "—"],
    )
    if (showPlacement)
      rows.push([
        t("Vị trí trong cấp", "Position in tier"),
        content.position == null ? t("Chưa xếp", "Unplaced") : content.position + 1,
      ])
  } else if (kind === "arcana") {
    rows.push(
      [
        t("Màu ngọc", "Color"),
        content.color
          ? { RED: t("Đỏ", "Red"), PURPLE: t("Tím", "Purple"), GREEN: t("Xanh", "Green") }[content.color]
          : "—",
      ],
      [t("Cấp", "Tier"), content.tier ?? "—"],
    )
  } else {
    if (content.availability !== "AVAILABLE")
      rows.push([
        t("Khả dụng", "Availability"),
        content.availability === "REMOVED" ? t("Đã gỡ", "Retired") : t("Chưa xác định", "Unknown"),
      ])
    if (content.maxCharges != null) rows.push([t("Số lần tích trữ", "Maximum charges"), content.maxCharges])
    if (content.chargeRechargeSeconds != null)
      rows.push([t("Thời gian tích", "Recharge time"), `${content.chargeRechargeSeconds} s`])
    if (showPlacement && content.displayOrder != null)
      rows.push([t("Thứ tự hiển thị", "Display order"), content.displayOrder])
    if (content.legacy) rows.push([t("Phân loại", "Classification"), t("Phụ trợ cũ", "Archived talent")])
  }
  const showCooldown = kind === "spells" && part === "mechanics"
  return rows.length || showCooldown ? (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
      {showCooldown && (
        <div className="self-center">
          <dt className="sr-only">{t("Hồi chiêu", "Cooldown")}</dt>
          <dd className="type-body">
            <SpellCooldown seconds={content.cooldownSeconds} />
          </dd>
        </div>
      )}
      {rows.map(([label, value], index) => (
        <div key={index} className="min-w-0">
          <dt className="type-meta">{label}</dt>
          <dd className="type-body break-words">{value}</dd>
        </div>
      ))}
    </dl>
  ) : (
    <p className="type-meta">{t("Chưa có chỉ số.", "No stats recorded.")}</p>
  )
}
