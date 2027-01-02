import { useState, type ReactElement } from "react"
import { Tooltip as TooltipPrimitive } from "radix-ui"
import { ArcanaLevelRing, ArcanaRingMark } from "./arcana-level-ring"
import { ArcanaTotals } from "./arcana-totals"
import { GearFrame } from "./gear-frame"
import { GearReferenceIcon } from "./gear-reference-icon"
import type { EntityIconResolver } from "./entity-reference-icon"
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
 * The card an app opens for one stone, the same as for any other piece of a build there, with the way to its page:
 * given the stone and its picture, it wraps the picture in that card. Without one, or where it gives none, the stone
 * shows its name and what one of it gives.
 */
export type ArcanaGemPeek = (piece: ArcanaPagePiece, face: ReactElement) => ReactElement | null

/** The picture of one stone, cut round as the game draws it. */
function GemArt({ piece, resolveIcon }: { piece: ArcanaPagePiece; resolveIcon?: EntityIconResolver }) {
  return piece.entity ? (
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
  )
}

/**
 * One stone of the page, its count small under it as the game writes it. Pointed at, focused or pressed, the stone
 * opens the app's card for it where the app gives one, and otherwise names the stone and what one of it gives; the
 * light around it, like the card's point, follows the round stone and leaves the count out.
 */
function Gem({
  piece,
  resolveIcon,
  peek,
  locale,
}: {
  piece: ArcanaPagePiece
  resolveIcon?: EntityIconResolver
  peek?: ArcanaGemPeek
  locale: string
}) {
  const text = localeText(locale)
  const [open, setOpen] = useState(false)
  const label = `${piece.name} ×${piece.count}`
  const hosted = peek?.(
    piece,
    <span className="aov-arcana-card-gem" role="img" aria-label={label}>
      <GemArt piece={piece} resolveIcon={resolveIcon} />
    </span>,
  )
  return (
    <li className="aov-arcana-card-stone">
      {hosted ?? (
        <TooltipPrimitive.Root open={open} onOpenChange={setOpen}>
          <TooltipPrimitive.Trigger asChild>
            <button
              type="button"
              className="aov-arcana-card-gem"
              aria-label={label}
              onClick={(event) => {
                // A press keeps the name up on a screen with no pointer to hover, where it would close it otherwise.
                event.preventDefault()
                event.stopPropagation()
                setOpen((was) => !was)
              }}
            >
              <GemArt piece={piece} resolveIcon={resolveIcon} />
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
      )}
      <small className="aov-arcana-card-count" aria-hidden="true">
        ×{piece.count}
      </small>
    </li>
  )
}

/**
 * An arcana page in one card, the same wherever a page is shown, laid out as the game's Prepare screen lays it out: the
 * level ring, each kind of stone once in a row with how many of it under it, then what the page gives in all. `brief`
 * is the page in one line: smaller, each count beside its stone, and what the page gives behind the ring, for a card
 * that tells of more than the page.
 */
export function ArcanaPageCard({
  level,
  totals,
  pieces,
  resolveIcon,
  peek,
  untitled,
  brief,
  locale,
}: {
  level: number
  totals: readonly ArcanaStat[]
  pieces: readonly ArcanaPagePiece[]
  /** Finds the icons of pieces given as entities, where the app looks them up. */
  resolveIcon?: EntityIconResolver
  /** The app's own card for a stone, with the way to its page. */
  peek?: ArcanaGemPeek
  /** Leaves out the card's title, where the card stands under a label of its own. */
  untitled?: boolean
  brief?: boolean
  locale: string
}) {
  const text = localeText(locale)
  return (
    <div className="aov-arcana-card" data-brief={brief || undefined}>
      {!untitled && <p className="aov-arcana-card-title">{text("Bảng ngọc", "Arcana page")}</p>}
      <div className="aov-arcana-card-page">
        {brief ? (
          <ArcanaLevelRing level={level} totals={totals} locale={locale} className="aov-arcana-card-ring" />
        ) : (
          <ArcanaRingMark level={level} locale={locale} className="aov-arcana-card-ring" />
        )}
        <TooltipPrimitive.Provider delayDuration={80}>
          <ul className="aov-arcana-card-gems">
            {pieces.map((piece) => (
              <Gem key={piece.key} piece={piece} resolveIcon={resolveIcon} peek={peek} locale={locale} />
            ))}
          </ul>
        </TooltipPrimitive.Provider>
      </div>
      {!brief && <ArcanaTotals totals={totals} locale={locale} className="aov-arcana-card-totals" />}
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
  peek,
  locale,
  className,
}: {
  level: number
  totals: readonly ArcanaStat[]
  pieces: readonly ArcanaPagePiece[]
  resolveIcon?: EntityIconResolver
  peek?: ArcanaGemPeek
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
          <ArcanaPageCard
            level={level}
            totals={totals}
            pieces={pieces}
            resolveIcon={resolveIcon}
            peek={peek}
            locale={locale}
          />
        ) : undefined
      }
    />
  )
}
