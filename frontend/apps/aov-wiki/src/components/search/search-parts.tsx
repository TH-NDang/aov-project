import { EntityReferenceArtwork } from "@aov/ui/components/entity-reference-icon"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { GearFrame, type GearKind } from "@aov/ui/components/gear-frame"
import { SkinRankPlate } from "@aov/ui/components/skin-tier-marks"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { highlightParts } from "../../lib/site-search"
import { useBranchTone } from "../../lib/use-branch-tone"
import { HeroGlyph } from "../hero-glyph"
import { PatchName } from "../hero-patch-name"
import { WikiIcon } from "../wiki-icon"
import { WikiImage } from "../wiki-image"
import { WikiTip } from "../wiki-tip"
import type { SearchNote, SearchPicture } from "./search-entries"
import "./search-parts.css"

/** A name with the parts the search matched lit, its own accents kept. */
export function SearchName({ name, search }: { name: string; search: string }) {
  return (
    <>
      {highlightParts(name, search).map((part, index) =>
        part.hit ? (
          <mark key={index} className="wiki-search-hit">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  )
}

const PICTURE_SIZE = { row: 36, chip: 32, card: 64 } as const

/**
 * An item, enchantment, arcana or spell in the shared socket of its kind (`GearFrame`), an enchantment rimmed in its
 * branch's colour: the socket cuts the picture to the game's shape, so no ground of the picture shows around it.
 */
function SearchGear({
  gear,
  src,
  branch,
  size,
}: {
  gear: GearKind
  src?: string
  branch?: string | null
  size: keyof typeof PICTURE_SIZE
}) {
  const tone = useBranchTone(gear === "enchantment")(branch)
  return (
    <GearFrame kind={gear} size={PICTURE_SIZE[size]} empty={!src} tone={tone} className="wiki-search-gear">
      {src && <WikiImage src={src} alt="" frameWidth={size === "card" ? 128 : 80} />}
    </GearFrame>
  )
}

/** The picture at the start of a result: a face, a piece of gear, an icon, a skin's portrait, a mark. */
export function SearchPictureView({
  picture,
  size = "row",
}: {
  picture: SearchPicture
  /** A row of the list, a quick filter's chip or the best answer's card. */
  size?: "row" | "chip" | "card"
}) {
  const frame = size === "card" ? 96 : 48
  switch (picture.type) {
    case "image":
      return (
        <span className="wiki-search-picture" data-shape={picture.shape} data-size={size}>
          {picture.src && (
            <WikiImage className="wiki-search-picture-image" src={picture.src} frameWidth={frame} alt="" />
          )}
        </span>
      )
    case "portrait":
      return (
        <span className="wiki-search-picture" data-shape="portrait" data-size={size}>
          {picture.src && (
            <WikiImage
              className="wiki-search-picture-image"
              src={picture.src}
              focus={picture.focus}
              frameWidth={size === "card" ? 160 : 128}
              alt=""
            />
          )}
        </span>
      )
    case "gear":
      return <SearchGear gear={picture.gear} src={picture.src} branch={picture.branch} size={size} />
    case "entity":
      // A term's own drawn mark stands bare, as on the terms page; other references keep a tile.
      return (
        <span
          className="wiki-search-picture"
          data-shape={picture.entity.kind === "term" ? "bare" : "square"}
          data-size={size}
        >
          <EntityReferenceArtwork entity={picture.entity} className="wiki-search-picture-entity" />
        </span>
      )
    case "glyph":
      return (
        <span className="wiki-search-picture" data-shape="mark" data-size={size}>
          <HeroGlyph name={picture.glyph} />
        </span>
      )
    case "rank":
      return (
        <span className="wiki-search-picture" data-shape="mark" data-size={size}>
          <SkinRankPlate rank={picture.rank} size={size === "card" ? 40 : 26} />
        </span>
      )
    case "icon":
      return (
        <span className="wiki-search-picture" data-shape="mark" data-size={size}>
          <WikiIcon name={picture.icon} size={size === "card" ? 32 : 20} />
        </span>
      )
  }
}

/** What a note says in words, for the card that gives a cut-short result in full; a drawn note has none. */
export function noteWords(note: SearchNote | undefined) {
  return note?.type === "text" ? note.text : undefined
}

/** What a result shows beside its name. */
export function SearchNoteView({ note }: { note: SearchNote }) {
  switch (note.type) {
    case "text":
      return (
        <span className="wiki-search-note" data-cut="">
          {note.text}
        </span>
      )
    case "glyphs":
      return (
        <span className="wiki-search-note wiki-search-note-glyphs">
          {note.glyphs.map(({ glyph, label }) => (
            <WikiTip key={glyph} title={label}>
              <span>
                <HeroGlyph name={glyph} />
                <span className="sr-only">{label}</span>
              </span>
            </WikiTip>
          ))}
        </span>
      )
    case "gold":
      return (
        <span className="wiki-search-note wiki-search-note-gold">
          <GameCurrencyIcon currency="gold" size={14} />
          {formatGameNumber(note.amount)}
        </span>
      )
    case "patch":
      return (
        <span className="wiki-search-note">
          <PatchName patch={note.patch} />
        </span>
      )
  }
}
