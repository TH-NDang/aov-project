import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import type { PairRecord, TeamHeroRecord } from "../../../lib/facts-model"
import { playerTold, seatsOf, seatWords } from "../../../lib/highlights"
import { namesOf } from "../../../lib/question-words"
import { statsHref } from "../../../lib/statistics-routes"
import { FactRow } from "./fact-row"
import { FactWords } from "./fact-words"
import { wonTone } from "./figure-table"
import { HeroPortrait } from "./hero-portrait"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./fact-records.css"

export type Records = { teams: TeamHeroRecord[]; pairs: PairRecord[]; duels: PairRecord[] }

type RecordRow = {
  key: string
  kind: keyof Records
  to: string
  heroes: TeamHeroRecord["hero"][]
  /** The team a hero's record is of, whose logo stands beside the hero. */
  teamId?: string
  words: string
  note?: string | null
  wins: number
  losses: number
}

/** The name of each kind of pair, over its lines where a list holds more than one kind. */
const KINDS: Record<keyof Records, readonly [string, string]> = {
  teams: ["Tướng tủ của đội", "Teams' own heroes"],
  pairs: ["Đi cùng nhau", "Side by side"],
  duels: ["Khắc chế", "Counters"],
}

/**
 * The pairs a competition is remembered by: a hero with a team (or the player of it), two heroes side by side and one
 * against another, each kind under its own name where the list holds more than one. A line shows both of its pair, the
 * team as its logo, and the share of its games won over the games won and lost.
 */
export function FactRecords({
  data,
  records: { teams, pairs, duels },
  title,
  wide = false,
}: {
  data: StatsData
  records: Records
  title?: string
  /** Alone across its row: the lines run in two columns on a wide screen. */
  wide?: boolean
}) {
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
        kind: "teams" as const,
        to: statsHref(data.view.id, { question: { team: teamId, pick: [hero] }, scope }),
        heroes: [hero],
        teamId,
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
        kind: "pairs" as const,
        to: statsHref(data.view.id, { question: { pick: heroes }, scope }),
        heroes,
        words: text(`*${one.name}* và *${other.name}*`, `*${one.name}* and *${other.name}*`),
        wins,
        losses,
      }
    }),
    ...duels.map(({ heroes, wins, losses }) => {
      const [one, other] = heroes
      return {
        key: `${one.key}${other.key}`,
        kind: "duels" as const,
        to: statsHref(data.view.id, { question: { pick: [one], vs: [other] }, scope }),
        heroes,
        words: text(`*${one.name}* gặp *${other.name}*`, `*${one.name}* against *${other.name}*`),
        wins,
        losses,
      }
    }),
  ]
  const kinds = (Object.keys(KINDS) as (keyof Records)[])
    .map((kind) => ({ kind, rows: rows.filter((row) => row.kind === kind) }))
    .filter(({ rows }) => rows.length > 0)
  const named = kinds.length > 1
  return (
    <Section title={title ?? text("Bộ đôi nổi bật", "Standout pairs")} rank="part">
      <div className="tn-fact-kinds" data-wide={wide || undefined} data-kinds={kinds.length}>
        {kinds.map(({ kind, rows }) => (
          <div key={kind} className="tn-fact-kind">
            {named && <h4 className="tn-fact-kind-name">{text(...KINDS[kind])}</h4>}
            <ol className="tn-fact-list tn-fact-records" data-wide={(wide && !named) || undefined}>
              {rows.map((row) => (
                <RecordLine key={row.key} data={data} row={row} />
              ))}
            </ol>
          </div>
        ))}
      </div>
    </Section>
  )
}

/** A pair on its line: its pictures, its words, and the share of its games won over the games won and lost. */
function RecordLine({
  data,
  row: { to, heroes, teamId, words, note, wins, losses },
}: {
  data: StatsData
  row: RecordRow
}) {
  const { text, languageTag } = useStreamLocale()
  const games = wins + losses
  const rate = `${Math.round((wins / Math.max(1, games)) * 100).toLocaleString(languageTag)}%`
  const record = text(`thắng ${wins}, thua ${losses}`, `won ${wins}, lost ${losses}`)
  const plain = words.replaceAll("*", "")
  return (
    <FactRow
      to={to}
      art={
        <>
          {heroes.map((hero) => (
            <HeroPortrait key={hero.key} hero={hero} />
          ))}
          {teamId && <TeamLogo data={data} teamId={teamId} />}
        </>
      }
      figure={
        <Tip
          label={text(`Thắng ${rate} số ván`, `Won ${rate} of games`)}
          line={text(`${plain}: ${record} trong ${games} ván`, `${plain}: ${record} of ${games} games`)}
        >
          <span className="tn-fact-record" data-tone={wonTone(wins, losses)}>
            <b>{rate}</b>
            <small>{record}</small>
          </span>
        </Tip>
      }
      said={[plain, record, note].filter(Boolean).join(", ")}
    >
      <span>
        <FactWords words={words} />
      </span>
      {note && <small>{note}</small>}
    </FactRow>
  )
}

/** A team's logo as big as a hero's picture beside it, its short name said where the logo fails. */
function TeamLogo({ data, teamId }: { data: StatsData; teamId: string }) {
  const team = data.view.content.teams[teamId]
  return (
    <span className="tn-fact-record-logo">
      <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || team?.name || ""} />
    </span>
  )
}
