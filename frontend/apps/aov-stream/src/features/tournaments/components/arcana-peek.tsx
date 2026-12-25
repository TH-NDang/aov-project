import type { ArcanaAllocation, Catalog, Reference } from "@aov/community-contracts"
import { ArcanaRingMark } from "@aov/ui/components/arcana-level-ring"
import { ArcanaPageCard, type ArcanaGemPeek, type ArcanaPagePiece } from "@aov/ui/components/arcana-page-card"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { useStreamLocale } from "../../../components/stream-locale"
import { arcanaPageSum } from "../../../lib/build-view"
import { findReference, referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { CardArrow } from "../../../components/card-arrow"
import { EntryPeek } from "./entry-peek"
import "./arcana-peek.css"

/**
 * An arcana page as the card every app shows for one reads it: its level and totals, each kind of stone once, and each
 * stone opening the card any piece of a build opens on Stream, with the way to its page on the Wiki.
 */
export function arcanaPageOf(
  stones: ArcanaAllocation[],
  catalog: Catalog,
  text: ReturnType<typeof useStreamLocale>["text"],
) {
  const references = new Map<string, Reference>()
  const pieces: ArcanaPagePiece[] = stones.map((stone, index) => {
    const found = findReference(catalog, "arcana", stone.selection)
    if (found) references.set(stone.selection.id ?? `${index}`, found)
    return {
      key: stone.selection.id ?? `${index}`,
      name: referenceName(catalog, "arcana", stone.selection, text(...UNKNOWN_REFERENCE)),
      iconUrl: found?.iconUrl,
      count: stone.count,
      stats: found?.stats?.map(({ key, value, unit }) => ({ key, value, unit: unit ?? null })),
    }
  })
  const peek: ArcanaGemPeek = (piece, face) => {
    const reference = references.get(piece.key)
    return reference ? (
      <EntryPeek kind="arcana" reference={reference}>
        {face}
      </EntryPeek>
    ) : null
  }
  return { ...arcanaPageSum(stones, catalog), pieces, peek }
}

/**
 * A player's arcana page at a glance: the game's level ring with the page's level. Pointed at, it shows the page's card,
 * its point towards the ring, which glows while the card stands. A finger presses through it to the seat that holds it,
 * whose card lists the stones too.
 */
export function ArcanaPeek({ catalog, stones }: { catalog: Catalog; stones: ArcanaAllocation[] }) {
  const { text, locale } = useStreamLocale()
  const page = arcanaPageOf(stones, catalog, text)
  return (
    <HoverCard openDelay={240} closeDelay={140}>
      <HoverCardTrigger asChild>
        <span className="tn-arcana-peek">
          <ArcanaRingMark level={page.level} locale={locale} />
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
        <ArcanaPageCard {...page} locale={locale} />
      </HoverCardContent>
    </HoverCard>
  )
}
