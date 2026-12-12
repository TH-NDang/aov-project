import type { CSSProperties } from "react"
import { ArcanaLevelRing, ArcanaRingMark } from "@aov/ui/components/arcana-level-ring"
import { ArcanaPageCard } from "@aov/ui/components/arcana-page-card"
import { ArcanaTotals } from "@aov/ui/components/arcana-totals"
import { arcanaPageLevel, arcanaPageTotals, type ArcanaStat } from "@aov/ui/lib/arcana-totals"
import { arcanaSymbolRank } from "@aov/ui/lib/arcana-symbols"
import { cn } from "@aov/ui/lib/utils"
import type { GameSeat } from "../../model/game-view"
import { ARCANA_COLORS, TIER_NUMERALS } from "../../model/loadout"
import { HeroIcon } from "../primitives"
import { EntityRef } from "./entity-ref"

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

/**
 * A recorded arcana page as the game's level ring: the level its stones add up to, each at its tier, or a faded question
 * mark while no page is recorded.
 */
export function ArcanaPageRing({
  stones,
  tierOf,
  size,
}: {
  stones: readonly { id?: string | null; count: number }[]
  tierOf: (id: string) => number | null | undefined
  size: number
}) {
  const known = stones.flatMap((stone) => (stone.id && stone.count > 0 ? [{ id: stone.id, count: stone.count }] : []))
  return (
    <ArcanaRingMark
      level={known.length ? arcanaPageLevel(known, tierOf) : null}
      locale="vi-VN"
      className="shrink-0"
      style={{ "--aov-arcana-ring-size": `${size}px` } as CSSProperties}
    />
  )
}

/**
 * A recorded page in the card every app shows for an arcana page, each stone opening the same card as the other pieces
 * of a seat; a word where there is no page to show.
 */
export function ArcanaSeatCard({ loadout }: { loadout: GameSeat["arcana"] }) {
  if (loadout.status === "NOT_SHOWN") return <p>Video không hiện bảng ngọc của tuyển thủ này.</p>
  const known = loadout.entries.filter((stone) => stone.id && stone.count > 0)
  if (!known.length) return <p>Chưa ghi bảng ngọc của tuyển thủ này.</p>
  const page = known.map((stone) => ({ id: stone.id!, count: stone.count }))
  const of = (id: string) => known.find((stone) => stone.id === id)
  const order = (stone: (typeof known)[number]) =>
    ARCANA_COLORS.findIndex((color) => color.code === stone.color) * 100 + arcanaSymbolRank(stone.color, stone.statKeys)
  return (
    <ArcanaPageCard
      level={arcanaPageLevel(page, (id) => of(id)?.tier)}
      totals={arcanaPageTotals(page, (id) => of(id)?.stats)}
      pieces={[...known]
        .sort((a, b) => order(a) - order(b))
        .map((stone) => ({
          key: stone.id!,
          name: stone.name,
          iconUrl: stone.iconUrl,
          count: stone.count,
          stats: stone.stats,
        }))}
      peek={(piece, face) => (
        <EntityRef kind="arcana" entity={of(piece.key)}>
          {face}
        </EntityRef>
      )}
      locale="vi-VN"
    />
  )
}
