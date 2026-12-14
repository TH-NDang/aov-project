import { useStreamLocale } from "../../../components/stream-locale"
import type { PairRecord, TeamHeroRecord } from "../../../lib/facts-model"
import { playerTold, seatsOf, seatWords } from "../../../lib/highlights"
import { namesOf } from "../../../lib/question-words"
import { statsHref } from "../../../lib/statistics-routes"
import { FactRow } from "./fact-row"
import { FactWords } from "./fact-words"
import { HeroPortrait } from "./hero-portrait"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./fact-records.css"

export type Records = { teams: TeamHeroRecord[]; pairs: PairRecord[]; duels: PairRecord[] }

type RecordRow = {
  key: string
  to: string
  heroes: TeamHeroRecord["hero"][]
  words: string
  note?: string | null
  wins: number
  losses: number
}

/**
 * The records a competition is remembered by, in one list: of one hero with a team, of two heroes side by side and of
 * one against another, each on a line that says which in its words, with its games won and lost.
 */
export function FactRecords({ data, records: { teams, pairs, duels } }: { data: StatsData; records: Records }) {
  const { text } = useStreamLocale()
  const names = namesOf(data.view, text)
  const scope = data.period?.key
  const rows: RecordRow[] = [
    ...teams.map((record) => {
      const { teamId, hero, wins, losses } = record
      const seats = seatsOf(data.records.get(hero.key)!, teamId)
      const told = playerTold(record, seats)
      const team = names.team(teamId)
      return {
        key: `${teamId}${hero.key}`,
        to: statsHref(data.view.id, { question: { team: teamId, pick: [hero] }, scope }),
        heroes: [hero],
        words: told
          ? text(
              `*${names.player(told)}* chơi *${hero.name}* cho *${team}*`,
              `*${names.player(told)}* on *${hero.name}* for *${team}*`,
            )
          : text(`*${team}* chơi *${hero.name}*`, `*${team}* on *${hero.name}*`),
        note: seatWords(seats, told, names.player, text),
        wins,
        losses,
      }
    }),
    ...pairs.map(({ heroes, wins, losses }) => {
      const [one, other] = heroes
      return {
        key: `${one.key}${other.key}`,
        to: statsHref(data.view.id, { question: { pick: heroes }, scope }),
        heroes,
        words: text(`*${one.name}* cùng đội *${other.name}*`, `*${one.name}* with *${other.name}*`),
        wins,
        losses,
      }
    }),
    ...duels.map(({ heroes, wins, losses }) => {
      const [one, other] = heroes
      return {
        key: `${one.key}${other.key}`,
        to: statsHref(data.view.id, { question: { pick: [one], vs: [other] }, scope }),
        heroes,
        words: text(`*${one.name}* gặp *${other.name}*`, `*${one.name}* against *${other.name}*`),
        wins,
        losses,
      }
    }),
  ]
  return (
    <Section
      title={text("Thành tích đáng nhớ", "Records to remember")}
      note={text("ván thắng–thua", "games won–lost")}
      rank="part"
    >
      <ol className="tn-fact-records">
        {rows.map(({ key, to, heroes, words, note, wins, losses }) => (
          <FactRow
            key={key}
            to={to}
            art={heroes.map((hero) => (
              <HeroPortrait key={hero.key} hero={hero} />
            ))}
            figure={
              <span className="tn-fact-record">
                <b>{wins}</b>–<b>{losses}</b>
              </span>
            }
            said={[
              words.replaceAll("*", ""),
              text(`thắng ${wins}, thua ${losses}`, `won ${wins}, lost ${losses}`),
              note,
            ]
              .filter(Boolean)
              .join(", ")}
          >
            <span>
              <FactWords words={words} />
            </span>
            {note && <small>{note}</small>}
          </FactRow>
        ))}
      </ol>
    </Section>
  )
}
