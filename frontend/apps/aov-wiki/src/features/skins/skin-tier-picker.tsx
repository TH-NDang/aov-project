import { useRef, useState, type ReactNode } from "react"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { SKIN_RANK_LETTERS, SkinObtainMedal, SkinRankPlate, SkinThemeMedal } from "@aov/ui/components/skin-tier-marks"
import { marketMarkName } from "../../components/skin-markets"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { MarketFlag } from "../../context/wiki-preferences"
import type { MarketMark } from "../../lib/skin-markets"
import type { ObtainWay, TierOption } from "../../lib/skin-tiers"
import "./skin-tier-picker.css"
import { WikiTip } from "../../components/wiki-tip"

type Text = ReturnType<typeof useWikiText>

/** What a tier choice is called: the rank as the game writes it, or the theme's name. */
export function tierName(option: TierOption, text: Text) {
  return option.kind === "rank" ? `${text("Bậc", "Tier")} ${SKIN_RANK_LETTERS[option.rank]}` : option.name
}

/** The shared picture of a tier choice: one plate for every label of a rank, one medal for every label of a theme. */
export function TierMark({ option, size = 24 }: { option: TierOption; size?: number }) {
  return option.kind === "rank" ? (
    <SkinRankPlate rank={option.rank} size={size} />
  ) : (
    <SkinThemeMedal theme={option.group} size={size} />
  )
}

export function obtainName(way: ObtainWay, text: Text) {
  switch (way) {
    case "voucher":
      return text("Quân huy", "Vouchers")
    case "event":
      return text("Sự kiện", "Events")
    case "battle-pass":
      return text("Sổ sứ mệnh", "Battle Pass")
    case "rank-reward":
      return text("Thưởng hạng", "Rank Rewards")
    case "not-open":
      return text("Chưa mở bán", "Not on sale")
    case "other":
      return text("Cách khác", "Other ways")
  }
}

/** The picture of a way to obtain a skin; the battle pass and rank rewards share their theme's medal. */
export function ObtainMark({ way, size = 24 }: { way: ObtainWay; size?: number }) {
  if (way === "voucher") return <GameCurrencyIcon currency="voucher" size={size} />
  if (way === "battle-pass") return <SkinThemeMedal theme="theme-so-su-menh" size={size} />
  if (way === "rank-reward") return <SkinThemeMedal theme="theme-thuong-hang" size={size} />
  return <SkinObtainMedal way={way} size={size} />
}

/** One choice: its picture and, unless the picture says it, its name. Pressing the chosen one clears it. */
function Choice({
  pressed,
  label,
  showLabel,
  onPress,
  children,
}: {
  pressed: boolean
  label: string
  showLabel: boolean
  onPress: () => void
  children: ReactNode
}) {
  return (
    <WikiTip disabled={showLabel} title={label}>
      <button
        type="button"
        className="wiki-tier-choice"
        aria-pressed={pressed}
        aria-label={showLabel ? undefined : label}
        onClick={onPress}
      >
        {children}
        {showLabel && <span>{label}</span>}
      </button>
    </WikiTip>
  )
}

/**
 * Every tier choice: the ranks as one ladder of plates, then the themes with their medals. Picking the chosen one
 * again clears it.
 */
export function TierChoices({
  options,
  value,
  onChange,
  layout,
}: {
  options: TierOption[]
  value: string
  onChange: (value: string) => void
  /** Wide in the toolbar's panel, compact in the phone's filter sheet. */
  layout: "wide" | "compact"
}) {
  const text = useWikiText()
  const ranks = options.filter((option) => option.kind === "rank")
  const themes = options.filter((option) => option.kind === "theme")
  const pick = (option: TierOption) => onChange(option.value === value ? "" : option.value)
  return (
    <div className="wiki-tier-choices" data-layout={layout}>
      {!!ranks.length && (
        <div className="wiki-tier-ranks" role="group" aria-label={text("Bậc", "Tiers")}>
          {ranks.map((option) => (
            <Choice
              key={option.value}
              pressed={option.value === value}
              label={tierName(option, text)}
              showLabel={false}
              onPress={() => pick(option)}
            >
              <TierMark option={option} size={28} />
            </Choice>
          ))}
        </div>
      )}
      {!!themes.length && (
        <div className="wiki-tier-themes" role="group" aria-label={text("Nhóm", "Groups")}>
          {themes.map((option) => (
            <Choice
              key={option.value}
              pressed={option.value === value}
              label={tierName(option, text)}
              showLabel
              onPress={() => pick(option)}
            >
              <TierMark option={option} size={24} />
            </Choice>
          ))}
        </div>
      )}
    </div>
  )
}

/** Every way to obtain a skin that some skin has, each with its picture. */
export function ObtainChoices({
  options,
  value,
  onChange,
  layout,
}: {
  options: ObtainWay[]
  value: string
  onChange: (value: string) => void
  layout: "wide" | "compact"
}) {
  const text = useWikiText()
  return (
    <div className="wiki-tier-choices" data-layout={layout}>
      <div className="wiki-tier-themes" role="group" aria-label={text("Cách sở hữu", "How to get")}>
        {options.map((way) => (
          <Choice
            key={way}
            pressed={way === value}
            label={obtainName(way, text)}
            showLabel
            onPress={() => onChange(way === value ? "" : way)}
          >
            <ObtainMark way={way} size={24} />
          </Choice>
        ))}
      </div>
    </div>
  )
}

/** The picture of a market mark: the reader's own flag, or a globe for what only the others have. */
export function MarketMarkIcon({ mark, size }: { mark: MarketMark; size: number }) {
  const { region } = useWikiContext()
  return mark === "only-here" ? <MarketFlag code={region} /> : <WikiIcon name="globe" size={size} />
}

/** What sets a skin apart by market: the ones the reader's market never got, and the ones only it has. */
export function MarketChoices({
  options,
  value,
  onChange,
  layout,
}: {
  options: MarketMark[]
  value: string
  onChange: (value: string) => void
  layout: "wide" | "compact"
}) {
  const text = useWikiText()
  const { region } = useWikiContext()
  return (
    <div className="wiki-tier-choices" data-layout={layout}>
      <div className="wiki-market-marks" role="group" aria-label={text("Khu vực", "Region")}>
        {options.map((mark) => (
          <Choice
            key={mark}
            pressed={mark === value}
            label={marketMarkName(mark, region, text)}
            showLabel
            onPress={() => onChange(mark === value ? "" : mark)}
          >
            <MarketMarkIcon mark={mark} size={18} />
          </Choice>
        ))}
      </div>
    </div>
  )
}

/**
 * A filter of the wide toolbar whose choices are pictures: a button that names what is chosen, a panel of choices
 * that closes once one is picked, and a way to clear it without opening the panel.
 */
export function PictureFilter({
  label,
  icon,
  chosen,
  value,
  onChange,
  children,
}: {
  label: string
  /** The filter's mark while nothing is chosen. */
  icon: ReactNode
  /** The chosen choice's picture and name. */
  chosen?: { mark: ReactNode; name: string; markOnly?: boolean }
  value: string
  onChange: (value: string) => void
  children: (pick: (value: string) => void) => ReactNode
}) {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const name = label.toLocaleLowerCase()
  return (
    <div ref={root} className="wiki-skin-filter" data-active={!!value || undefined}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="wiki-tier-trigger"
            aria-label={`${text("Lọc theo", "Filter by")} ${name}${chosen ? `: ${chosen.name}` : ""}`}
          >
            {chosen ? chosen.mark : icon}
            {!chosen?.markOnly && <span>{chosen ? chosen.name : label}</span>}
            <WikiIcon name="chevron" size={16} className="wiki-tier-trigger-chevron" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" drawerTitle={label} className="wiki-tier-panel">
          {children((next) => {
            onChange(next)
            setOpen(false)
          })}
        </PopoverContent>
      </Popover>
      {!!value && (
        <WikiTip title={text("Bỏ lọc", "Clear the filter")} line={name}>
          <button
            type="button"
            className="wiki-skin-filter-clear"
            aria-label={`${text("Bỏ lọc theo", "Clear the filter by")} ${name}`}
            onClick={() => {
              // The button goes away with the choice, so the focus moves to the filter it belonged to.
              root.current?.querySelector<HTMLElement>(".wiki-tier-trigger")?.focus()
              onChange("")
            }}
          >
            <WikiIcon name="close" size={14} />
          </button>
        </WikiTip>
      )}
    </div>
  )
}
