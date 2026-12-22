import { useWarehouseText } from "./warehouse-view"
import { cardChangeKinds, WarehouseBadges as CatalogChangeBadges } from "./warehouse-view"
import { useEffect, useState, type CSSProperties } from "react"
import { ChevronDown, Clock3, Layers } from "lucide-react"
import { Badge } from "@aov/ui/components/badge"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@aov/ui/components/collapsible"
import { cn } from "@aov/ui/lib/utils"
import { SpellArtwork } from "./spell-artwork"
import { fillStyle } from "@aov/ui/lib/fill-grid"
import { SpellEffects } from "@aov/ui/components/spell-effects"
import { referenceInputPlainText } from "@aov/ui/lib/reference-input-dom"
import { spellChargesText, spellCooldownText, spellEffectLines, spellKeepsCharges } from "@aov/ui/lib/spell-text"
import { warehouseName, warehouseText, type SpellContent, type WarehouseEntry } from "@aov/ui/lib/warehouse-content"

export const availabilityLabels = { AVAILABLE: "Đang có", REMOVED: "Đã gỡ", UNKNOWN: "Chưa xác định" }
/** One talent a row on a narrow screen; from 720px up to three a row, filled so no card stands alone on the last one. */
const gridClass =
  "grid grid-cols-1 gap-2 @min-[720px]/spells:grid-cols-[repeat(var(--fill-3),minmax(0,1fr))] @min-[720px]/spells:gap-3"

export function SpellCollection<E extends WarehouseEntry<SpellContent>>({
  records,
  locale,
  selectedId,
  onOpen,
  revealLegacy = false,
}: {
  records: E[]
  locale: string
  selectedId: string
  onOpen: (entry: E) => void
  revealLegacy?: boolean
}) {
  const t = useWarehouseText()
  const [legacyOpen, setLegacyOpen] = useState(revealLegacy)
  const ordered = [...records].sort(
    (a, b) => (a.content.displayOrder ?? 0) - (b.content.displayOrder ?? 0) || a.code.localeCompare(b.code),
  )
  const current = ordered.filter((entry) => !isLegacy(entry))
  const legacy = ordered.filter(isLegacy)
  const selectedLegacy = legacy.some((entry) => entry.id === selectedId)
  useEffect(() => {
    if (selectedLegacy) setLegacyOpen(true)
  }, [selectedId, selectedLegacy])
  function grid(entries: E[], className?: string) {
    return (
      <div className={cn(gridClass, className)} style={fillStyle(entries.length) as CSSProperties}>
        {entries.map((entry) => (
          <SpellCard
            key={entry.id}
            entry={entry}
            locale={locale}
            active={entry.id === selectedId}
            onOpen={() => onOpen(entry)}
          />
        ))}
      </div>
    )
  }
  return (
    <div className="@container/spells w-full space-y-3">
      {current.length > 0 && grid(current)}
      {legacy.length > 0 && (
        <Collapsible open={legacyOpen} onOpenChange={setLegacyOpen}>
          <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronDown
              aria-hidden
              className={cn("size-4 text-muted-foreground transition-transform", !legacyOpen && "-rotate-90")}
            />
            <span className="text-sm font-semibold">{t("Phụ trợ cũ", "Archived talents")}</span>
            <Badge variant="secondary" className="rounded-full tabular-nums">
              {legacy.length}
            </Badge>
            <span className="ml-auto text-xs text-muted-foreground">
              {legacyOpen ? t("Thu gọn", "Collapse") : t("Mở danh sách", "Expand list")}
            </span>
          </CollapsibleTrigger>
          <CollapsibleContent>{grid(legacy, "pt-2")}</CollapsibleContent>
        </Collapsible>
      )}
    </div>
  )
}

function isLegacy(entry: WarehouseEntry<SpellContent>) {
  return entry.content.legacy || entry.content.availability === "REMOVED"
}

/** The charges a talent keeps, one gilded pip each, as the game shows them stacked by its icon. */
function SpellChargePips({ count }: { count: number }) {
  return (
    <span className="inline-flex shrink-0 gap-[3px]" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <i
          key={index}
          className="size-2.5 rounded-full border border-primary/50 bg-[radial-gradient(circle_at_35%_30%,color-mix(in_srgb,var(--primary)_45%,white),var(--primary)_70%)]"
        />
      ))}
    </span>
  )
}

/**
 * A talent as the Wiki shows it: the art beside the name and the cooldown (and its minutes from one up), then what it
 * does, one effect a line, and how many charges it keeps. The editor's marks stand under the name: a draft, a version
 * without its patch, the changes.
 */
function SpellCard({
  entry,
  locale,
  active,
  onOpen,
}: {
  entry: WarehouseEntry<SpellContent>
  locale: string
  active: boolean
  onOpen: () => void
}) {
  const t = useWarehouseText()
  const { content } = entry
  const name = warehouseName(entry, locale)
  const text = warehouseText(content.translations, locale)
  const effects = spellEffectLines(referenceInputPlainText(text?.description || text?.summary || ""), content)
  const charges = spellChargesText(content, locale)
  const changeKinds = cardChangeKinds(entry.changeKinds)
  const marks = [
    content.availability !== "AVAILABLE" &&
      t(availabilityLabels[content.availability], content.availability === "REMOVED" ? "Retired" : "Unknown"),
    entry.revision.state === "PUBLISHED" &&
      !entry.revision.effectiveFromPatchVariantId &&
      t("Chưa rõ patch", "Patch unknown"),
    entry.revision.state === "DRAFT" && t("Nháp", "Draft"),
    entry.revision.state === "DRAFT" &&
      !entry.revision.effectiveFromPatchVariantId &&
      t("Chưa gắn patch", "No patch yet"),
  ].filter((mark): mark is string => !!mark)
  return (
    <div
      data-spell-card={entry.id}
      className={cn(
        "group relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)] content-start items-start gap-x-3 gap-y-2.5 rounded-xl border border-border/60 bg-card px-3.5 pt-3 pb-3.5 text-left transition-colors hover:border-primary/40 hover:bg-accent/50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
        active && "border-primary/50 bg-primary/10 hover:bg-primary/10",
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${t("Xem", "View")} ${name}`}
        aria-pressed={active}
        className="absolute inset-0 z-10 cursor-pointer rounded-xl focus-visible:outline-none"
      />
      <SpellArtwork
        iconAssetId={content.iconAssetId}
        states={content.states}
        defaultStateKey={content.defaultStateKey}
        name={name}
        locale={locale}
        card
      />
      <div className="grid min-w-0 gap-0.5 pt-0.5">
        <strong className="truncate text-sm leading-5 font-semibold text-foreground">{name}</strong>
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs leading-4 text-muted-foreground">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock3 aria-hidden className="size-3.5 shrink-0" />
            <span className="sr-only">{t("Hồi chiêu", "Cooldown")}</span>
            {spellCooldownText(content.cooldownSeconds, locale)}
            {/* With charges, the cooldown is only the pause between two casts. */}
            {spellKeepsCharges(content) && t(" giữa hai lần dùng", " between casts")}
          </span>
          {content.states.length > 1 && (
            <span className="inline-flex items-center gap-1">
              <Layers aria-hidden className="size-3.5 shrink-0" />
              {t(`${content.states.length} dạng`, `${content.states.length} forms`)}
            </span>
          )}
        </p>
        {(marks.length > 0 || changeKinds.length > 0) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {marks.map((mark) => (
              <Badge key={mark} variant="outline" className="px-1.5 py-0 text-xs leading-4">
                {mark}
              </Badge>
            ))}
            {changeKinds.length > 0 && <CatalogChangeBadges kinds={changeKinds} compact />}
          </div>
        )}
      </div>
      {(effects.length > 0 || charges) && (
        <div className="col-span-full border-t border-border/60 pt-2.5 text-sm leading-5 text-foreground/80">
          <SpellEffects
            lines={effects}
            charges={charges}
            pips={content.maxCharges && <SpellChargePips count={content.maxCharges} />}
          />
        </div>
      )}
    </div>
  )
}
