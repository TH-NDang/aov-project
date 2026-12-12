import { useState } from "react"
import { Tooltip as TooltipPrimitive } from "radix-ui"
import { ArcanaLevelRing, ArcanaRingMark } from "./arcana-level-ring"
import { ArcanaTotals } from "./arcana-totals"
import { GearFrame } from "./gear-frame"
import { GearReferenceIcon } from "./gear-reference-icon"
import type { EntityIconResolver } from "./entity-rich-text"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import { formatArcanaTotal, type ArcanaStat } from "@aov/ui/lib/arcana-totals"
import { itemStatDefinitionByCode } from "@aov/ui/lib/item-description"
import { localeText } from "@aov/ui/lib/locale-text"
import "./arcana-page-card.css"

/**
 * One kind of arcana on a page: its name and picture (a picture address, or the Wiki entity whose icon it is), how many
 * slots of the page it fills and what one of it gives.
 */
export interface ArcanaPagePiece {
  key: string
  name: string
  iconUrl?: string | null
  entity?: EntityReference | null
  count: number
  stats?: readonly ArcanaStat[]
}

/**
 * One stone of the page, its count small under it as the game writes it. Pointed at, focused or pressed, it names the
 * stone and what one of it gives.
 */
function Gem({
  piece,
  resolveIcon,
  locale,
}: {
  piece: ArcanaPagePiece
  resolveIcon?: EntityIconResolver
  locale: string
}) {
  const text = localeText(locale)
  const [open, setOpen] = useState(false)
  return (
    <li>
      <TooltipPrimitive.Root open={open} onOpenChange={setOpen}>
        <TooltipPrimitive.Trigger asChild>
          <button
            type="button"
            className="aov-arcana-card-gem"
            aria-label={`${piece.name} ×${piece.count}`}
            onClick={(event) => {
              // A press keeps the name up on a screen with no pointer to hover, where it would close it otherwise.
              event.preventDefault()
              event.stopPropagation()
              setOpen((was) => !was)
            }}
          >
            {piece.entity ? (
              <GearReferenceIcon
                kind="arcana"
                entity={piece.entity}
                resolveIcon={resolveIcon}
                className="aov-arcana-card-gem-art"
              />
            ) : (
              <GearFrame kind="arcana" className="aov-arcana-card-gem-art">
                {piece.iconUrl && <img src={piece.iconUrl} alt="" loading="lazy" decoding="async" />}
              </GearFrame>
            )}
            <small aria-hidden="true">×{piece.count}</small>
          </button>
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content className="aov-arcana-card-tip" side="top" sideOffset={6} collisionPadding={12}>
            <b>{piece.name}</b>
            {piece.stats?.map((stat) => {
              const known = itemStatDefinitionByCode(stat.key)
              return (
                <span key={`${stat.key}|${stat.unit ?? ""}`}>
                  {known ? text(known.vi, known.en) : stat.key.replace(/[-_]/g, " ")} {formatArcanaTotal(stat)}
                </span>
              )
            })}
            <TooltipPrimitive.Arrow className="aov-arcana-card-tip-arrow" width={10} height={5} />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </li>
  )
}

/**
 * An arcana page in one card, the same wherever a page is shown, laid out as the game's Prepare screen lays it out: the
 * level ring, each kind of stone once in a row with how many of it under it, then what the page gives in all.
 */
export function ArcanaPageCard({
  level,
  totals,
  pieces,
  resolveIcon,
  untitled,
  locale,
}: {
  level: number
  totals: readonly ArcanaStat[]
  pieces: readonly ArcanaPagePiece[]
  /** Finds the icons of pieces given as entities, where the app looks them up. */
  resolveIcon?: EntityIconResolver
  /** Leaves out the card's title, where the card stands under a label of its own. */
  untitled?: boolean
  locale: string
}) {
  const text = localeText(locale)
  return (
    <div className="aov-arcana-card">
      {!untitled && <p className="aov-arcana-card-title">{text("Bảng ngọc", "Arcana page")}</p>}
      <div className="aov-arcana-card-page">
        <ArcanaRingMark level={level} locale={locale} className="aov-arcana-card-ring" />
        <TooltipPrimitive.Provider delayDuration={80}>
          <ul className="aov-arcana-card-gems">
            {pieces.map((piece) => (
              <Gem key={piece.key} piece={piece} resolveIcon={resolveIcon} locale={locale} />
            ))}
          </ul>
        </TooltipPrimitive.Provider>
      </div>
      <ArcanaTotals totals={totals} locale={locale} className="aov-arcana-card-totals" />
    </div>
  )
}

/**
 * The level ring before an arcana page that, pointed at, focused or pressed, shows the page's card: where nothing around
 * the ring shows a card of its own.
 */
export function ArcanaPagePeek({
  level,
  totals,
  pieces,
  resolveIcon,
  locale,
  className,
}: {
  level: number
  totals: readonly ArcanaStat[]
  pieces: readonly ArcanaPagePiece[]
  resolveIcon?: EntityIconResolver
  locale: string
  className?: string
}) {
  return (
    <ArcanaLevelRing
      level={level}
      totals={totals}
      locale={locale}
      className={className}
      card={
        pieces.length ? (
          <ArcanaPageCard level={level} totals={totals} pieces={pieces} resolveIcon={resolveIcon} locale={locale} />
        ) : undefined
      }
    />
  )
}
