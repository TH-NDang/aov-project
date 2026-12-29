import type { ReactNode } from "react"
import { Link } from "react-router"
import type { CompetitionStatistics, CompetitionView } from "@aov/community-contracts"
import { InfoPip } from "@aov/ui/components/info-pip"
import { useStreamLocale } from "../../../components/stream-locale"
import { enoughPicks, leastRate } from "../../../lib/hero-model"
import { shareOrGames, shareText } from "../../../lib/shares"
import { mostSeen, type SeenHero } from "../../../lib/statistics-model"
import { statsHref } from "../../../lib/statistics-routes"
import { HeroPortrait } from "./hero-portrait"
import { Section } from "./section"
import { Tip } from "../../../components/stream-tip"
import "./top-heroes.css"

/** The heroes each board lists. */
const ON_BOARD = 5

/** What a figure of a hero says when it is pointed at. */
type Figure = { shown: string; says: string }

/**
 * The heroes of a competition on its overview, as three short boards side by side, each its own question: banned most,
 * picked most, won most. The first of each stands larger; a phone swipes from one board to the next. The statistics hold
 * all of them.
 */
export function TopHeroes({
  view,
  statistics,
  open,
}: {
  view: CompetitionView
  statistics: CompetitionStatistics
  open: () => void
}) {
  const { text } = useStreamLocale()
  if (!statistics.heroes.some((hero) => hero.picks > 0)) return null
  return (
    <Section title={text("Tướng nổi bật", "Standout heroes")} more={{ label: text("Thống kê", "Statistics"), open }}>
      <HeroBoards view={view} statistics={statistics} />
    </Section>
  )
}

function HeroLink({ view, hero, children }: { view: CompetitionView; hero: SeenHero; children: ReactNode }) {
  return (
    <Link to={statsHref(view.id, { hero })} aria-label={hero.name}>
      {children}
    </Link>
  )
}

function FigureTip({ figure }: { figure: Figure }) {
  return (
    <Tip label={figure.says}>
      <b tabIndex={0}>{figure.shown}</b>
    </Tip>
  )
}

/** The three boards; the one of bans only where every game shows its bans. */
function HeroBoards({ view, statistics }: { view: CompetitionView; statistics: CompetitionStatistics }) {
  const { text, languageTag } = useStreamLocale()
  const { games } = statistics
  const seen = statistics.withBans === games
  const all = mostSeen(statistics, Infinity, "presence")
  const decided = statistics.decided === games
  // As on the statistics: only heroes picked often enough take part, ranked by the least win rate their record stands
  // for, so that 9–1 comes before 2–0.
  const enough = enoughPicks(games)
  const rate = (hero: SeenHero) => leastRate({ wins: hero.wins, losses: hero.picks - hero.wins })
  const boards: { key: string; title: string; help?: string; heroes: SeenHero[]; figure: (h: SeenHero) => Figure }[] = [
    ...(seen
      ? [
          {
            key: "bans",
            title: text("Bị cấm nhiều", "Banned most"),
            heroes: all.filter((hero) => hero.bans > 0).sort((x, y) => y.bans - x.bans || y.picks - x.picks),
            figure: (hero: SeenHero) => ({
              shown: shareOrGames(hero.bans, games, text, languageTag),
              says: text(`Bị cấm ở ${hero.bans} trên ${games} ván`, `Banned in ${hero.bans} of ${games} games`),
            }),
          },
        ]
      : []),
    {
      key: "picks",
      title: text("Được chọn nhiều", "Picked most"),
      heroes: all.filter((hero) => hero.picks > 0).sort((x, y) => y.picks - x.picks || y.wins - x.wins),
      figure: (hero: SeenHero) => ({
        shown: shareOrGames(hero.picks, games, text, languageTag),
        says: text(`Được chọn ${hero.picks} lượt trong ${games} ván`, `Picked ${hero.picks} times in ${games} games`),
      }),
    },
    decided
      ? {
          key: "wins",
          title: text("Thắng nhiều", "Win most"),
          help: text(`Tính tướng được chọn từ ${enough} ván.`, `Heroes picked in ${enough} games or more.`),
          heroes: all
            .filter((hero) => hero.picks >= enough && hero.wins > 0)
            .sort((x, y) => rate(y) - rate(x) || y.picks - x.picks),
          // The record, as the statistics write it: a share would seem out of order where 9–1 comes before 2–0.
          figure: (hero: SeenHero) => ({
            shown: `${hero.wins}–${hero.picks - hero.wins}`,
            says: text(
              `Thắng ${hero.wins}, thua ${hero.picks - hero.wins} (${shareText(hero.wins, hero.picks)})`,
              `Won ${hero.wins}, lost ${hero.picks - hero.wins} (${shareText(hero.wins, hero.picks)})`,
            ),
          }),
        }
      : {
          key: "wins",
          title: text("Thắng nhiều", "Win most"),
          heroes: all.filter((hero) => hero.wins > 0).sort((x, y) => y.wins - x.wins || x.picks - y.picks),
          figure: (hero: SeenHero) => ({
            shown: hero.wins.toLocaleString(languageTag),
            says: text(`Thắng ${hero.wins} ván`, `Won ${hero.wins} games`),
          }),
        },
  ]
  return (
    <div className="tn-hero-boards">
      {boards
        .filter((board) => board.heroes.length > 0)
        .map((board) => (
          <section key={board.key} className="tn-hero-board" data-board={board.key}>
            <h3>
              {board.title}
              {board.help && (
                <Tip label={board.help}>
                  <span className="tn-hero-board-help" role="img" tabIndex={0} aria-label={board.help}>
                    <InfoPip size={13} />
                  </span>
                </Tip>
              )}
            </h3>
            <ol>
              {board.heroes.slice(0, ON_BOARD).map((hero, index) => (
                <li key={hero.key} data-lead={index === 0 || undefined}>
                  <span className="tn-hero-board-rank">{index + 1}</span>
                  <HeroLink view={view} hero={hero}>
                    <HeroPortrait hero={hero} />
                    <span>{hero.name}</span>
                  </HeroLink>
                  <FigureTip figure={board.figure(hero)} />
                </li>
              ))}
            </ol>
          </section>
        ))}
    </div>
  )
}
