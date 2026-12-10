import { useWarehouseLanguage, useWarehouseText } from "./warehouse-view"
import { cardChangeKinds, WarehouseBadges as CatalogChangeBadges } from "./warehouse-view"
import { useState, type CSSProperties } from "react"
import { ChevronDown, Gem } from "lucide-react"
import { Badge } from "@aov/ui/components/badge"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@aov/ui/components/collapsible"
import { cn } from "@aov/ui/lib/utils"
import { WarehouseAsset as HeroAsset } from "./warehouse-view"
import { ARCANA_SYMBOLS, arcanaSymbol, arcanaSymbolLabel } from "@aov/ui/lib/arcana-symbols"
import { fillStyle } from "@aov/ui/lib/fill-grid"
import { warehouseName, warehouseText, type ArcanaContent, type WarehouseEntry } from "@aov/ui/lib/warehouse-content"
const colors = ["RED", "PURPLE", "GREEN"] as const
const colorDetails = {
  RED: { label: "Đỏ", prefixes: ["Đỏ", "Red"], icon: "text-rose-500", header: "bg-rose-500/5" },
  PURPLE: { label: "Tím", prefixes: ["Tím", "Purple"], icon: "text-violet-500", header: "bg-violet-500/5" },
  GREEN: { label: "Xanh", prefixes: ["Xanh", "Green"], icon: "text-emerald-500", header: "bg-emerald-500/5" },
}
const tierLabels = ["I", "II", "III"]
/** Rows of a color shown on its own spread over up to three columns, filled so none stands alone on the last one. */
const rowsFillClass = "@min-[640px]/arcana:grid-cols-[repeat(var(--fill-3),minmax(0,1fr))]"

export function arcanaGroupLabel(color: ArcanaContent["color"], tier: number, locale: string) {
  const rank = tierLabels[tier - 1] ?? tier
  return locale.startsWith("en")
    ? `Tier ${rank} ${colorDetails[color].prefixes[1].toLowerCase()} arcana`
    : `Ngọc ${colorDetails[color].label} bậc ${rank}`
}

export function compactArcanaName(name: string, color: ArcanaContent["color"], tier: number) {
  const prefix = new RegExp(
    `^(?:${colorDetails[color].prefixes.join("|")})\\s+(?:${tierLabels[tier - 1]}|${tier})\\s+`,
    "iu",
  )
  const shortened = name.replace(prefix, "").trim()
  return shortened && shortened !== name ? shortened.replace(/\s*\/\s*/g, " / ") : name
}

export function ArcanaCollection<E extends WarehouseEntry<ArcanaContent>>({
  records,
  locale,
  selectedId,
  onOpen,
  revealLowerTiers = false,
  statColor,
}: {
  records: E[]
  locale: string
  selectedId: string
  onOpen: (entry: E) => void
  statColor: (label: string, key?: string) => string | undefined
  revealLowerTiers?: boolean
}) {
  const t = useWarehouseText()
  // Group names belong to the screen, not to the content `locale` the cards are written in.
  const screenLocale = useWarehouseLanguage()
  const [openTiers, setOpenTiers] = useState<number[]>(revealLowerTiers ? [1, 2] : [])
  /**
   * One tier as the Wiki lays it out: a column for each color, each a plain list of rows grouped by the symbol of
   * their picture, so arcana that look alike sit together and no row of a grid is left half empty. A group is named
   * by the stats its arcana share. A color on its own has the whole width, so its rows spread over several columns.
   */
  function columns(entries: E[], tier: number) {
    const shown = colors.filter((color) => entries.some((entry) => entry.content.color === color))
    return (
      <div
        className="grid gap-x-6 gap-y-5 @min-[640px]/arcana:grid-cols-[repeat(var(--columns),minmax(0,1fr))]"
        style={{ "--columns": shown.length } as CSSProperties}
      >
        {shown.map((color) => {
          const items = entries.filter((entry) => entry.content.color === color)
          const details = colorDetails[color]
          const grouped = items.map((entry) => ({ entry, symbol: arcanaSymbol(entry.content) }))
          // The color's art is its highest arcana, as in the game's arcana page.
          const sample = records
            .filter((entry) => entry.content.color === color && entry.content.iconAssetId)
            .sort((a, b) => b.content.tier - a.content.tier || a.code.localeCompare(b.code))[0]
          return (
            <section
              key={color}
              aria-label={arcanaGroupLabel(color, tier, screenLocale)}
              className="grid min-w-0 content-start gap-2.5"
            >
              <header className="flex items-center gap-2">
                {sample ? (
                  <HeroAsset
                    id={sample.content.iconAssetId}
                    alt=""
                    frameAspectRatio={1}
                    className="size-[22px] shrink-0 rounded-full border-0 bg-transparent"
                  />
                ) : (
                  <Gem aria-hidden className={cn("size-4", details.icon)} />
                )}
                <h3 className="text-sm font-semibold">
                  {t(`Ngọc ${details.label}`, `${colorDetails[color].prefixes[1]} arcana`)}
                </h3>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {items.length}
                  <span className="sr-only"> {t("ngọc", "arcana")}</span>
                </span>
              </header>
              {ARCANA_SYMBOLS[color].map((symbol) => {
                const members = grouped.filter((item) => item.symbol === symbol)
                if (!members.length) return null
                const label = arcanaSymbolLabel(color, symbol, screenLocale)
                // The group's picture is its lowest arcana's, whose numeral is the smallest mark on the symbol.
                const art = records
                  .filter(
                    (entry) =>
                      entry.content.color === color &&
                      entry.content.iconAssetId &&
                      arcanaSymbol(entry.content) === symbol,
                  )
                  .sort((a, b) => a.content.tier - b.content.tier || a.code.localeCompare(b.code))[0]
                return (
                  <section
                    key={symbol}
                    className="grid gap-1.5"
                    aria-label={`${label} · ${arcanaGroupLabel(color, tier, screenLocale)}`}
                  >
                    <div className="flex items-center gap-2 pt-0.5">
                      {art && (
                        <HeroAsset
                          id={art.content.iconAssetId}
                          alt=""
                          frameAspectRatio={1}
                          className="size-5 shrink-0 rounded-full border-0 bg-transparent"
                        />
                      )}
                      <h4 className="text-xs font-semibold text-muted-foreground">{label}</h4>
                      <span aria-hidden className="h-px flex-1 bg-border/70" />
                    </div>
                    <div
                      className={cn("grid gap-1.5", shown.length === 1 && rowsFillClass)}
                      style={shown.length === 1 ? (fillStyle(members.length) as CSSProperties) : undefined}
                    >
                      {members.map(({ entry }) => (
                        <ArcanaRow
                          key={entry.id}
                          entry={entry}
                          locale={locale}
                          active={entry.id === selectedId}
                          statColor={statColor}
                          onOpen={() => onOpen(entry)}
                        />
                      ))}
                    </div>
                  </section>
                )
              })}
            </section>
          )
        })}
      </div>
    )
  }
  const highest = records.filter((entry) => entry.content.tier === 3)
  return (
    <div className="@container/arcana min-w-0 space-y-3">
      {highest.length > 0 && (
        <section className="space-y-3" aria-label={t("Ngọc bậc III", "Tier III arcana")}>
          <h2 className="flex items-center gap-2 px-1 type-section-title">
            {t("Ngọc bậc III", "Tier III arcana")} <span className="ml-1 text-muted-foreground">{highest.length}</span>
          </h2>
          {columns(highest, 3)}
        </section>
      )}
      {[2, 1].map((tier) => {
        const entries = records.filter((entry) => entry.content.tier === tier)
        if (!entries.length) return null
        const open = openTiers.includes(tier)
        return (
          <Collapsible
            key={tier}
            open={open}
            onOpenChange={(value) =>
              setOpenTiers((current) => (value ? [...current, tier] : current.filter((item) => item !== tier)))
            }
          >
            <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-3 text-left hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring">
              <ChevronDown
                aria-hidden
                className={cn("size-4 text-muted-foreground transition-transform", !open && "-rotate-90")}
              />
              <span className="text-sm font-semibold">
                {t("Ngọc bậc", "Arcana tier")} {["I", "II"][tier - 1]}
              </span>
              <Badge variant="secondary" className="rounded-full tabular-nums">
                {entries.length}
              </Badge>
              <span className="ml-auto text-xs text-muted-foreground">
                {open ? t("Thu gọn", "Collapse") : t("Mở danh sách", "Expand list")}
              </span>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="pt-2">{columns(entries, tier)}</div>
            </CollapsibleContent>
          </Collapsible>
        )
      })}
    </div>
  )
}

/**
 * One arcana as the Wiki shows it: its art and its stats, one to a line with the figure at the end. Its name is left
 * out where it only lists those same stats; a name that says something else stays above them.
 */
function ArcanaRow({
  entry,
  locale,
  active,
  statColor,
  onOpen,
}: {
  entry: WarehouseEntry<ArcanaContent>
  locale: string
  active: boolean
  statColor: (label: string, key?: string) => string | undefined
  onOpen: () => void
}) {
  const t = useWarehouseText()
  const text = warehouseText(entry.content.translations, locale)
  const changeKinds = cardChangeKinds(entry.changeKinds)
  const name = warehouseName(entry, locale)
  const shortName = compactArcanaName(name, entry.content.color, entry.content.tier)
  const labels = entry.content.stats.map((stat) => text?.statLabels?.[stat.key] || stat.key)
  const namesStats = sameNames(shortName.split(" / "), labels)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${t("Xem", "View")} ${name}`}
      aria-pressed={active}
      title={name}
      className={cn(
        "arcana-card group flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-xl border py-[7px] pr-3.5 pl-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        active ? "border-primary/50 bg-primary/10" : "border-border/70 bg-card hover:bg-accent/50",
      )}
    >
      <HeroAsset
        id={entry.content.iconAssetId}
        alt=""
        frameAspectRatio={1}
        className="size-8 shrink-0 rounded-full border-0 bg-transparent"
      />
      <span className="grid min-w-0 flex-1 gap-1">
        {!namesStats && <p className="line-clamp-2 text-xs leading-4 font-semibold">{shortName}</p>}
        <dl className="grid gap-0.5">
          {entry.content.stats.map((stat, index) => {
            const color = statColor(labels[index]!, stat.key)
            return (
              <div
                key={stat.key}
                className="flex items-baseline justify-between gap-3 text-[13px] leading-[18px]"
                style={{ color }}
              >
                <dt className={cn("min-w-0 font-medium break-words", !color && "text-foreground")}>{labels[index]}</dt>
                <dd className={cn("shrink-0 font-bold tabular-nums", !color && "text-primary")}>
                  {stat.value > 0 ? "+" : ""}
                  {stat.value}
                  {stat.unit}
                </dd>
              </div>
            )
          })}
          {!entry.content.stats.length && (
            <p className="text-xs text-muted-foreground">{t("Chưa có chỉ số", "No stats recorded")}</p>
          )}
        </dl>
        {(entry.revision.state === "DRAFT" || !!changeKinds.length) && (
          <span className="flex flex-wrap items-center gap-1">
            {entry.revision.state === "DRAFT" && (
              <Badge variant="outline" className="px-1.5 py-0 text-xs leading-4">
                {entry.revision.effectiveFromPatchVariantId
                  ? t("Nháp", "Draft")
                  : t("Nháp · Chưa gắn patch", "Draft · No patch yet")}
              </Badge>
            )}
            <CatalogChangeBadges kinds={changeKinds} compact />
          </span>
        )}
      </span>
    </button>
  )
}

/**
 * Whether a name lists the same stats as the arcana holds, in any order and case. A stat may carry a note the name
 * leaves out, as the health regen stat "per 5s" is named without its "/5s".
 */
function sameNames(names: string[], labels: string[]) {
  const fold = (value: string) => value.trim().toLocaleLowerCase("vi")
  const left = labels.map(fold)
  if (!left.length || names.length !== left.length) return false
  return names.map(fold).every((name) => {
    const index = [
      left.indexOf(name),
      left.findIndex((label) => /^[/ ]/.test(label.slice(name.length)) && label.startsWith(name)),
    ].find((found) => found >= 0)
    if (index === undefined) return false
    left.splice(index, 1)
    return true
  })
}
