import type { CSSProperties } from "react"
import type { ArcanaAllocation, Catalog } from "@aov/community-contracts"
import { ArcanaLevelRing } from "@aov/ui/components/arcana-level-ring"
import { ArcanaTotals } from "@aov/ui/components/arcana-totals"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { arcanaSlotPlace } from "@aov/ui/lib/arcana-wheel"
import { useStreamLocale } from "../../../components/stream-locale"
import { arcanaPageSum, arcanaWheel } from "../../../lib/build-view"
import { findReference, referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { CardArrow } from "./card-arrow"
import { ReferenceArt } from "./reference-art"
import "./arcana-wheel.css"

/**
 * An arcana page drawn as the game's wheel: two rings of slots, each colour a third of them, red at the top, every stone
 * in as many slots as the page holds of it. A slot nobody saw stays an empty socket.
 */
function Wheel({ catalog, stones }: { catalog: Catalog; stones: ArcanaAllocation[] }) {
  return (
    <span className="tn-wheel" aria-hidden="true">
      {arcanaWheel(stones, catalog).flatMap(({ color, slots }) =>
        slots.map((stone, index) => {
          const { x, y } = arcanaSlotPlace(color, index)
          const style = { "--slot-x": `${x}%`, "--slot-y": `${y}%` } as CSSProperties
          const picture = stone && findReference(catalog, "arcana", stone)?.iconUrl
          return picture ? (
            <img
              key={`${color}-${index}`}
              className="tn-wheel-gem"
              src={picture}
              alt=""
              loading="lazy"
              decoding="async"
              style={style}
            />
          ) : (
            <span
              key={`${color}-${index}`}
              className="tn-wheel-slot"
              data-filled={!!stone || undefined}
              style={style}
            />
          )
        }),
      )}
    </span>
  )
}

/**
 * A player's arcana page at a glance: a small wheel that, pointed at, shows the page large with each stone once and
 * how many of it there are, then the page's level ring and what it gives in all, the card's point towards the wheel,
 * which is ringed while the card stands. A finger presses through it to the seat that holds it, whose card lists the
 * stones too.
 */
export function ArcanaPeek({ catalog, stones }: { catalog: Catalog; stones: ArcanaAllocation[] }) {
  const { text, locale } = useStreamLocale()
  const sum = arcanaPageSum(stones, catalog)
  return (
    <HoverCard openDelay={240} closeDelay={140}>
      <HoverCardTrigger asChild>
        <span className="tn-arcana-peek">
          <Wheel catalog={catalog} stones={stones} />
        </span>
      </HoverCardTrigger>
      {/* Drawn elsewhere on the page, the card still belongs to the seat: a press on it is no press on the seat. */}
      <HoverCardContent
        side="top"
        align="center"
        sideOffset={10}
        collisionPadding={12}
        className="hub-popover tn-arcana-popup"
        onClick={(event) => event.stopPropagation()}
      >
        <CardArrow />
        <Wheel catalog={catalog} stones={stones} />
        <div>
          <small>{text("Bảng ngọc", "Arcana")}</small>
          <ul>
            {stones.map((stone, index) => (
              <li key={index}>
                <ReferenceArt catalog={catalog} kind="arcana" selection={stone.selection} peek={false} />
                <span>{referenceName(catalog, "arcana", stone.selection, text(...UNKNOWN_REFERENCE))}</span>
                <b>×{stone.count}</b>
              </li>
            ))}
          </ul>
        </div>
        {/* The card already stands open, so the ring needs no card of its own: the totals sit beside it. */}
        <div className="tn-arcana-sum">
          <ArcanaLevelRing level={sum.level} totals={[]} locale={locale} className="tn-arcana-sum-ring" />
          <ArcanaTotals totals={sum.totals} locale={locale} className="tn-arcana-sum-totals" />
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}
