import { useMemo, useState } from "react"
import type { GameSide, PublishedGame } from "@aov/community-contracts"
import { BAN_FACE, BanSign, DRAFT_ROW } from "@aov/ui/components/draft-marks"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { Tip } from "../../../components/stream-tip"
import { useStreamLocale } from "../../../components/stream-locale"
import { banPlaces, inventoryTimes, seatParts } from "../../../lib/build-view"
import { laneName } from "../../../lib/feed-words"
import { draftTurns, laneDuels } from "../../../lib/series-model"
import { present, seriesSides } from "../../../lib/tournament-model"
import { countsAt } from "../../../lib/watch-place"
import { storyOf } from "../../../lib/watch-story"
import { GameClock } from "./game-clock"
import { nicknameOf } from "./loadout-names"
import { LoadoutSeat } from "./loadout-seat"
import { TeamName } from "../../../components/team-name"
import { ReferenceArt } from "./reference-art"
import { WatchVersus } from "./watch-versus"
import "./game-lineup.css"

type Slot = "a" | "b"
type DraftTurns = ReturnType<typeof draftTurns>

/** The turn of the draft a hero was banned at, under its picture; pointed at, it says so in words. */
function BanTurn({ turn }: { turn: number | null }) {
  const { text } = useStreamLocale()
  if (!turn) return null
  return (
    <>
      <Tip label={text(`Cấm ở lượt ${turn}`, `Banned at turn ${turn}`)}>
        <small className="tn-ban-turn" aria-hidden="true">
          {turn}
        </small>
      </Tip>
      <span className="sr-only">{text(`lượt ${turn}`, `turn ${turn}`)}</span>
    </>
  )
}

/**
 * The heroes a side banned, in the order the record lists them, behind one "no" sign at the outer edge; a ban nobody
 * saw leaves its place empty. Each ban wears the turn it was made at, where the draft's order is known, and shows its
 * card when pointed at. The bans of the side on the right are `mirrored`.
 */
function Bans({
  game,
  side,
  places,
  mirrored,
  turns,
}: {
  game: PublishedGame
  side: GameSide
  places: number
  mirrored: boolean
  turns: DraftTurns
}) {
  const { text } = useStreamLocale()
  if (!places) return null
  const unseen = text("Chưa rõ tướng bị cấm", "Banned hero not known")
  return (
    <p
      className={`tn-bans ${DRAFT_ROW}`}
      data-mirrored={mirrored || undefined}
      role="group"
      aria-label={text("Cấm", "Bans")}
    >
      <BanSign size={14} />
      {Array.from({ length: places }, (_, index) => {
        const ban = side.bans[index]
        return (
          <span key={index} className="tn-ban-place">
            {present(ban) ? (
              <ReferenceArt catalog={game.catalog} kind="heroes" selection={ban} className={`tn-ban ${BAN_FACE}`} />
            ) : (
              <Tip label={unseen}>
                <span className={`tn-ban ${BAN_FACE}`} data-empty="" role="img" aria-label={unseen} />
              </Tip>
            )}
            <BanTurn turn={turns.ban(side.side, index, ban)} />
          </span>
        )
      })}
    </p>
  )
}

/**
 * The head of one side: its team, the side of the map it played on and what it banned, each over the column of the
 * seats it belongs to. Who won stands in the head of the page. `told` says once that no player of the side is known; `facing` that the heads stand side by side, which mirrors the bans of the second.
 */
function SideHead({
  game,
  side,
  slot,
  places,
  told,
  facing,
  turns,
}: {
  game: PublishedGame
  side: GameSide
  slot: Slot
  places: number
  told: boolean
  facing: boolean
  turns: DraftTurns
}) {
  const { text } = useStreamLocale()
  const { winner } = game.content
  const team = game.teams[side.teamId]
  const name = team?.name || team?.shortName || text("Đội chưa có thông tin", "No team information yet")
  return (
    <div
      className="tn-lineup-head"
      data-side={side.side}
      data-slot={slot}
      data-lost={(!!winner && winner !== side.side) || undefined}
    >
      <EntityPicture kind="TEAM" id={side.teamId}>
        <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || name} />
      </EntityPicture>
      <div>
        <h3>
          {team ? (
            <EntityPageLink kind="TEAM" id={side.teamId} name={name}>
              <TeamName team={team} fallback={name} />
            </EntityPageLink>
          ) : (
            name
          )}
        </h3>
        <p>
          <span className="tn-side">
            {side.side === "BLUE" ? text("Bên xanh", "Blue side") : text("Bên đỏ", "Red side")}
          </span>
          {told && <span>{text("Chưa rõ tuyển thủ", "Players not known")}</span>}
        </p>
      </div>
      <Bans game={game} side={side} places={places} mirrored={facing && slot === "b"} turns={turns} />
    </div>
  )
}

/** What each side took over the whole game, between the heads and the players; nothing where none of it is recorded. */
function Taken({ game, left }: { game: PublishedGame; left: GameSide }) {
  const counts = useMemo(() => countsAt(storyOf([game]).chapters[0]!, Number.POSITIVE_INFINITY), [game])
  if (!counts.kinds.length) return null
  const nameOf = (id: string) => game.teams[id]?.shortName || game.teams[id]?.name || ""
  const { teamAId, teamBId } = game.series
  const names = { A: nameOf(teamAId), B: nameOf(teamBId) }
  return <WatchVersus names={names} counts={counts} order={left.teamId === teamAId ? ["A", "B"] : ["B", "A"]} />
}

/**
 * The lineup of a game lane by lane, both players of a lane facing each other: the hero, who played it, the spell, the
 * main enchantment and the items, all at a glance; a seat opens the rest. Both halves are each other's mirror, and every
 * part of a seat stands in one column with those over and under it. Where the draft's order is known, each ban and each
 * pick wears the turn it was taken at, so the draft reads in the lineup. Without items the lanes stand side by side on a
 * wide screen. The slider comes with several moments at which inventories were seen.
 */
export function GameLineup({ game }: { game: PublishedGame }) {
  const { text } = useStreamLocale()
  const wide = usePageLayout() === "wide"
  const [at, setAt] = useState<number | null>(null)
  const sides = seriesSides(game)
  const [a, b] = sides
  if (!a || !b) return null
  const times = inventoryTimes(sides)
  const recorded = seatParts(game)
  const parts = { ...recorded, items: recorded.items || times.length > 1 }
  const board = wide && !parts.items
  const places = banPlaces(sides)
  const turns = draftTurns(game)
  // A side whose players nobody named says so once, in its head, and its seats need not.
  const unnamed = (side: GameSide) =>
    side.participants.length > 0 && side.participants.every((seat) => !nicknameOf(game, seat))
  const told = { a: unnamed(a), b: unnamed(b) }
  const head = { game, places, facing: !board, turns }
  const heads = {
    a: <SideHead {...head} side={a} slot="a" told={told.a} />,
    b: <SideHead {...head} side={b} slot="b" told={told.b} />,
  }
  return (
    <section className="tn-block" aria-labelledby="game-lineup">
      <div className="tn-heading">
        <h2 id="game-lineup">
          {text("Đội hình", "Lineups")}
          {turns.known && <small>{text("số là lượt cấm chọn", "numbers are draft turns")}</small>}
        </h2>
      </div>
      {times.length > 1 && <GameClock times={times} value={at} onChange={setAt} />}
      <div className="tn-lineup" data-board={board || undefined}>
        {heads.a}
        {!board && heads.b}
        {!board && <Taken game={game} left={a} />}
        {laneDuels([a, b]).map((duel) => {
          const lane = laneName(duel.lane, text)
          const seat = { game, parts, board, at }
          const turn = (side: GameSide, own: typeof duel.a) => turns.pick(side.side, own?.hero)
          return (
            <div className="tn-lane-duel" key={duel.lane} role="group" aria-label={lane}>
              <LoadoutSeat {...seat} seat={duel.a} side={a} slot="a" told={told.a} turn={turn(a, duel.a)} />
              {board ? (
                <span className="tn-lane-mark">
                  <HeroLaneIcon lane={duel.lane} size={24} />
                  <span>{lane}</span>
                </span>
              ) : (
                <span className="tn-lane-mark">
                  <Tip label={lane}>
                    <span className="tn-lane-icon">
                      <HeroLaneIcon lane={duel.lane} size={24} />
                    </span>
                  </Tip>
                </span>
              )}
              <LoadoutSeat {...seat} seat={duel.b} side={b} slot="b" told={told.b} turn={turn(b, duel.b)} />
            </div>
          )
        })}
        {board && heads.b}
      </div>
    </section>
  )
}
