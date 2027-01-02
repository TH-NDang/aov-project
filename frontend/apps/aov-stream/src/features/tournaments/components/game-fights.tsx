import { useState } from "react"
import type { PublishedGame, Side } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { FoldButton } from "../../../components/fold-button"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { WatchLink } from "../../../components/watch-link"
import { fightAt, type FightRow, type FightStory, type StoryRow } from "../../../lib/fight-story"
import { timelineRows } from "../../../lib/series-model"
import { fightNear } from "../../../lib/shared-moment"
import { clock } from "../../../lib/tournament-model"
import { useFold } from "../../../lib/use-fold"
import { momentAt } from "../../../lib/watch-rows"
import { timedGame } from "../../../lib/watch-story"
import { FightCard, useFightWords, useGameSides, type GameSides } from "./fight-card"
import { Moment, useMomentWords } from "./game-moments"
import { GameTrack } from "./game-track"
import { ShortPlayer } from "./short-player"
import { useNamed } from "./use-named"
import "./game-fights.css"

/** Rows shown before the reader asks for the rest. */
const PREVIEW = 16

type Slot = "a" | "b"

/**
 * Where a row stands on the spine of the list: its time, which leads into the video where every second of the game is
 * known there, and for a fight the scoreboard it left, the first team's kills first.
 */
function Spine({
  game,
  row,
  sides,
  label,
}: {
  game: PublishedGame
  row: StoryRow
  sides: GameSides
  label: string | null
}) {
  const { text } = useStreamLocale()
  const fight = row.kind === "FIGHT" ? row : null
  const at = fight ? fight.fight.fromSeconds : row.kind === "MOMENT" ? row.event.atSeconds : 0
  const time = <time>{clock(at)}</time>
  const [first, second] = sides.order
  return (
    <span className="tn-fights-spine">
      {label ? (
        <WatchLink
          seriesId={game.content.seriesId}
          game={game.content.number}
          at={fight ? fightAt(fight.fight) : row.kind === "MOMENT" ? momentAt(row.event) : 0}
          label={label}
          className="tn-fights-time"
        >
          <StreamIcon name="play" size={10} />
          {time}
        </WatchLink>
      ) : (
        <span className="tn-fights-time">{time}</span>
      )}
      {fight?.board && (
        <Tip
          label={text(
            `Tỉ số mạng sau giao tranh: ${sides.name[first]} ${fight.board[first]}, ${sides.name[second]} ${fight.board[second]}`,
            `Kills after the fight: ${sides.name[first]} ${fight.board[first]}, ${sides.name[second]} ${fight.board[second]}`,
          )}
        >
          <small>
            {fight.board[first]}–{fight.board[second]}
          </small>
        </Tip>
      )}
    </span>
  )
}

/**
 * How a game went, told by its teamfights: each fight on the half of the team that came out ahead, an even one across
 * the middle, with the objectives no fight took between them; the times run down the middle and lead into the video
 * where every second of the game is known there. Where the page is wide, the whole game stands above as one line of
 * time, fights on it and each team's objectives on its side. A highlight's Short plays on the page. A fight the
 * address names is shown and marked as the page opens.
 */
export function GameFights({ game, story }: { game: PublishedGame; story: FightStory }) {
  const { text } = useStreamLocale()
  const wide = usePageLayout() === "wide"
  const sides = useGameSides(game)
  const words = useFightWords(sides)
  const momentWords = useMomentWords(game)
  const [only, setOnly] = useState(false)
  const [short, setShort] = useState<FightRow | null>(null)
  const fights = story.rows.filter((row): row is FightRow => row.kind === "FIGHT")
  const shown = only ? story.rows.filter((row) => row.kind === "FIGHT" && row.fight.highlight) : story.rows
  const { fight: asked } = useNamed(game)
  const named = fightNear(
    fights.map(({ fight }) => ({ from: fight.fromSeconds, to: fight.toSeconds, id: fight.id })),
    asked,
  )?.id
  const at = shown.findIndex((row) => row.kind === "FIGHT" && row.fight.id === named)
  const fold = useFold(shown, Math.max(PREVIEW, at + 1), `fights:${game.id}`)
  const watchable = !!timedGame(game)
  const slotOf = (side: Side | null): Slot | null => (side == null ? null : side === sides.order[0] ? "a" : "b")
  const labelOf = (row: StoryRow) => {
    if (!watchable) return null
    if (row.kind === "FIGHT")
      return (
        text(`Xem từ ${clock(fightAt(row.fight))}: `, `Watch from ${clock(fightAt(row.fight))}: `) + words.sentence(row)
      )
    const at = clock(row.event.atSeconds)
    return text(`Xem lúc ${at}: `, `Watch at ${at}: `) + momentWords(row)
  }
  const objectives = timelineRows(game).filter(({ event, side }) => event.kind === "OBJECTIVE" && side)
  return (
    <section className="tn-block" aria-labelledby="game-timeline">
      <div className="tn-heading">
        <h2 id="game-timeline">
          {text("Diễn biến", "Timeline")}
          <small>
            {text(`${story.fights} giao tranh`, `${story.fights} ${story.fights === 1 ? "fight" : "fights"}`)}
            {story.highlights > 0 &&
              text(
                `, ${story.highlights} highlight`,
                `, ${story.highlights} ${story.highlights === 1 ? "highlight" : "highlights"}`,
              )}
          </small>
        </h2>
        {story.highlights > 0 && (
          <div className="tn-fights-only" role="group" aria-label={text("Giao tranh được hiện", "Fights shown")}>
            <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>
              {text("Tất cả", "All")}
            </button>
            <button type="button" aria-pressed={only} onClick={() => setOnly(true)}>
              <StreamIcon name="star" size={13} />
              Highlight
            </button>
          </div>
        )}
      </div>
      {wide && (objectives.length > 0 || fights.length > 0) && (
        <GameTrack
          game={game}
          rows={objectives}
          order={sides.order}
          labelOf={
            watchable
              ? (row) =>
                  text(`Xem lúc ${clock(row.event.atSeconds)}: `, `Watch at ${clock(row.event.atSeconds)}: `) +
                  momentWords(row)
              : null
          }
          fights={fights.map((row) => ({ row, slot: slotOf(row.ahead), label: words.sentence(row) }))}
        />
      )}
      <div className="tn-fights">
        <p className="tn-fights-teams" aria-hidden="true">
          <small>{text("Tỉ số", "Kills")}</small>
          {sides.order.map((side, index) => (
            <span key={side} data-slot={index === 0 ? "a" : "b"} data-side={side}>
              <StreamImage
                src={sides.team[side]?.logoUrl}
                darkSrc={sides.team[side]?.logoDarkUrl}
                logo
                name={sides.name[side]}
              />
              {sides.name[side]}
            </span>
          ))}
        </p>
        <ol>
          {fold.rows.map((row) => {
            const slot = row.kind === "FIGHT" ? slotOf(row.ahead) : slotOf(row.side)
            return (
              <li
                key={row.kind === "FIGHT" ? row.fight.id : row.event.id}
                data-kind={row.kind === "FIGHT" ? "fight" : "moment"}
                data-slot={slot ?? "even"}
              >
                <Spine game={game} row={row} sides={sides} label={labelOf(row)} />
                {row.kind === "FIGHT" ? (
                  <FightCard
                    game={game}
                    row={row}
                    sides={sides}
                    slot={slot}
                    named={row.fight.id === named}
                    onShort={setShort}
                  />
                ) : (
                  <span className="tn-fights-moment" data-side={row.side ?? undefined}>
                    <Moment event={row.event} />
                    {/* A list with a half for each team says it by the half. */}
                    {row.side && row.event.kind === "OBJECTIVE" && (
                      <small className="tn-fights-whose">{sides.name[row.side]}</small>
                    )}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </div>
      <FoldButton fold={fold} more={text(`Xem thêm ${fold.rest} diễn biến`, `Show ${fold.rest} more`)} />
      <ShortPlayer
        videoId={short?.fight.videoId ?? null}
        title={short ? words.sentence(short) : ""}
        onClose={() => setShort(null)}
      />
    </section>
  )
}
