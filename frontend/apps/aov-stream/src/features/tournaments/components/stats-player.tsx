import { useMemo, type ReactNode } from "react"
import { Link } from "react-router"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { EntityPageLink } from "../../../components/go-link"
import { Kda } from "../../../components/score-per-game"
import { Stage } from "../../../components/stage"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { TeamName } from "../../../components/team-name"
import { speaksFor } from "../../../lib/end-stats"
import { gamesText, laneName } from "../../../lib/feed-words"
import { stageName } from "../../../lib/match-labels"
import {
  laneFoes,
  seasonGames,
  seasonTally,
  type PlayerSeason,
  type SeasonGame,
  type SeasonPart,
} from "../../../lib/player-lines"
import { statsHref } from "../../../lib/statistics-routes"
import { useEntryState } from "../../../lib/use-entry-state"
import { GameCells } from "./game-marks"
import { HeroPortrait } from "./hero-portrait"
import { PlayerForm } from "./player-form"
import { PlayerHeroKit } from "./player-hero-kit"
import { LaneFoes, SeasonGames } from "./season-games"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import { PlayerField } from "./stats-player-field"
import { PlayerFigures } from "./stats-player-figures"
import "./stats-player.css"

/** What a row is about, over the KDA of its games where any was read. */
function RowName({ games, children }: { games: SeasonGame[]; children: ReactNode }) {
  const tally = seasonTally(games)
  return (
    <span className="tn-player-word">
      <span>{children}</span>
      {speaksFor(tally.scored, tally.games) && (
        <small>
          <Kda numbers={tally} named />
        </small>
      )}
    </span>
  )
}

/** A count of MVPs as a small mark; nothing where there is none. */
function MvpCount({ count }: { count: number }) {
  const { text, languageTag } = useStreamLocale()
  if (!count) return <span />
  const told = count.toLocaleString(languageTag)
  return (
    <Tip label={text(`MVP ở ${told} ván`, `MVP in ${told} games`)}>
      <span className="tn-player-mvp" tabIndex={0}>
        {told} MVP
      </span>
    </Tip>
  )
}

/** Games won and lost as one bar measured against `most`, each number on its part. */
function Record({ part, most }: { part: SeasonPart | { games: number; wins: number }; most: number }) {
  const { text, languageTag } = useStreamLocale()
  const losses = part.games - part.wins
  return (
    <GameCells
      wins={part.wins}
      losses={losses}
      unit={0}
      whole={most}
      height={18}
      told={{
        won: text(`Thắng ${gamesText(part.wins, text, languageTag)}`, `Won ${gamesText(part.wins, text, languageTag)}`),
        lost: text(`Thua ${gamesText(losses, text, languageTag)}`, `Lost ${gamesText(losses, text, languageTag)}`),
      }}
    />
  )
}

/**
 * A row of the panel that opens the games behind it underneath: the name is the button, which covers the row, and the
 * bar and the MVPs beside it keep their tips.
 */
function OpenRow({
  id,
  open,
  toggle,
  name,
  part,
  most,
  children,
}: {
  id: string
  open: boolean
  toggle: () => void
  name: ReactNode
  part: SeasonPart | { games: number; wins: number; mvps: number }
  most: number
  children: ReactNode
}) {
  return (
    <li className="tn-player-row" data-open={open || undefined}>
      <div className="tn-player-line">
        <button type="button" className="tn-player-name" aria-expanded={open} aria-controls={id} onClick={toggle}>
          {name}
        </button>
        <Record part={part} most={most} />
        <MvpCount count={part.mvps} />
        <span className="tn-player-chevron">
          <StreamIcon name="chevronDown" size={16} />
        </span>
      </div>
      {open && (
        <div id={id} className="tn-player-open">
          {children}
        </div>
      )}
    </li>
  )
}

/** The ways on from an open row: the games in full in the search, and the page of what the row is about. */
function OpenLinks({ links }: { links: { to: string; label: string }[] }) {
  return (
    <p className="tn-player-links">
      {links.map(({ to, label }) => (
        <Link key={to} to={to}>
          {label}
          <StreamIcon name="chevronRight" size={14} />
        </Link>
      ))}
    </p>
  )
}

/**
 * One player in the games counted, in a panel over the statistics like a hero's or a team's: their team's light behind
 * their name and their figures, how they stand among the players of their lane, then the heroes they played with their
 * games won and lost and their MVPs, their season by stage and the teams they met. Each row opens its games underneath, one row at a time; a hero's also tells the heroes
 * met in the lane. The games themselves open from the head.
 */
export function StatsPlayer({
  data,
  season,
  row: first = null,
  versus = null,
}: {
  data: StatsData
  season: PlayerSeason
  /** The row that opens with the page, where a link asked for it. */
  row?: string | null
  /** The player of their lane they are set against, where the reader picked one. */
  versus?: string | null
}) {
  const { text, languageTag } = useStreamLocale()
  const { view, period, feed } = data
  const { line, heroes, stages, rivals } = season
  const person = view.content.players[line.playerId]
  const name = person?.nickname || text("Chưa rõ tên", "Name not known")
  const team = line.teamId ? view.content.teams[line.teamId] : undefined
  const games = (count: number) => gamesText(count, text, languageTag)
  const scope = period?.key
  const played = useMemo(() => seasonGames(feed, line.playerId), [feed, line.playerId])
  const [open, setOpen] = useEntryState<string | null>(`player-row:${line.playerId}`, first)
  const row = (key: string) => ({
    id: `player-row-${key}`,
    open: open === key,
    toggle: () => setOpen(open === key ? null : key),
  })
  const mostHero = Math.max(...heroes.map(({ games: count }) => count))
  const mostStage = Math.max(...stages.map(({ games: count }) => count))
  const mostRival = Math.max(...rivals.map(({ games: count }) => count))
  const listName = (key: string) => `player:${line.playerId}:${key}`
  return (
    <div className="tn-player">
      <Stage
        tint={team?.name ?? name}
        lights={[{ src: team?.logoUrl, darkSrc: team?.logoDarkUrl, at: "left" }]}
        shaded
        className="tn-player-head"
      >
        <div className="tn-player-who">
          {person?.photoUrl ? (
            <StreamImage src={person.photoUrl} name={name} drawn={76} />
          ) : (
            <StreamImage
              src={team?.logoUrl}
              darkSrc={team?.logoDarkUrl}
              logo
              name={team?.shortName || name}
              drawn={76}
            />
          )}
          <div>
            <p className="tn-player-where">
              {line.lane && (
                <span>
                  <HeroLaneIcon lane={line.lane} size={16} />
                  {laneName(line.lane, text)}
                </span>
              )}
              {team && line.teamId && (
                <EntityPageLink kind="TEAM" id={line.teamId} name={team.name}>
                  <TeamName team={team} />
                </EntityPageLink>
              )}
            </p>
            <h2>
              <EntityPageLink kind="PLAYER" id={line.playerId} name={name} still />
            </h2>
          </div>
        </div>
        <PlayerFigures data={data} season={season} games={played} />
        <PlayerForm games={played} />
      </Stage>
      <PlayerField data={data} playerId={line.playerId} versus={versus} />
      <Section title={text("Tướng đã chơi", "Heroes played")} rank="part">
        <ol className="tn-player-rows">
          {heroes.map((part) => {
            const mine = played.filter(({ pick }) => pick.hero.key === part.hero.key)
            return (
              <OpenRow
                key={part.hero.key}
                {...row(`hero-${part.hero.key}`)}
                name={
                  <span className="tn-player-hero">
                    <HeroPortrait hero={part.hero} />
                    <RowName games={mine}>{part.hero.name}</RowName>
                  </span>
                }
                part={part}
                most={mostHero}
              >
                <PlayerHeroKit
                  competitionId={view.id}
                  hero={part.hero}
                  playerId={line.playerId}
                  games={mine.map(({ game }) => game.id)}
                />
                <LaneFoes foes={laneFoes(mine)} />
                <SeasonGames view={view} games={mine} name={listName(`hero:${part.hero.key}`)} hero={false} />
                <OpenLinks
                  links={[
                    {
                      to: statsHref(view.id, { question: { player: line.playerId, pick: [part.hero] }, scope }),
                      label: text(`Xem đủ cấm chọn ${games(mine.length)}`, `Full drafts of ${games(mine.length)}`),
                    },
                    {
                      to: statsHref(view.id, { hero: part.hero, scope }),
                      label: text(`${part.hero.name} ở cả giải`, `${part.hero.name} in the event`),
                    },
                  ]}
                />
              </OpenRow>
            )
          })}
        </ol>
      </Section>
      {stages.length > 1 && (
        <Section title={text("Theo giai đoạn", "By stage")} rank="part">
          <ol className="tn-player-rows">
            {stages.map((part) => {
              const stage = view.content.plan.stages.find((item) => item.code === part.key)
              const mine = played.filter(({ game }) => (game.stage ?? "") === part.key)
              return (
                <OpenRow
                  key={part.key}
                  {...row(`stage-${part.key}`)}
                  name={<RowName games={mine}>{stage ? stageName(stage.name) : text("Khác", "Other")}</RowName>}
                  part={part}
                  most={mostStage}
                >
                  <SeasonGames view={view} games={mine} name={listName(`stage:${part.key}`)} />
                </OpenRow>
              )
            })}
          </ol>
        </Section>
      )}
      <Section title={text("Gặp các đội", "Against teams")} rank="part">
        <ol className="tn-player-rows">
          {rivals.map((part) => {
            const rival = view.content.teams[part.key]
            const short = rival?.shortName || rival?.name || text("Chưa rõ đội", "Unknown team")
            const mine = played.filter(({ rival: side }) => (side?.teamId ?? "") === part.key)
            return (
              <OpenRow
                key={part.key}
                {...row(`team-${part.key}`)}
                name={
                  <span className="tn-player-rival">
                    <StreamImage src={rival?.logoUrl} darkSrc={rival?.logoDarkUrl} logo name={short} />
                    <RowName games={mine}>
                      <TeamName team={rival} fallback={short} />
                    </RowName>
                  </span>
                }
                part={part}
                most={mostRival}
              >
                <SeasonGames view={view} games={mine} name={listName(`team:${part.key}`)} rival={false} />
                {part.key && (
                  <OpenLinks
                    links={[
                      {
                        to: statsHref(view.id, {
                          question: { team: line.teamId, opp: part.key, player: line.playerId },
                          scope,
                        }),
                        label: text(`Xem đủ cấm chọn ${games(mine.length)}`, `Full drafts of ${games(mine.length)}`),
                      },
                    ]}
                  />
                )}
              </OpenRow>
            )
          })}
        </ol>
      </Section>
    </div>
  )
}
