import type { CSSProperties, ReactNode } from "react"
import { Check, LayoutGrid } from "lucide-react"
import { GameIcon, type GameIconName } from "@aov/ui/components/game-icons"
import { cn } from "@aov/ui/lib/utils"
import { formatNumber } from "@/lib/text"
import { HeroLanguageIcon } from "@/features/publishing/components/editing/hero-language-picker"
import { catalogLanguageName } from "@/features/terminology/catalog-languages"
import "./coverage-parts.css"

/** A bar filled to `value` percent, gold while work remains and green once it is done. */
export function CoverageMeter({ value, className }: { value: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("trans-meter", className)}
      data-done={value >= 100 || undefined}
      style={{ "--trans-fill": `${value}%` } as CSSProperties}
    />
  )
}

/** One language as a plate of the game's menus: its flag, its name, how much is written in it and what is left. */
export function LanguagePlate({
  locale,
  value,
  missing,
  unit,
  active,
  onSelect,
}: {
  locale: string
  value: number
  missing: number
  /** The word for what `missing` counts, entries or phrases, as the page names them. */
  unit: string
  active?: boolean
  onSelect?: () => void
}) {
  const body = (
    <>
      <span className="trans-language-head">
        <HeroLanguageIcon locale={locale} />
        <span className="trans-language-name">{catalogLanguageName(locale)}</span>
      </span>
      <span className="trans-language-value">{formatNumber(value)}%</span>
      <CoverageMeter value={value} />
      <span className="trans-language-left">
        {missing ? (
          `Còn ${formatNumber(missing)} ${unit}`
        ) : (
          <>
            <Check className="size-3.5" aria-hidden /> Đủ
          </>
        )}
      </span>
    </>
  )
  if (!onSelect) return <div className="trans-language">{body}</div>
  return (
    <button type="button" className="trans-language" aria-pressed={!!active} onClick={onSelect}>
      {body}
    </button>
  )
}

/** A mark in a round socket, as the game frames its icons; a null icon stands for every part at once. */
export function CoverageSocket({ icon, small }: { icon: GameIconName | null; small?: boolean }) {
  return (
    <span className="trans-socket" data-small={small || undefined} aria-hidden>
      {icon ? <GameIcon name={icon} size={small ? 18 : 20} /> : <LayoutGrid className="size-5" />}
    </span>
  )
}

/**
 * A part of the catalogs or of the interface, with its mark and how many of its entries need work. A `rail` tile sits in
 * the column beside a list on a wide screen and turns into a framed chip on a phone; a `chip` tile is framed on both.
 */
export function CoverageTile({
  icon,
  label,
  value,
  missing,
  active,
  look,
  onSelect,
}: {
  icon: GameIconName | null
  label: ReactNode
  value: number
  missing: number
  active: boolean
  look: "rail" | "chip"
  onSelect: () => void
}) {
  return (
    <button type="button" className="trans-tile" data-look={look} aria-pressed={active} onClick={onSelect}>
      <CoverageSocket icon={icon} />
      <span className="trans-tile-label">{label}</span>
      <span className="trans-tile-count" data-done={!missing || undefined}>
        {missing ? (
          <>
            <span className="sr-only">còn </span>
            {formatNumber(missing)}
          </>
        ) : (
          <>
            <Check className="size-3.5" aria-hidden />
            <span className="sr-only">đủ</span>
          </>
        )}
      </span>
      <CoverageMeter value={value} className="trans-tile-meter" />
    </button>
  )
}

/** Said once when a list has nothing left in it. */
export const CoverageEmpty = ({ children }: { children: ReactNode }) => (
  <p className="trans-empty type-body">{children}</p>
)
