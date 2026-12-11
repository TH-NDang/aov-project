import { ArcanaLevelRing } from "@aov/ui/components/arcana-level-ring"
import { ArcanaMark } from "@aov/ui/components/arcana-mark"
import { ArcanaTotals } from "@aov/ui/components/arcana-totals"
import { arcanaPageLevel, arcanaPageTotals, type ArcanaStat } from "@aov/ui/lib/arcana-totals"
import { arcanaSymbolRank } from "@aov/ui/lib/arcana-symbols"
import { cn } from "@aov/ui/lib/utils"
import type { GameSeat } from "../../model/game-view"
import { ARCANA_COLORS, TIER_NUMERALS, arcanaLabel, type ArcanaColor } from "../../model/loadout"
import { HeroIcon } from "../primitives"
import { ARCANA_PAGE_SLOTS } from "@aov/ui/lib/arcana-page"

/** How many stones of each colour an arcana page holds. */
export const stoneCounts = (loadout: GameSeat["arcana"]) =>
  Object.fromEntries(
    ARCANA_COLORS.map((color) => [
      color.code,
      loadout.entries.filter((entry) => entry.color === color.code).reduce((total, entry) => total + entry.count, 0),
    ]),
  ) as Record<ArcanaColor, number>

/** A square with a question mark where nothing is recorded, so a missing loadout is seen rather than skipped. */
function EmptySlot({ round, size = 20 }: { round?: boolean; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={cn(
        "grid shrink-0 place-items-center border border-dashed border-muted-foreground/50 text-xs leading-none text-muted-foreground",
        round ? "rounded-full" : "rounded-sm",
      )}
    >
      ?
    </span>
  )
}

/**
 * The arcana page as one mark: a ring of three arcs in the stone colours, each filled as far as that colour is
 * recorded, so a whole page, a partial one and an empty one read differently at icon size.
 */
export function ArcanaRing({ counts, size = 20 }: { counts: Record<ArcanaColor, number>; size?: number }) {
  const radius = 7.5
  const around = 2 * Math.PI * radius
  const third = around / 3
  const gap = 2.6
  const arc = third - gap
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" className="shrink-0 -rotate-90">
      {ARCANA_COLORS.map((color, index) => {
        const filled = arc * Math.min(1, counts[color.code] / ARCANA_PAGE_SLOTS)
        const offset = -(index * third + gap / 2)
        return (
          <g key={color.code} data-arcana={color.code} fill="none" strokeWidth={3}>
            <circle
              cx={10}
              cy={10}
              r={radius}
              stroke="currentColor"
              className="text-muted-foreground/25"
              strokeDasharray={`${arc} ${around - arc}`}
              strokeDashoffset={offset}
            />
            {filled > 0 && (
              <circle
                cx={10}
                cy={10}
                r={radius}
                stroke="var(--arcana)"
                strokeDasharray={`${filled} ${around - filled}`}
                strokeDashoffset={offset}
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** The emblem set in the five slots the game shows; a slot nothing is recorded for keeps its question mark. */
export function EnchantmentCard({ loadout }: { loadout: GameSeat["enchantments"] }) {
  if (loadout.status === "NOT_SHOWN") return <p>Video không hiện phù hiệu của tuyển thủ này.</p>
  const primary = loadout.entries.filter((entry) => entry.primary)
  const secondary = loadout.entries.filter((entry) => !entry.primary)
  const slots = [
    ...[1, 2, 3].map((tier) => ({
      label: `Chính ${TIER_NUMERALS[tier - 1]}`,
      entry: primary.find((entry) => entry.level === tier),
    })),
    { label: "Phụ", entry: secondary[0] },
    { label: "Phụ", entry: secondary[1] },
  ]
  const placed = new Set(slots.map((slot) => slot.entry))
  const rows = [
    ...slots,
    ...loadout.entries
      .filter((entry) => !placed.has(entry))
      .map((entry) => ({ label: entry.primary ? "Chính" : "Phụ", entry })),
  ]
  return (
    <div className="space-y-1.5">
      <p className="font-semibold">
        Phù hiệu <span className="font-normal text-muted-foreground">{loadout.entries.length}/5</span>
      </p>
      <ul className="space-y-1">
        {rows.map((row, index) => (
          <li key={index} className="flex items-center gap-2" data-filled={!!row.entry || undefined}>
            <span className="w-14 shrink-0 text-muted-foreground">{row.label}</span>
            {row.entry ? (
              <>
                <HeroIcon hero={row.entry} size={22} title="" className="rounded-full" />
                <span className="font-medium">{row.entry.name}</span>
              </>
            ) : (
              <>
                <EmptySlot round size={22} />
                <span className="text-muted-foreground">Chưa ghi</span>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One kind of stone of a page with what the catalogue says of it, as far as it says. */
type SummedStone = { id?: string | null; count: number; tier?: number | null; stats?: readonly ArcanaStat[] }

/**
 * What a recorded page adds up to, as the game's ring before a page shows it: the level (each stone at its tier) in
 * the ring and, beside it, what the page gives in all, one stat a line. Stones the catalogue gives no figures for add
 * nothing; with none known, the ring stands alone.
 */
export function ArcanaSum({ stones, className }: { stones: readonly SummedStone[]; className?: string }) {
  const known = stones.filter((stone) => stone.id && stone.count > 0)
  if (!known.length) return null
  const page = known.map((stone) => ({ id: stone.id!, count: stone.count }))
  const of = (id: string) => known.find((stone) => stone.id === id)
  return (
    <div className={cn("flex items-start gap-2", className)}>
      <ArcanaLevelRing
        level={arcanaPageLevel(page, (id) => of(id)?.tier)}
        totals={[]}
        locale="vi-VN"
        className="[--aov-arcana-ring-size:30px]"
      />
      <ArcanaTotals totals={arcanaPageTotals(page, (id) => of(id)?.stats)} locale="vi-VN" className="min-w-0 flex-1" />
    </div>
  )
}

/** The arcana page colour by colour, with the stat each kind of stone gives and how many of it. */
export function ArcanaCard({ loadout }: { loadout: GameSeat["arcana"] }) {
  if (loadout.status === "NOT_SHOWN") return <p>Video không hiện bảng ngọc của tuyển thủ này.</p>
  const counts = stoneCounts(loadout)
  const total = loadout.entries.reduce((sum, entry) => sum + entry.count, 0)
  const loose = loadout.entries.filter((entry) => !ARCANA_COLORS.some((color) => color.code === entry.color))
  return (
    <div className="space-y-1.5">
      <p className="font-semibold">
        Bảng ngọc{" "}
        <span className="font-normal text-muted-foreground">
          {total}/{ARCANA_PAGE_SLOTS * 3} viên
        </span>
      </p>
      <ul className="space-y-1.5">
        {ARCANA_COLORS.map((color) => {
          // Stones that look alike sit together, as everywhere else arcana are listed.
          const entries = loadout.entries
            .filter((entry) => entry.color === color.code)
            .sort((a, b) => arcanaSymbolRank(color.code, a.statKeys) - arcanaSymbolRank(color.code, b.statKeys))
          return (
            <li key={color.code} data-arcana={color.code} className="space-y-1">
              <p className="flex items-center gap-1.5">
                <ArcanaMark color={color.code} className="size-4 shrink-0" />
                <span className="font-medium">{color.label}</span>
                <span className="esp-num text-muted-foreground">
                  {counts[color.code]}/{ARCANA_PAGE_SLOTS}
                </span>
              </p>
              {entries.length ? (
                entries.map((entry, index) => (
                  <p key={index} className="flex items-center gap-2 pl-5.5">
                    <HeroIcon hero={entry} size={20} title="" className="rounded-md" />
                    <span className="esp-num w-6 text-muted-foreground">×{entry.count}</span>
                    <span>{arcanaLabel(entry.name)}</span>
                  </p>
                ))
              ) : (
                <p className="flex items-center gap-2 pl-5.5 text-muted-foreground">
                  <EmptySlot size={20} /> Chưa ghi
                </p>
              )}
            </li>
          )
        })}
        {loose.map((entry, index) => (
          <li key={`loose-${index}`} className="text-muted-foreground">
            ×{entry.count} {arcanaLabel(entry.name)}, chưa rõ màu
          </li>
        ))}
      </ul>
      <ArcanaSum stones={loadout.entries} className="border-t pt-2" />
    </div>
  )
}
