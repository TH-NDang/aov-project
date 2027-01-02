import { useState, type ReactElement } from "react"
import { useQuery } from "@tanstack/react-query"
import type { PublishedGame } from "@aov/community-contracts"
import { DialogTrigger } from "@aov/ui/components/public-overlay"
import {
  PartChoice,
  PictureShare,
  PictureShareSheet,
  SKIN_WIDTH,
  SkinChoice,
  toggled,
} from "@aov/ui/components/picture-share"
import { StoredPicture } from "../../../components/stored-picture"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { streamLink } from "../../../components/stream-share-button"
import { Tip } from "../../../components/stream-tip"
import { arcanaStones, buildOf, emblemSet } from "../../../lib/build-view"
import { heroSkinsQuery } from "../../../lib/hero-skins"
import { TALL_LOOK, USUAL_LOOK, type LookPart, type NamedPart, type PlayerLook } from "../../../lib/player-look"
import { gameCardPath, momentMeta, seatPlayer, sharedGame } from "../../../lib/seo/moment-meta"
import { seatKey, type GameSeat } from "../../../lib/shared-moment"
import { findReference, present } from "../../../lib/tournament-model"

/** The parts of a player's build that its picture can show besides the items. */
const PARTS: readonly { part: LookPart; name: readonly [string, string] }[] = [
  { part: "spell", name: ["Phụ trợ", "Spell"] },
  { part: "emblems", name: ["Phù hiệu", "Enchantments"] },
  { part: "arcana", name: ["Bảng ngọc", "Arcana"] },
  { part: "order", name: ["Thứ tự mua", "Buying order"] },
]
const ITEMS: { part: NamedPart; name: readonly [string, string] } = { part: "items", name: ["Trang bị", "Items"] }

const SheetTip = ({ title, children }: { title: string; children: ReactElement }) => <Tip label={title}>{children}</Tip>

type Shared = { game: PublishedGame; own: GameSeat }

/**
 * Shares a player's build of one game as the Wiki shares a build: a button, and the sheet with the picture that its link
 * shows, live as the hero's skin and the parts to show are chosen. What was built in a real game is a record, so nobody
 * adds words of their own beside the player's name.
 */
export function BuildShare({ game, own, className }: Shared & { className: string }) {
  const { text } = useStreamLocale()
  const label = text("Chia sẻ build này", "Share this build")
  const player = seatPlayer(game, own)
  const title = player
    ? text(`Chia sẻ build của ${player}`, `Share ${player}'s build`)
    : text("Chia sẻ build", "Share the build")
  return (
    <PictureShare title={title} sheet={() => <ShareSheet game={game} own={own} />}>
      <Tip label={label} side="bottom">
        <DialogTrigger className={className} aria-label={label}>
          <StreamIcon name="share" size={18} />
        </DialogTrigger>
      </Tip>
    </PictureShare>
  )
}

function ShareSheet({ game, own }: Shared) {
  const { text, languageTag: locale } = useStreamLocale()
  const [tall, setTall] = useState(false)
  // Each shape of the picture has its own choices; the link keeps those of the wide one, which it shows.
  const [looks, setLooks] = useState<{ wide: PlayerLook; tall: PlayerLook }>({ wide: USUAL_LOOK, tall: TALL_LOOK })
  const { catalog, content } = game
  const { seat } = own
  const hero = findReference(catalog, "heroes", seat.hero)
  const { data: skins } = useQuery(heroSkinsQuery(hero?.code, locale))

  const sharedAs = (look: PlayerLook) => sharedGame(game, { game: content.number, player: seatKey(own), look }, locale)
  const shape = tall ? "tall" : "wide"
  const look = looks[shape]
  const change = (next: Partial<PlayerLook>) => setLooks({ ...looks, [shape]: { ...look, ...next } })
  const meta = momentMeta(sharedAs(looks.wide), { locale })

  const has: Record<LookPart, boolean> = {
    spell: present(seat.spell),
    emblems: !!emblemSet(seat),
    arcana: arcanaStones(seat, catalog).length > 0,
    order: !!buildOf(seat, catalog)?.path.length,
  }
  const offered = PARTS.filter(({ part }) => has[part])
  const nameable = offered.flatMap(({ part, name }) => (part === "order" ? [] : [{ part, name }]))

  return (
    <PictureShareSheet
      tall={tall}
      onTall={setTall}
      picture={gameCardPath(sharedAs(look), locale.startsWith("en") ? "en" : "vi", tall)}
      alt={meta.title}
      file={`build-${hero?.code ?? "game"}-${content.number}`}
      link={{ url: streamLink(meta.sharedPath ?? meta.path), title: meta.title }}
      Tip={SheetTip}
    >
      {!!skins?.length && (
        <SkinChoice
          options={[
            { key: null, name: text("Mặc định", "Default"), src: hero?.iconUrl ?? undefined },
            ...skins.map(({ skinKey, name, portrait, art }) => ({
              key: skinKey,
              name,
              src: (portrait ?? art)?.currentVersion?.url,
            })),
          ]}
          chosen={look.skin}
          // Both shapes wear the same skin.
          onChoose={(skin) => setLooks({ wide: { ...looks.wide, skin }, tall: { ...looks.tall, skin } })}
          picture={(src) => <StoredPicture src={src} drawn={SKIN_WIDTH} alt="" />}
        />
      )}
      <PartChoice
        legend={text("Hiện trên ảnh", "On the picture")}
        parts={offered}
        chosen={look.parts}
        onToggle={(part) => change({ parts: toggled(look.parts, part) })}
      />
      <PartChoice
        legend={text("Kèm tên", "With names")}
        parts={[ITEMS, ...nameable]}
        chosen={look.names}
        has={(part) => part === "items" || look.parts.includes(part)}
        onToggle={(part) => change({ names: toggled(look.names, part) })}
      />
    </PictureShareSheet>
  )
}
