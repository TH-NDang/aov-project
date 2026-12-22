import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { GameIcon } from "@aov/ui/components/game-icons"
import { HeroMark } from "@aov/ui/components/hero-marks"
import { wikiText } from "../../../context/wiki-context"
import type { HeroSort } from "../../../lib/hero-order"

/** The name of each order of the library, in Vietnamese and in English. */
export const SORT_LABELS: Record<HeroSort, readonly [string, string]> = {
  name: ["Tên A–Z", "Name A–Z"],
  difficulty: ["Độ khó", "Difficulty"],
  tier: ["Tier", "Tier"],
  winRate: ["Tỉ lệ thắng", "Win rate"],
  gold: ["Giá vàng", "Gold price"],
  voucher: ["Giá quân huy", "Voucher price"],
  release: ["Ngày ra mắt", "Release date"],
}

/** The words of an order in the reader's language. */
export const sortName = (locale: string, sort: HeroSort) => wikiText(locale, ...SORT_LABELS[sort])

/**
 * The orders drawn here on a 24 grid, in the colour of the text: the name as an A over a Z beside an arrow down; the
 * tier as a podium with a star over its top step; the release as a calendar page whose one day is marked.
 */
const DRAWN = {
  name: (
    <g fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11 6 3.5 9 11M4.1 8.4h3.8M3 13.5h6L3 20.5h6M17 3.5v16.5m-3.6-3.6 3.6 3.6 3.6-3.6" />
    </g>
  ),
  tier: (
    <>
      <path d="M12 1.6 13.3 4.4 16.3 4.8 14.1 6.8 14.7 9.8 12 8.3 9.3 9.8 9.9 6.8 7.7 4.8 10.7 4.4Z" />
      <rect x="8.6" y="11.2" width="6.8" height="10.2" rx="0.8" />
      <rect x="1.8" y="14.4" width="5.9" height="7" rx="0.8" />
      <rect x="16.3" y="16.6" width="5.9" height="4.8" rx="0.8" />
    </>
  ),
  release: (
    <>
      <path
        fillRule="evenodd"
        d="M5.5 4.5h13a2.5 2.5 0 0 1 2.5 2.5v12.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 19.5V7a2.5 2.5 0 0 1 2.5-2.5Zm-.5 6.2v8.6c0 .4.3.7.7.7h12.6c.4 0 .7-.3.7-.7v-8.6Z"
      />
      <rect x="6.8" y="2" width="2.4" height="5" rx="1.2" />
      <rect x="14.8" y="2" width="2.4" height="5" rx="1.2" />
      <rect x="12.6" y="13.2" width="4" height="4" rx="0.8" />
    </>
  ),
} as const

/**
 * The mark of an order of the library: the coin or the voucher for a price, the difficulty bars of the filters for the
 * difficulty, the trophy for the win rate, and a drawing of its own for the others.
 */
export function HeroSortMark({ sort, size = 18, className }: { sort: HeroSort; size?: number; className?: string }) {
  if (sort === "gold" || sort === "voucher")
    return <GameCurrencyIcon currency={sort} size={size} className={className} />
  if (sort === "difficulty") return <HeroMark name="medium" size={size} className={className} />
  if (sort === "winRate") return <GameIcon name="trophy-cup" size={size} className={className} />
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {DRAWN[sort]}
    </svg>
  )
}
