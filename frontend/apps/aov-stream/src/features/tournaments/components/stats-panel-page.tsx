import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import { findGames, readQuestion, settled, writeQuestion } from "../../../lib/finder-model"
import { heroByKey } from "../../../lib/game-feed"
import { heroLines, heroMates } from "../../../lib/hero-model"
import { heroFate, heroList, heroWing } from "../../../lib/hero-page-model"
import { playerLines as numberLines } from "../../../lib/end-stats"
import { playsLane, readHeroesView } from "../../../lib/heroes-view"
import { foundTitle, LANE_WORDS, namesOf } from "../../../lib/question-words"
import { LANE_PLAYERS } from "../../../lib/standing"
import { statsHref, statsPanel, statsPlace } from "../../../lib/statistics-routes"
import { teamRecords, type TeamRecord } from "../../../lib/team-draft-model"
import { MvpBoard } from "./club-mvps"
import type { StatsData } from "./stats-data"
import { StatsFound } from "./stats-found"
import { StatsGames } from "./stats-games"
import { StatsHeroes } from "./stats-heroes"
import { heroTitle, StatsHero, useHeroSteps } from "./stats-hero"
import type { PanelPage } from "./stats-panel"
import { StatsPlayerNumbers } from "./stats-player-numbers"
import { StatsTeam, useTeamSteps } from "./stats-team"
import { StatsTeamNumbers } from "./stats-team-numbers"
import { StatsPlayer } from "./stats-player"
import { StatsTiers } from "./stats-tiers"
import { playerLines, playerSeason } from "../../../lib/player-lines"
import { LANES } from "../../../lib/tournament-model"

/** The games of a team in the period counted: none where it only played in others. */
function teamRecord({ feed, whole }: StatsData, teamId: string): TeamRecord | undefined {
  const known = (games: typeof feed) => teamRecords(games).find((record) => record.teamId === teamId)
  return known(feed) ?? (known(whole) && { teamId, games: [] })
}

/**
 * What the panel over the statistics shows for the address in view: every hero, the heroes in tiers, a hero, every
 * player, a team, every team, the search, the games a link names, every player named MVP, or nothing.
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
    const wing = fate.picks > 0 ? heroWing(place.list) : null
    const { name } = record.hero
    const heroes = (count: number) => text(`${count} tướng`, `${count} ${count === 1 ? "hero" : "heroes"}`)
    // The opponents may be narrowed to those of the hero's own lane, which the title then says.
    const lane = wing === "against" && params.get("rel") === "lane" && heroMates(record, "lane").length > 0
    const met = wing ? heroes(heroMates(record, lane ? "lane" : wing).length) : ""
    const wingTitle =
      wing === "with"
        ? text(`${met} cùng đội với ${name}`, `${met} beside ${name}`)
        : wing === "against"
          ? lane
            ? text(`${met} cùng đường đối đầu ${name}`, `${met} of its lane against ${name}`)
            : text(`${met} đối đầu ${name}`, `${met} against ${name}`)
          : null
    return {
      key: `hero:${record.hero.key}:${list ?? wing ?? ""}`,
      title: wingTitle ?? heroTitle(name, fate, list, games, text),
      titled: !!list || !!wing,
      ...heroSteps,
      back: list || wing ? { to: statsHref(data.view.id, { hero: record.hero, scope }), name } : null,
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
    // Narrowed to a lane, the title says the lane and how many heroes it holds, as the faces under it do.
    const lane = readHeroesView(params).lane
    const inLane = lane
      ? heroLines(data.records, data.feed.games.length).filter((line) => playsLane(line, lane)).length
      : 0
    return {
      key: "heroes",
      title:
        lane && inLane
          ? text(`${inLane} tướng ${LANE_WORDS[lane][0]}`, `${inLane} heroes ${LANE_WORDS[lane][1]}`)
          : text(`Cả ${count} tướng`, `All ${count} heroes`),
      titled: true,
      body: <StatsHeroes data={data} params={params} />,
    }
  }
  if (panel === "tiers")
    return {
      key: "tiers",
      title: text("Bảng tier", "Tier list"),
      titled: true,
      body: <StatsTiers data={data} params={params} />,
    }
  if (panel === "players") {
    const count = numberLines(data.feed.games).length
    // Narrowed to a lane, the title says the lane and how many players it holds.
    const lane = LANES.find((item) => item === params.get("lane"))
    const inLane = lane ? playerLines(data.feed).filter((line) => line.lane === lane).length : 0
    return {
      key: "players",
      title:
        lane && inLane
          ? `${inLane} ${text(...LANE_PLAYERS[lane])}`
          : text(`Cả ${count} tuyển thủ`, `All ${count} players`),
      titled: true,
      body: <StatsPlayerNumbers data={data} params={params} />,
    }
  }
  if (panel === "clubs") {
    const count = teamRecords(data.feed).length
    return {
      key: "clubs",
      title: text(`Cả ${count} đội`, `All ${count} teams`),
      titled: true,
      body: <StatsTeamNumbers data={data} params={params} />,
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
  if (panel === "player" && place.player) {
    const season = playerSeason(data.feed, place.player)
    if (season) {
      // A player steps to their teammates, in lane order.
      const mates = playerLines(data.feed)
        .filter((line) => line.teamId === season.line.teamId)
        .sort(
          (x, y) => (x.lane ? LANES.indexOf(x.lane) : 9) - (y.lane ? LANES.indexOf(y.lane) : 9) || y.games - x.games,
        )
      const at = mates.findIndex((line) => line.playerId === place.player)
      const step = (index: number) => {
        const mate = mates[index]
        return mate
          ? {
              to: statsHref(data.view.id, { player: mate.playerId, scope }),
              name: data.view.content.players[mate.playerId]?.nickname ?? text("Tuyển thủ", "Player"),
            }
          : null
      }
      return {
        key: `player:${place.player}`,
        title: data.view.content.players[place.player]?.nickname ?? text("Tuyển thủ", "Player"),
        before: step(at - 1),
        after: step(at + 1),
        body: <StatsPlayer data={data} season={season} row={place.row} versus={place.versus} />,
      }
    }
  }
  if (panel === "mvps")
    return { key: "mvps", title: text("MVP nhiều nhất", "Most MVPs"), titled: true, body: <MvpBoard data={data} /> }
  return null
}
