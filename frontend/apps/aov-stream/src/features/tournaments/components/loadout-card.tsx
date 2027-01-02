import type { ReactNode } from "react"
import { Link } from "react-router"
import type {
  Catalog,
  EnchantmentAllocation,
  GameSide,
  Loadout,
  Participant,
  PublishedGame,
} from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { ArcanaPageCard } from "@aov/ui/components/arcana-page-card"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { arcanaStones, emblemSet, isRecorded, type BuildView } from "../../../lib/build-view"
import { laneInline } from "../../../lib/feed-words"
import { seatKey } from "../../../lib/shared-moment"
import { clock, OBSERVATION_NAMES, present, referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { BuildOrder, HeldItems } from "./build-items"
import { heroHref, nicknameOf, SeatNames } from "./loadout-names"
import { arcanaPageOf } from "./arcana-peek"
import { EmblemCluster } from "./emblem-set"
import { MomentShare } from "./moment-share"
import { ReferenceArt } from "./reference-art"
import "./loadout-card.css"

type Say = (vi: string, en: string) => string

/** A few words where a part is not recorded. */
function NotKnown() {
  const { text } = useStreamLocale()
  return <p>{text("Chưa rõ", "Not known")}</p>
}

/** One part of the kit beside the items; `caveat` says what its record lacks when its mark is pointed at or tapped. */
function Kit({
  label,
  caveat,
  whole,
  children,
}: {
  label: string
  caveat?: string | null
  /** Takes the width of the card. */
  whole?: boolean
  children: ReactNode
}) {
  return (
    <div data-whole={whole || undefined}>
      <dt>
        {label}
        {caveat && (
          <Tip label={caveat}>
            <span className="tn-loadout-caveat" role="img" aria-label={caveat}>
              <StreamIcon name="info" size={13} />
            </span>
          </Tip>
        )}
      </dt>
      <dd>{children}</dd>
    </div>
  )
}

/** What a loadout lacks: in the words of its record, or that the source showed a part of it. */
const caveatOf = ({ status, note }: Loadout<unknown>, text: Say) =>
  note?.trim() || (status === "PARTIAL" ? text(...OBSERVATION_NAMES.PARTIAL) : null)

/**
 * The emblems of a player as the lineup draws them, larger, and beside them their names: the main one first with the
 * rest of its branch, then the secondary branch. A whole set takes the width of the card.
 */
function Enchantments({ catalog, seat }: { catalog: Catalog; seat: Participant }) {
  const { text } = useStreamLocale()
  const set = emblemSet(seat)
  const label = text("Phù hiệu", "Enchantments")
  if (!set)
    return (
      <Kit label={label}>
        <NotKnown />
      </Kit>
    )
  const names = (entries: EnchantmentAllocation[]) =>
    entries.map((entry) => referenceName(catalog, "enchantments", entry.selection, text(...UNKNOWN_REFERENCE)))
  const [main, ...rest] = names(set.main)
  return (
    <Kit label={label} whole={set.whole} caveat={caveatOf(seat.enchantments, text)}>
      <div className="tn-loadout-emblems" data-whole={set.whole || undefined}>
        {/* The names beside the pictures say what they show. */}
        <span aria-hidden="true">
          <EmblemCluster catalog={catalog} set={set} />
        </span>
        <p>
          {main && (
            <span>
              <b>{main}</b>
              {rest.length > 0 && `, ${rest.join(", ")}`}
            </span>
          )}
          {set.secondary.length > 0 && (
            <span>
              <small>{text("Nhánh phụ", "Secondary")}</small> {names(set.secondary).join(", ")}
            </span>
          )}
        </p>
      </div>
    </Kit>
  )
}

/** When the source showed the inventory that stands in for the items nobody wrote down, and what it lacks. */
function inventoryNote({ atSeconds, unread, note }: BuildView, duration: number | null | undefined, text: Say) {
  const at = clock(atSeconds ?? 0)
  return [
    atSeconds === duration
      ? text("Trang bị lúc ván kết thúc", "Items when the game ended")
      : text(`Trang bị lúc ${at}`, `Items at ${at}`),
    unread > 0 && text(`${unread} ô chưa rõ`, `${unread} ${unread === 1 ? "slot" : "slots"} not known`),
    note,
  ]
    .filter(Boolean)
    .join(". ")
}

/**
 * The items of a player: what they ended with, then every item in the order bought, where there were more. An inventory the source showed stands in, with when it was shown, while nobody wrote the items down.
 */
function Items({ game, build }: { game: PublishedGame; build: BuildView | null }) {
  const { text } = useStreamLocale()
  const { catalog, content } = game
  return (
    <section className="tn-loadout-items" aria-label={text("Trang bị", "Items")}>
      {!build ? (
        <p>{text("Chưa ghi trang bị.", "Items are not recorded yet.")}</p>
      ) : (
        <>
          {build.source === "INVENTORY" && <p>{inventoryNote(build, content.durationSeconds, text)}</p>}
          {build.end.length > 0 ? (
            <HeldItems catalog={catalog} held={build.end} />
          ) : (
            !build.unread && <p>{text("Không có trang bị", "No items")}</p>
          )}
          {build.path.length > build.end.length && <BuildOrder catalog={catalog} path={build.path} />}
        </>
      )}
    </section>
  )
}

/** The pages of the player and the hero, as rows large enough for a finger. */
function Doors({ game, seat, hero }: { game: PublishedGame; seat: Participant; hero: string }) {
  const { text } = useStreamLocale()
  const nickname = nicknameOf(game, seat)
  const href = heroHref(game, seat)
  return (
    <p className="tn-loadout-doors">
      {nickname && (
        <Link to={`/players/${seat.playerId}`}>
          {text(`Trang của ${nickname}`, `${nickname}'s page`)}
          <StreamIcon name="chevronRight" size={16} />
        </Link>
      )}
      {href && (
        <Link to={href}>
          {text(`${hero} ở giải này`, `${hero} in this tournament`)}
          <StreamIcon name="chevronRight" size={16} />
        </Link>
      )}
    </p>
  )
}

/**
 * Everything recorded of one player of a game: the items they ended with and the order they were bought in, then the
 * spell, the enchantments by branch and the stones of the arcana page with how many of each. `build` are the
 * items the lineup shows at the moment. Its share button passes on this player's build of this very game.
 */
export function LoadoutCard({
  game,
  side,
  seat,
  build,
}: {
  game: PublishedGame
  side: GameSide
  seat: Participant
  build: BuildView | null
}) {
  const { text, locale } = useStreamLocale()
  const wide = usePageLayout() === "wide"
  const { catalog } = game
  const team = game.teams[side.teamId]
  const stones = arcanaStones(seat, catalog)
  const recorded = !!build || isRecorded(seat, catalog)
  return (
    <div className="tn-loadout-card">
      <header>
        <span className="tn-loadout-face" data-side={side.side} aria-hidden="true">
          <ReferenceArt catalog={catalog} kind="heroes" selection={seat.hero} />
        </span>
        <SeatNames
          game={game}
          seat={seat}
          linked={wide}
          mvp
          beside={wide ? [laneInline(seat.lane, text), team?.shortName || team?.name].filter(Boolean).join(", ") : ""}
        />
        {recorded && (
          <MomentShare
            game={game}
            address={{ game: game.content.number, player: seatKey({ side, seat }) }}
            label={text("Chia sẻ build này", "Share this build")}
            className="hub-icon-button hub-share tn-loadout-share"
          />
        )}
      </header>
      {recorded ? (
        <>
          <Items game={game} build={build} />
          <dl>
            <Kit label={text("Phụ trợ", "Spell")}>
              {present(seat.spell) ? (
                <div className="tn-loadout-talent">
                  <ReferenceArt catalog={catalog} kind="spells" selection={seat.spell} />
                  <b>{referenceName(catalog, "spells", seat.spell, text(...UNKNOWN_REFERENCE))}</b>
                </div>
              ) : (
                <NotKnown />
              )}
            </Kit>
            <Enchantments catalog={catalog} seat={seat} />
            {stones.length > 0 && (
              <Kit label={text("Bảng ngọc", "Arcana")} caveat={caveatOf(seat.arcana, text)}>
                <ArcanaPageCard {...arcanaPageOf(stones, catalog, text)} untitled brief locale={locale} />
              </Kit>
            )}
          </dl>
        </>
      ) : (
        <p className="tn-loadout-nothing">
          {text("Chưa ghi trang bị, phụ trợ và phù hiệu.", "Items, spell and enchantments are not recorded yet.")}
        </p>
      )}
      {!wide && (
        <Doors game={game} seat={seat} hero={referenceName(catalog, "heroes", seat.hero, text(...UNKNOWN_REFERENCE))} />
      )}
    </div>
  )
}
