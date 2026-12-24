import { MaybeLogos } from "../../../components/maybe-logos"
import { useEffect, useRef, type ReactNode, type RefObject } from "react"
import { Link } from "react-router"
import type { PublishedGame } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { PhoneWayBack, PlaceBar, UpLink, usePassed, WayBack, type Place } from "../../../components/place-trail"
import { Stage } from "../../../components/stage"
import { RoundLabel } from "../../../components/round-label"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShareButton } from "../../../components/stream-share-button"
import type { CompetitionMatch } from "../../../lib/match-model"
import { matchRound, matchSides, type MatchSide, type MaybeTeam } from "../../../lib/match-schedule"
import { gameWinner } from "../../../lib/series-model"
import { clock, seriesRound, seriesTeams, type SeriesTeam } from "../../../lib/tournament-model"
import { TeamName } from "../../../components/team-name"
import { ResultFace, ResultMark } from "./result-mark"
import "./match-head.css"
import { BestOf } from "../../../components/abbr"
import { Tip } from "../../../components/stream-tip"

export type HeadTeam = {
  /** The registry team, whose page the name opens once it is published. */
  teamId?: string | null
  name: string
  shortName?: string
  logoUrl?: string | null
  logoDarkUrl?: string | null
  score: number | null
  won: boolean
  lost: boolean
  /** False while the place waits for a seed or for the result of another match. */
  known?: boolean
  /** The teams that may still come to an open place. */
  maybe?: MaybeTeam[]
}

export type Head = { tint: string; round: ReactNode; bestOf: number; teams: [HeadTeam, HeadTeam] }

/**
 * The head of a match of a competition's plan: its round, how many games decide it, and both sides in full. A side
 * still open is named in `locale`.
 */
export function matchHeadOf(entry: CompetitionMatch, locale: string): Head {
  const [a, b] = matchSides(entry, locale)
  const team = (side: MatchSide): HeadTeam => ({ ...side, name: side.fullName, shortName: side.name })
  return {
    tint: entry.competition.content.tournament.name,
    round: <RoundLabel entry={entry} label={matchRound(entry, locale)} />,
    bestOf: entry.match.bestOf,
    teams: [team(a), team(b)],
  }
}

/** The same head read from a published game, which carries its series, for a match opened without its competition. */
export function seriesHeadOf(game: PublishedGame, locale = "vi-VN"): Head {
  return {
    tint: game.tournament.name,
    round: seriesRound(game.series, locale),
    bestOf: game.series.bestOf,
    teams: seriesTeams(game, locale),
  }
}

/**
 * One side of the board; `fades` once it has lost, unless the page is about a game either side may have won. There
 * `won` says how the side came out of that game, with VICTORY or DEFEAT under its name.
 */
function DuelTeam({ team, side, fades, won }: { team: HeadTeam; side: "a" | "b"; fades: boolean; won?: boolean }) {
  const open = team.known === false
  const name = <TeamName team={team} />
  return (
    <span
      className="tn-duel-team"
      data-side={side}
      data-lost={(fades && team.lost) || undefined}
      data-open={open || undefined}
    >
      {open ? (
        <MaybeLogos teams={team.maybe ?? []} className="tn-duel-blank" />
      ) : (
        <EntityPicture kind="TEAM" id={team.teamId}>
          <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} drawn={132} />
        </EntityPicture>
      )}
      <span>
        {team.teamId && !open ? (
          <EntityPageLink kind="TEAM" id={team.teamId} name={team.name}>
            {name}
          </EntityPageLink>
        ) : (
          name
        )}
        {won != null && <ResultMark won={won} className="tn-duel-result" />}
      </span>
    </span>
  )
}

/** The page above and the ones beside, for the bar that stands in for the head once it is scrolled away. */
type HeadBar = { up: Place; steps?: ReactNode }

const isScored = ([a, b]: [HeadTeam, HeadTeam]) => a.score != null && b.score != null

/** How tall the bar of a phone is, which comes once the head has gone under it. */
const PHONE_BAR = 48

/** One side of the bar of a phone: its logo next to the score and its short name outside. */
function ScoreSide({ team, side, fades }: { team: HeadTeam; side: "a" | "b"; fades: boolean }) {
  return (
    <span className="tn-scorebar-team" data-side={side} data-lost={(fades && team.lost) || undefined}>
      <span className="tn-scorebar-name">
        <TeamName team={team} bare />
      </span>
      <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
    </span>
  )
}

/**
 * The head of a match once it has gone under the top of a phone's screen: the way up the head
 * has, then both teams around the score, which go back to the top. `fades` dims the side that lost, as the head does.
 */
function PhoneBar({
  teams,
  at,
  up,
  fades,
}: {
  teams: [HeadTeam, HeadTeam]
  at: RefObject<HTMLElement | null>
  up: Place
  fades: boolean
}) {
  const { text } = useStreamLocale()
  const passed = usePassed(at, PHONE_BAR)
  const [a, b] = teams
  return (
    <div className="tn-scorebar" data-passed={passed || undefined} inert={!passed}>
      <Tip label={up.name}>
        <UpLink className="tn-scorebar-up" to={up.to} aria-label={up.name}>
          <StreamIcon name="chevronLeft" size={20} />
          {up.mark && <span className="tn-scorebar-mark">{up.mark}</span>}
        </UpLink>
      </Tip>
      <Tip label={text("Về đầu trang", "Back to the top")}>
        <button
          type="button"
          className="tn-scorebar-board"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
            })
          }
        >
          <ScoreSide team={a} side="a" fades={fades} />
          <span className="tn-scorebar-score">
            {isScored(teams) ? (
              <>
                <b data-lost={a.lost || undefined}>{a.score}</b>
                <i aria-hidden="true">–</i>
                <b data-lost={b.lost || undefined}>{b.score}</b>
              </>
            ) : (
              <i>vs</i>
            )}
          </span>
          <ScoreSide team={b} side="b" fades={fades} />
        </button>
      </Tip>
    </div>
  )
}

/**
 * The bar that stands in for what is at `at`, the head of a match or the room in its place, once it is scrolled away.
 * On a phone it is a thin bar of the score at the top of the screen, and none over the `room`, whose video holds the
 * top of the screen there.
 */
export function MatchBar({
  head: { teams },
  at,
  bar,
  fades = true,
  room = false,
}: {
  head: Head
  at: RefObject<HTMLElement | null>
  bar: HeadBar
  fades?: boolean
  room?: boolean
}): ReactNode | null {
  const wide = usePageLayout() === "wide"
  if (!wide) return room ? null : <PhoneBar teams={teams} at={at} up={bar.up} fades={fades} />
  const [a, b] = teams
  return (
    <PlaceBar
      head={at}
      {...bar}
      name={`${a.name} ${isScored(teams) ? `${a.score}–${b.score}` : "vs"} ${b.name}`}
      mark={
        <>
          <StreamImage src={a.logoUrl} darkSrc={a.logoDarkUrl} logo name={a.name} />
          <StreamImage src={b.logoUrl} darkSrc={b.logoDarkUrl} logo name={b.name} />
        </>
      }
    />
  )
}

/** What stands under the board: facts of the match, then what else there is. */
function UnderBoard({ facts, more }: { facts?: ReactNode; more?: ReactNode }) {
  if (!facts && !more) return null
  return (
    <div className="tn-duel-facts">
      {facts}
      {more}
    </div>
  )
}

/**
 * The head a match shares with each of its games: both teams large around the score, on a stage lit by both.
 * `bar` leads to the page above and the ones beside, `round` and `bestOf` say what the match is, `center` takes the place of the
 * score while there is none, `scoreNote` says what the score counts when the page is about one game (there the side
 * that lost the match keeps its colour, as it may have won this game, and `gameWinner`, the team that won that game,
 * puts VICTORY under its name and DEFEAT under the other's). Under the board stand `facts` and `more`; `foot` closes it.
 */
export function MatchHead({
  head,
  bar,
  of,
  besides = true,
  center,
  scoreNote,
  gameWinner: winner,
  facts,
  more,
  foot,
}: {
  head: Head
  bar: HeadBar
  /** The competition, on a page whose way back leads to another one. */
  of?: Place
  /** False where the foot already leads to the pages beside this one. */
  besides?: boolean
  center?: ReactNode
  scoreNote?: string
  gameWinner?: string | null
  facts?: ReactNode
  more?: ReactNode
  foot?: ReactNode
}) {
  const { tint, round, bestOf, teams } = head
  const [a, b] = teams
  const scored = isScored(teams)
  const at = useRef<HTMLDivElement>(null)
  const compact = usePageLayout() === "compact"
  const said = (
    <p className="tn-duel-round">
      {of && !compact && (
        <UpLink className="tn-duel-of" to={of.to}>
          {of.mark}
          <span>{of.short || of.name}</span>
        </UpLink>
      )}
      {round && <span>{round}</span>}
      <span>
        <BestOf games={bestOf} />
      </span>
    </p>
  )
  const wonBy = (team: HeadTeam) => (winner ? team.teamId === winner : undefined)
  return (
    <>
      <div ref={at} data-place-head="">
        <Stage
          tint={tint}
          lights={[
            { src: a.logoUrl, darkSrc: a.logoDarkUrl, at: "left" },
            { src: b.logoUrl, darkSrc: b.logoDarkUrl, at: "right" },
          ]}
          bleeds
          className="tn-duel"
        >
          {compact && (
            <div className="tn-duel-up">
              <PhoneWayBack
                up={bar.up}
                steps={
                  <span className="tn-duel-tools">
                    {bar.steps}
                    <StreamShareButton />
                  </span>
                }
              />
            </div>
          )}
          <header className="tn-duel-main">
            {compact ? (
              said
            ) : (
              <div className="tn-duel-line">
                <WayBack up={bar.up} />
                {said}
                <span className="tn-duel-tools">
                  {besides && bar.steps}
                  <StreamShareButton />
                </span>
              </div>
            )}
            <h1 className="tn-duel-board">
              <DuelTeam team={a} side="a" fades={!scoreNote} won={wonBy(a)} />
              <span className="tn-duel-score">
                {scored ? (
                  <>
                    <b data-lost={a.lost || undefined}>{a.score}</b>
                    <i aria-hidden="true">–</i>
                    <b data-lost={b.lost || undefined}>{b.score}</b>
                    {scoreNote && <small>{scoreNote}</small>}
                  </>
                ) : (
                  (center ?? <i>vs</i>)
                )}
              </span>
              <DuelTeam team={b} side="b" fades={!scoreNote} won={wonBy(b)} />
            </h1>
            <UnderBoard facts={facts} more={more} />
          </header>
          {foot}
        </Stage>
      </div>
      <MatchBar head={head} at={at} bar={bar} fades={!scoreNote} />
    </>
  )
}

/**
 * The games of a match as the foot of its head: how both teams came out of each, VICTORY or DEFEAT beside their logos
 * in the order of the board, and how long it took. Each opens its game; the row scrolls sideways and keeps the game
 * being read in view.
 */
export function SeriesTrack({
  games,
  active,
}: {
  games: PublishedGame[]
  /** The game being read; absent on the page of the match. */
  active?: string
}) {
  const { text, languageTag } = useStreamLocale()
  const strip = useRef<HTMLElement>(null)
  useEffect(() => {
    const row = strip.current
    const tab = row?.querySelector<HTMLElement>("[aria-current]")
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2
  }, [active, games.length])
  return (
    <nav ref={strip} className="tn-track" aria-label={text("Các ván trong trận", "Games in this match")}>
      {games.map((game) => {
        const { number, durationSeconds } = game.content
        const [a, b] = seriesTeams(game, languageTag)
        // A winner the match does not name is left out, as a game nobody wrote the winner of.
        const winner = [a.teamId, b.teamId].find((id) => id === gameWinner(game))
        const face = (team: SeriesTeam, side: "a" | "b") => (
          <ResultFace
            side={side}
            won={team.teamId === winner}
            logo={<StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName} />}
          />
        )
        const [won, lost] = winner === a.teamId ? [a, b] : [b, a]
        const parts = (
          <>
            {winner ? face(a, "a") : <StreamIcon name="clock" size={18} />}
            <span>
              <strong>{text(`Ván ${number}`, `Game ${number}`)}</strong>
              <small>
                {winner && (
                  <span className="sr-only">
                    {text(`${won.name} thắng, ${lost.name} thua, `, `${won.name} won, ${lost.name} lost, `)}
                  </span>
                )}
                {!game.drafting && durationSeconds ? <StreamIcon name="timer" size={12} /> : null}
                {game.drafting ? text("Cấm chọn", "Draft") : durationSeconds ? clock(durationSeconds) : "–"}
              </small>
            </span>
            {winner && face(b, "b")}
          </>
        )
        // A game being drafted has no page yet; the list of the match's games shows what is picked of it.
        return game.drafting ? (
          <span key={game.id} data-drafting="">
            {parts}
          </span>
        ) : (
          <Link key={game.id} to={`/games/${game.id}`} aria-current={active === game.id ? "page" : undefined}>
            {parts}
          </Link>
        )
      })}
    </nav>
  )
}
