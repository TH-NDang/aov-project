import type { ReactElement, ReactNode } from "react"
import type { Catalog, Selection } from "@aov/community-contracts"
import { GearFrame, gearKindOf } from "@aov/ui/components/gear-frame"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import {
  findReference,
  nameInitials,
  referenceName,
  UNKNOWN_REFERENCE,
  type CatalogKind,
} from "../../../lib/tournament-model"
import { EntryPeek } from "./entry-peek"
import { Tip } from "../../../components/stream-tip"
import "./reference-art.css"

/**
 * The picture of a hero, an item or another catalogue entry. An entry without a picture shows two letters of its name
 * on a quiet tile, so a row of picks keeps its shape. Gear (an item, an enchantment, an arcana or a spell) sits in the
 * socket the Wiki and Admin draw it in, which gives it the game's shape and a rim, an enchantment's in its branch's
 * colour. An entry the Wiki knows shows its
 * card when pointed at, with the way to its page there; `peek` false keeps the picture still where a card would only
 * be in the way, and `told` leaves out its tip too, for a picture inside something that tells of the entry already.
 */
export function ReferenceArt({
  catalog,
  kind,
  selection,
  className = "",
  peek = true,
  told = false,
}: {
  catalog: Catalog
  kind: CatalogKind
  selection?: Selection | null
  className?: string
  peek?: boolean
  told?: boolean
}) {
  const { text } = useStreamLocale()
  const reference = findReference(catalog, kind, selection)
  const name = referenceName(catalog, kind, selection, text(...UNKNOWN_REFERENCE))
  const card = peek && !told && !!reference
  const gear = gearKindOf(kind)
  const branch = kind === "enchantments" ? reference?.branchCode : null
  const tone = branch ? enchantmentBranchColor({ code: branch, color: null }) : undefined
  const picture = reference?.iconUrl ? (
    <StreamImage src={reference.iconUrl} name={name} />
  ) : (
    <span className="reference-art-initials" role="img" aria-label={name}>
      {nameInitials(name)}
    </span>
  )
  const art = (
    <Tip label={card || told ? undefined : name}>
      <span className={`reference-art ${className}`} data-gear={gear}>
        {gear ? (
          <GearFrame kind={gear} tone={tone} className="reference-art-gear">
            {picture}
          </GearFrame>
        ) : (
          picture
        )}
      </span>
    </Tip>
  )
  return card ? (
    <EntryPeek kind={kind} reference={reference}>
      {art}
    </EntryPeek>
  ) : (
    art
  )
}

/**
 * Something that tells of one catalogue entry, such as its picture with a count under it, showing the entry's card when
 * pointed at, with what this place adds about it (`extra`); an entry the Wiki does not know shows its name and that in a
 * tip. The picture inside is `told`, so it opens nothing of its own.
 */
export function ReferencePeek({
  catalog,
  kind,
  selection,
  extra,
  children,
}: {
  catalog: Catalog
  kind: CatalogKind
  selection?: Selection | null
  extra?: ReactNode
  children: ReactElement
}) {
  const { text } = useStreamLocale()
  const reference = findReference(catalog, kind, selection)
  if (reference)
    return (
      <EntryPeek kind={kind} reference={reference} extra={extra}>
        {children}
      </EntryPeek>
    )
  return (
    <Tip label={referenceName(catalog, kind, selection, text(...UNKNOWN_REFERENCE))} line={extra}>
      {children}
    </Tip>
  )
}
