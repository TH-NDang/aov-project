import { useMemo } from "react"
import { Link } from "react-router"
import type { StagePatch } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { sidesOf } from "../../../lib/facts-model"
import { gamesText, periodName } from "../../../lib/feed-words"
import { averageSeconds, type FeedPeriod, type GameFeed } from "../../../lib/game-feed"
import { lengthExtremes } from "../../../lib/highlights"
import { stageName } from "../../../lib/match-labels"
import { dayMonth } from "../../../lib/match-time"
import { playerLines } from "../../../lib/player-lines"
import { shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { clock } from "../../../lib/tournament-model"
import { Section } from "./section"
import { BansUnknown } from "./stats-parts"
import type { StatsData } from "./stats-data"
import "./stats-summary.css"

/** The parts of the page a figure of the summary leads to, by the id of their heading. */
export const STATS_PLACES = {
  heroes: "stats-heroes",
  patches: "stats-patches",
  players: "stats-players",
  sides: "stats-sides",
  lengths: "stats-lengths",
  teams: "stats-teams",
} as const

/** A figure of the summary: the number, what it counts, one more fact under it, and the part that tells the rest. */
type Figure = { key: string; figure: string; name: string; more?: string; said: string; place?: string }

/** The patch a part of a stage was played on, or the one patch of a stage that is not told apart by patch. */
const patchOf = ({ patch, stage }: FeedPeriod): StagePatch | null =>
  patch ?? (stage.patches?.length === 1 ? stage.patches[0]! : null)

/** The patches the games were played on, in the order they came, each once with the parts played on it. */
function patchesOf(feed: GameFeed) {
  const patches = new Map<string, { patch: StagePatch; periods: FeedPeriod[] }>()
  for (const period of feed.periods) {
    const patch = patchOf(period)
    if (!patch || !period.games) continue
    const key = patch.patchId || patch.name || patch.label || period.key
    const known = patches.get(key)
    if (known) known.periods.push(period)
    else patches.set(key, { patch, periods: [period] })
  }
  return [...patches.values()]
}

/** Scrolls to a part of the page the way its list of parts does. */
function goTo(place: string) {
  const part = document.getElementById(place)?.closest("[data-toc]")
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  part?.scrollIntoView({ behavior: calm ? "instant" : "smooth", block: "start" })
}

/**
 * The whole competition in a few figures, at the head of its statistics: its games and matches, how long they lasted,
 * what the blue side won, the heroes picked, the players who played and the patches they played on. Each figure says
 * what it counts under it and, pointed at, in a sentence; one whose part of the page tells more leads there.
 */
export function StatsSummary({ data }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const { feed } = data
  const figures = useMemo((): Figure[] => {
    const number = (value: number) => value.toLocaleString(languageTag)
    const { games } = feed
    const matches = new Set(games.map((game) => game.seriesId)).size
    const stages = feed.periods.filter((period) => !period.patch && period.games > 0)
    const sides = sidesOf(feed)
    const decided = sides.blue + sides.red
    const average = averageSeconds(games)
    const longest = lengthExtremes(games).long[0] ?? null
    const records = [...data.records.values()]
    const picked = records.filter(({ picks }) => picks.length > 0).length
    const banned = records.filter(({ bans }) => bans.length > 0).length
    const players = playerLines(feed).length
    const teams = new Set(games.flatMap(({ sides }) => sides.flatMap(({ teamId }) => teamId ?? []))).size
    const patches = patchesOf(feed)
    const seasons = [...new Set(patches.flatMap(({ patch }) => patch.seasonName || []))]
    const patchSaid = (patch: StagePatch) => {
      const day = patch.releasedOn ? dayMonth(patch.releasedOn, languageTag) : null
      const name = patch.name || patch.label || ""
      return day ? text(`${name} (ra ngày ${day})`, `${name} (out ${day})`) : name
    }
    const figures: (Figure | false)[] = [
      {
        key: "games",
        figure: number(games.length),
        name: text("ván đã đấu", "games played"),
        more: text(`trong ${number(matches)} trận`, `in ${number(matches)} matches`),
        said: [
          text(
            `${gamesText(games.length, text, languageTag)} trong ${number(matches)} trận`,
            `${gamesText(games.length, text, languageTag)} in ${number(matches)} matches`,
          ),
          ...(stages.length > 1
            ? stages.map((stage) => `${stageName(stage.stage.name)}: ${gamesText(stage.games, text, languageTag)}`)
            : []),
        ].join("; "),
      },
      !!average && {
        key: "lengths",
        figure: clock(average),
        name: text("dài trung bình", "on average"),
        more: longest?.seconds
          ? text(`dài nhất ${clock(longest.seconds)}`, `longest ${clock(longest.seconds)}`)
          : undefined,
        said: text(`Một ván dài trung bình ${clock(average)}`, `A game lasted ${clock(average)} on average`),
        place: STATS_PLACES.lengths,
      },
      decided > 0 && {
        key: "sides",
        figure: shareText(sides.blue, decided),
        name: text("bên xanh thắng", "blue side won"),
        more: text(
          `${number(sides.blue)}/${gamesText(decided, text, languageTag)}`,
          `${number(sides.blue)} of ${gamesText(decided, text, languageTag)}`,
        ),
        said: text(
          `Bên xanh thắng ${number(sides.blue)} ván, bên đỏ thắng ${gamesText(sides.red, text, languageTag)}`,
          `Blue side won ${number(sides.blue)}, red side won ${gamesText(sides.red, text, languageTag)}`,
        ),
        place: STATS_PLACES.sides,
      },
      picked > 0 && {
        key: "heroes",
        figure: number(picked),
        name: text("tướng được chọn", "heroes picked"),
        more: banned > 0 ? text(`${number(banned)} tướng bị cấm`, `${number(banned)} banned`) : undefined,
        said: banned
          ? text(
              `${number(picked)} tướng được chọn ít nhất một ván, ${number(banned)} tướng bị cấm ít nhất một ván`,
              `${number(picked)} heroes picked at least once, ${number(banned)} banned at least once`,
            )
          : text(`${number(picked)} tướng được chọn ít nhất một ván`, `${number(picked)} heroes picked at least once`),
        place: STATS_PLACES.heroes,
      },
      players > 0 && {
        key: "players",
        figure: number(players),
        name: text("tuyển thủ ra sân", "players played"),
        more: teams > 0 ? text(`của ${number(teams)} đội`, `of ${number(teams)} teams`) : undefined,
        said: text(
          `${number(players)} tuyển thủ chơi ít nhất một ván, của ${number(teams)} đội`,
          `${number(players)} players played at least one game, of ${number(teams)} teams`,
        ),
        place: STATS_PLACES.players,
      },
      patches.length > 0 && {
        key: "patches",
        figure: number(patches.length),
        name: text("bản cập nhật", patches.length === 1 ? "patch" : "patches"),
        more: seasons.length ? seasons.join(text(" và ", " and ")) : undefined,
        said: patches
          .map(({ patch, periods }) => {
            const parts = periods.map((period) => periodName(period, text, languageTag)).join(", ")
            return `${parts}: ${patchSaid(patch)}`
          })
          .join("; "),
        place: STATS_PLACES.patches,
      },
    ]
    return figures.filter((figure) => figure !== false)
  }, [data.records, feed, languageTag, text])
  return (
    <Section
      id="stats-summary"
      title={text("Tổng hợp", "At a glance")}
      control={
        <Tip
          label={text(
            `Lọc ${gamesText(feed.games.length, text, languageTag)} theo tướng, đội và kết quả`,
            `Narrow ${gamesText(feed.games.length, text, languageTag)} by hero, team and result`,
          )}
        >
          <Link className="tn-stats-find" to={statsHref(data.view.id, { part: "games" })}>
            <StreamIcon name="search" size={16} />
            <span>{text("Tìm ván", "Find games")}</span>
          </Link>
        </Tip>
      }
    >
      <ul className="tn-totals" data-count={figures.length}>
        {figures.map(({ key, figure, name, more, said, place }) => {
          const body = (
            <>
              <b className="tn-totals-figure">{figure}</b>
              <span className="tn-totals-name">{name}</span>
              {more && <small>{more}</small>}
              {place && (
                <span className="tn-totals-go">
                  <StreamIcon name="chevronDown" size={14} />
                </span>
              )}
            </>
          )
          return (
            <li key={key}>
              <Tip label={`${figure} ${name}`} line={said}>
                {place ? (
                  <button type="button" className="tn-totals-tile" onClick={() => goTo(place)}>
                    {body}
                  </button>
                ) : (
                  <span className="tn-totals-tile" tabIndex={0}>
                    {body}
                  </span>
                )}
              </Tip>
            </li>
          )
        })}
      </ul>
      <BansUnknown data={data} />
    </Section>
  )
}
