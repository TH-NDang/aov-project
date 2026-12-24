import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { broadcastRoles, type GameSide, type PublishedGame, type Selection } from "@aov/community-contracts"
import { BAN_FACE, BanSign } from "@aov/ui/components/draft-marks"
import { HoverCardContent } from "@aov/ui/components/hover-card"
import { LocalTime } from "@aov/ui/components/local-time"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { BestOf } from "../../../components/abbr"
import { EntityPageLink, EntityPicture, GoLink } from "../../../components/go-link"
import { HonourBadge, MvpBadge } from "../../../components/mvp-badge"
import { NameGlanceProvider } from "../../../components/name-glance"
import { RoundLabel } from "../../../components/round-label"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { seriesHonour } from "../../../lib/champion-model"
import { matchUnderway, matchWinner } from "../../../lib/competition-model"
import { crewGroups, mvpOf } from "../../../lib/crew-model"
import {
  competitionMatchHref,
  matchSeriesId,
  matchState,
  orderedMatchGames,
  pickedGames,
  type CompetitionMatch,
} from "../../../lib/match-model"
import { matchRound, matchSides, type MatchSide } from "../../../lib/match-schedule"
import { roughDistance } from "../../../lib/match-time"
import { forecastsQuery, matchGamesQuery } from "../../../lib/tournament-api"
import { clock, orderedParticipants, seriesSides } from "../../../lib/tournament-model"
import { useNow } from "../../../lib/use-now"
import { CardArrow } from "./card-arrow"
import { ChanceBar } from "./forecast-bar"
import { ForecastCertainty } from "./forecast-certainty"
import { ReferenceArt } from "./reference-art"
import { ResultMark } from "./result-mark"
import "./match-peek.css"

/** The whole day a match is played on, with its weekday and year, shown when its round words are pointed at. */
const FULL_DAY = { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" } as const

/** A team beside the score, its name opening its page. */
function Team({ side }: { side: MatchSide }) {
  return (
    <span className="tn-peek-team" data-side={side.side} data-lost={side.lost || undefined}>
      <EntityPicture kind="TEAM" id={side.teamId}>
        <StreamImage src={side.logoUrl} darkSrc={side.logoDarkUrl} logo name={side.name} />
      </EntityPicture>
      <Tip label={side.fullName} cut>
        <b>
          {side.teamId && side.known ? (
            <EntityPageLink kind="TEAM" id={side.teamId} name={side.fullName} plain>
              {side.brief}
            </EntityPageLink>
          ) : (
            side.brief
          )}
        </b>
      </Tip>
    </span>
  )
}

/**
 * When the match is played, in round words from now ("2 months ago", "in 3 days"); pointed at, it shows the hour and
 * the whole day, in the time zone it was set in too. A match on now or waiting for its result says so after it.
 */
function When({ entry }: { entry: CompetitionMatch }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const { match, competition } = entry
  const at = Date.parse(match.scheduledAt ?? "")
  const day = match.day ? Date.parse(`${match.day}T00:00:00Z`) : Number.NaN
  const live = matchUnderway(entry, now)
  return (
    <p className="tn-peek-when">
      <StreamIcon name="clock" size={12} />
      {!Number.isNaN(at) ? (
        <LocalTime
          value={match.scheduledAt}
          sourceTimeZone={competition.content.plan.timezone}
          label={() => roughDistance(at, now, languageTag)}
          locale={languageTag}
        />
      ) : !Number.isNaN(day) ? (
        <Tip label={formatCalendarDate(match.day!, FULL_DAY, languageTag)}>
          <span className="tn-peek-day" tabIndex={0}>
            {roughDistance(day, now, languageTag)}
          </span>
        </Tip>
      ) : (
        <span>{text("Chờ lịch", "To be scheduled")}</span>
      )}
      {live && <em data-state="live">{text("Đang diễn ra", "Live")}</em>}
      {!live && matchState(entry, now) === "PENDING" && <em>{text("Chờ kết quả", "Awaiting result")}</em>}
    </p>
  )
}

const present = (selection?: Selection | null): selection is Selection => !!(selection?.id || selection?.name)

/**
 * One team in one game: its five heroes in lane order, underlined in the colour of the side of the map it played as on
 * the game's page, the hero of the game's MVP framed in gold; over its heroes, at the outer end, the winged V in the
 * game's gold for the team that took the game or the split shield in steel for the one that lost it; under them the
 * heroes it banned, greyed behind one "no" sign, each opening its card as a pick does. The team that lost the game
 * steps back.
 */
function Side({ game, side, slot, won }: { game: PublishedGame; side: GameSide; slot: "a" | "b"; won: boolean }) {
  const { text } = useStreamLocale()
  const { mvpPlayerId, winner } = game.content
  const map = side.side === "BLUE" ? text("Bên xanh", "Blue side") : text("Bên đỏ", "Red side")
  const own = game.teams[side.teamId]
  const team = own?.name ?? ""
  const bans = side.bans.filter(present)
  return (
    <div
      className="tn-peek-side"
      data-slot={slot}
      data-map={side.side}
      data-won={won || undefined}
      data-lost={(winner != null && !won) || undefined}
    >
      {/* A phone stacks the two teams of a game, so each line starts with whose heroes they are. */}
      <span className="tn-peek-side-team" aria-hidden="true">
        <StreamImage src={own?.logoUrl} darkSrc={own?.logoDarkUrl} logo name={own?.shortName || team} />
      </span>
      <span className="tn-peek-faces" role="group" aria-label={`${team}, ${map.toLocaleLowerCase()}`}>
        {orderedParticipants(side.participants).map((seat) => {
          const mvp = !!mvpPlayerId && seat.playerId === mvpPlayerId
          return (
            <span key={seat.lane} className="tn-peek-face" data-mvp={mvp || undefined}>
              <ReferenceArt catalog={game.catalog} kind="heroes" selection={seat.hero} />
              {mvp && <span className="sr-only">{text("MVP của ván", "MVP of the game")}</span>}
            </span>
          )
        })}
      </span>
      {winner != null && <ResultMark won={won} className="tn-peek-won" compact />}
      <span className="tn-peek-bans" role="group" aria-label={text(`${team} cấm`, `${team} banned`)}>
        {bans.map((ban, index) => (
          <ReferenceArt
            key={index}
            catalog={game.catalog}
            kind="heroes"
            selection={ban}
            className={`tn-peek-ban ${BAN_FACE}`}
          />
        ))}
        {bans.length > 0 && <BanSign size={12} className="tn-peek-sign" />}
      </span>
    </div>
  )
}

/** How long a game lasted, read as a length and not as an hour of the day. */
function Length({ number, seconds }: { number: number; seconds: number | null | undefined }) {
  const { text } = useStreamLocale()
  if (!seconds) return <span className="tn-peek-length">–</span>
  const [minutes, rest] = [Math.floor(seconds / 60), Math.floor(seconds % 60)]
  const said = text(`Ván ${number} kéo dài ${minutes} phút ${rest} giây`, `Game ${number} lasted ${minutes}m ${rest}s`)
  return (
    <Tip label={said}>
      <span className="tn-peek-length" role="img" aria-label={said} tabIndex={0}>
        <StreamIcon name="timer" size={12} />
        {clock(seconds)}
      </span>
    </Tip>
  )
}

/**
 * A game: on its first line its number, which opens it, how long it lasted and its MVP, with VICTORY over the team that
 * took it; under it the heroes of its two teams face each other, then what each banned, the middle naming the two lines.
 */
function Game({ game }: { game: PublishedGame }) {
  const { text } = useStreamLocale()
  const { number, durationSeconds, winner, mvpPlayerId } = game.content
  const [first, second] = seriesSides(game)
  if (!first || !second) return null
  const won = winner === first.side ? "a" : winner === second.side ? "b" : undefined
  const mvp = mvpOf(mvpPlayerId, game.players)
  const taker = won && game.teams[(won === "a" ? first : second).teamId]?.name
  return (
    <li data-won={won}>
      <p className="tn-peek-game">
        <Link className="tn-peek-open" to={`/games/${game.id}`}>
          {text(`Ván ${number}`, `Game ${number}`)}
          {taker && <span className="sr-only">{text(`, ${taker} thắng`, `, ${taker} won`)}</span>}
        </Link>
        <Length number={number} seconds={durationSeconds} />
        {mvp && (
          <span className="tn-peek-mvp">
            <MvpBadge label={text(`MVP ván ${number}`, `MVP of game ${number}`)} className="tn-peek-mvp-plate" />
            <Tip label={mvp.name} cut>
              <span>
                <EntityPageLink kind="PLAYER" id={mvp.id} name={mvp.name} plain />
              </span>
            </Tip>
          </span>
        )}
      </p>
      <Side game={game} side={first} slot="a" won={won === "a"} />
      <span className="tn-peek-label" data-row="picks" aria-hidden="true">
        {text("Chọn", "Picks")}
      </span>
      <span className="tn-peek-label" data-row="bans" aria-hidden="true">
        {text("Cấm", "Bans")}
      </span>
      <Side game={game} side={second} slot="b" won={won === "b"} />
    </li>
  )
}

/** What to expect of a match still open: the chance of both teams, as it stands while the match is played. */
function Expected({ entry }: { entry: CompetitionMatch }) {
  const { text, languageTag } = useStreamLocale()
  const teams = matchSides(entry, languageTag)
  const open = matchWinner(entry) == null && teams.every((team) => team.known)
  const { data } = useQuery({ ...forecastsQuery(entry.competition.id), enabled: open })
  const forecast = open ? data?.matches.find((match) => match.key === entry.match.key) : undefined
  if (!forecast || forecast.teamAId !== teams[0].teamId) return null
  const chance = forecast.now ?? forecast.chance
  return (
    <div className="tn-peek-expected">
      <p>
        {text("Máy dự đoán", "Forecast")}
        <ForecastCertainty chance={chance} levels={data!.certainties} playing={forecast.now != null} />
      </p>
      <ChanceBar teams={teams} chance={chance} />
    </div>
  )
}

/**
 * A match at a glance, without leaving the bracket or the schedule, kept small: the round and the hour it is played over
 * both teams and the score, then every game's heroes and bans, the team that took it lit and the other dimmed, and the
 * Player of the Match (the Finals MVP in the competition's final). Teams, players and casters open their pages; the
 * match's page has the rest.
 */
export function MatchPeek({ entry }: { entry: CompetitionMatch }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const seriesId = matchSeriesId(entry)
  const query = useQuery(matchGamesQuery(seriesId))
  const games = seriesId ? pickedGames(orderedMatchGames(query.data ?? [], seriesId)) : []
  const [a, b] = matchSides(entry, languageTag)
  const { content } = entry.competition
  const series = seriesId ? content.series[seriesId] : undefined
  const mvp = mvpOf(series?.mvpPlayerId, content.players)
  const casters = crewGroups(series?.broadcast, content.people, broadcastRoles)
    .filter((group) => group.role === "CASTER")
    .flatMap((group) => group.people)
  const state = matchUnderway(entry, now) ? "LIVE" : matchState(entry, now)
  return (
    // The card is a glance itself: the names in it only open their pages.
    <NameGlanceProvider value={null}>
      <div className="tn-peek">
        <header className="tn-peek-head">
          <div className="tn-peek-line">
            <p className="tn-peek-round">
              <RoundLabel entry={entry} label={matchRound(entry, languageTag)} />
              <span>
                <BestOf games={entry.match.bestOf} />
              </span>
            </p>
            <When entry={entry} />
          </div>
          <div className="tn-peek-teams">
            <Team side={a} />
            <span className="tn-peek-score">
              {a.score != null && b.score != null ? (
                <>
                  <b data-won={a.won || undefined}>{a.score}</b>
                  <span>–</span>
                  <b data-won={b.won || undefined}>{b.score}</b>
                </>
              ) : (
                "vs"
              )}
            </span>
            <Team side={b} />
          </div>
        </header>
        <Expected entry={entry} />
        {games.length > 0 ? (
          <ol className="tn-peek-games">
            {games.map((game) => (
              <Game key={game.id} game={game} />
            ))}
          </ol>
        ) : (
          <p className="tn-peek-empty" role="status">
            {query.isLoading
              ? text("Đang tải các ván…", "Loading games…")
              : a.score != null
                ? text("Chưa có dữ liệu từng ván.", "No game data yet.")
                : state === "LIVE"
                  ? text("Trận đang diễn ra, các ván sẽ có sau.", "Under way; its games come later.")
                  : state === "PENDING"
                    ? text("Trận đã đấu, chờ kết quả.", "Played; the result is on its way.")
                    : text("Trận chưa diễn ra.", "This match has not been played.")}
          </p>
        )}
        <div className="tn-peek-foot" data-sheet-foot>
          {(mvp || casters.length > 0) && (
            <p>
              {mvp && (
                <span>
                  <HonourBadge honour={seriesHonour(entry)} />
                  <b>
                    <EntityPageLink kind="PLAYER" id={mvp.id} name={mvp.name} />
                  </b>
                </span>
              )}
              {casters.length > 0 && (
                <span>
                  <StreamIcon name="message" size={14} />
                  <span className="sr-only">{text("Bình luận viên:", "Casters:")}</span>
                  {casters.map((person, index) => (
                    <span key={person.pageId}>
                      <GoLink to={person.href}>{person.name}</GoLink>
                      {index < casters.length - 1 && ","}
                    </span>
                  ))}
                </span>
              )}
            </p>
          )}
          <Link className="tn-peek-more" to={competitionMatchHref(entry.competition.id, entry.match.key)}>
            {text("Mở trang trận", "Open the match")}
            <StreamIcon name="chevronRight" size={12} />
          </Link>
        </div>
      </div>
    </NameGlanceProvider>
  )
}

/**
 * The match at a glance in a card beside the match that was pointed at, with a small point on its edge towards it, so
 * the reader sees at once which match it tells of.
 */
export function MatchPeekCard({
  entry,
  offset = 12,
  below = false,
}: {
  entry: CompetitionMatch
  offset?: number
  /** Under a line that spans the page, centred on it, where its sides leave no room. */
  below?: boolean
}) {
  return (
    <HoverCardContent
      side={below ? "bottom" : "right"}
      align={below ? "center" : "start"}
      sideOffset={offset}
      collisionPadding={12}
      className="tn-peek-card"
    >
      <CardArrow />
      <MatchPeek entry={entry} />
    </HoverCardContent>
  )
}
