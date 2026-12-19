import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import { findGames, readQuestion, settled, writeQuestion } from "../../../lib/finder-model"
import { heroByKey } from "../../../lib/game-feed"
import { heroFate, heroList } from "../../../lib/hero-page-model"
import { foundTitle, namesOf } from "../../../lib/question-words"
import { playerLines } from "../../../lib/end-stats"
import { statsHref, statsPanel, statsPlace } from "../../../lib/statistics-routes"
import { teamRecords, type TeamRecord } from "../../../lib/team-draft-model"
import { MvpBoard } from "./club-mvps"
import type { StatsData } from "./stats-data"
import { StatsFound } from "./stats-found"
import { StatsGames } from "./stats-games"
import { StatsHeroes } from "./stats-heroes"
import { heroTitle, StatsHero, useHeroSteps } from "./stats-hero"
import type { PanelPage } from "./stats-panel"
import { StatsPlayers } from "./stats-players"
import { StatsTeam, useTeamSteps } from "./stats-team"

/** The games of a team in the period counted: none where it only played in others. */
function teamRecord({ feed, whole }: StatsData, teamId: string): TeamRecord | undefined {
  const known = (games: typeof feed) => teamRecords(games).find((record) => record.teamId === teamId)
  return known(feed) ?? (known(whole) && { teamId, games: [] })
}

/**
 * What the panel over the statistics shows for the address in view: every hero, a hero, every player, a team, the search,
 * the games a link names, every player named MVP, or nothing.
 */
export function usePanelPage(data: StatsData, params: URLSearchParams): PanelPage | null {
  const { text, languageTag } = useStreamLocale()
  const place = statsPlace(params)
  const panel = statsPanel(params)
  const scope = data.period?.key
  const hero = panel === "hero" ? heroByKey(data.whole, place.hero) : undefined
  const record = hero ? (data.records.get(hero.key) ?? { hero, picks: [], bans: [] }) : null
  const team = panel === "team" && place.team ? (teamRecord(data, place.team) ?? null) : null
  const heroSteps = useHeroSteps(data, record, place)
  const teamSteps = useTeamSteps(data, team, place)
  const games = (count: number) => gamesText(count, text, languageTag)
  if (record) {
    const fate = heroFate(record, data.counted)
    const list = heroList(place.list, fate)
    const { name } = record.hero
    return {
      key: `hero:${record.hero.key}:${list ?? ""}`,
      title: heroTitle(name, fate, list, games, text),
      titled: !!list,
      ...heroSteps,
      back: list ? { to: statsHref(data.view.id, { hero: record.hero, scope }), name } : null,
      body: <StatsHero data={data} record={record} place={place} />,
    }
  }
  if (team) {
    const name = namesOf(data.view, text).team(team.teamId)
    const list = place.list === "games" && team.games.length > 0
    return {
      key: `team:${team.teamId}:${list ? "games" : ""}`,
      title: list ? text(`${games(team.games.length)} của ${name}`, `${games(team.games.length)} of ${name}`) : name,
      titled: list,
      ...teamSteps,
      back: list ? { to: statsHref(data.view.id, { part: "teams", team: team.teamId, scope }), name } : null,
      body: <StatsTeam data={data} record={team} place={place} />,
    }
  }
  if (panel === "heroes") {
    const count = data.records.size
    return {
      key: "heroes",
      title: text(`Cả ${count} tướng`, `All ${count} heroes`),
      titled: true,
      body: <StatsHeroes data={data} params={params} />,
    }
  }
  if (panel === "players") {
    const count = playerLines(data.feed.games).length
    return {
      key: "players",
      title: text(`Cả ${count} tuyển thủ`, `All ${count} players`),
      titled: true,
      body: <StatsPlayers data={data} params={params} />,
    }
  }
  if (panel === "games")
    return { key: "games", title: text("Tìm ván", "Find games"), titled: true, body: <StatsGames data={data} /> }
  if (panel === "found") {
    const question = settled(readQuestion(data.whole, params))
    const found = findGames(data.feed.games, question).length
    return {
      key: `found:${writeQuestion(question).flat().join("|")}`,
      title: foundTitle(question, found, namesOf(data.view, text), text, languageTag),
      titled: true,
      body: <StatsFound data={data} />,
    }
  }
  if (panel === "mvps")
    return { key: "mvps", title: text("MVP nhiều nhất", "Most MVPs"), titled: true, body: <MvpBoard data={data} /> }
  return null
}
