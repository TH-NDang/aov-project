import type { ReactNode } from "react"
import { kdaRatio, perGame, perMinute, type Dealt, type Paced, type Scored } from "../lib/end-stats"
import { damageTold, kdaRule, kdaTold, paceTold, scoreTold, winsTold, type Told } from "../lib/score-words"
import { Abbr } from "./abbr"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./score-per-game.css"

/** Figures of some games with one decimal or none, written as the reader writes numbers; a dash where none is known. */
export function useFigures() {
  const { languageTag } = useStreamLocale()
  return {
    tenths: (value: number | null) =>
      value == null ? "–" : value.toLocaleString(languageTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    whole: (value: number | null) => (value == null ? "–" : Math.round(value).toLocaleString(languageTag)),
    percent: (value: number | null) =>
      value == null ? "–" : value.toLocaleString(languageTag, { style: "percent", maximumFractionDigits: 0 }),
  }
}

/**
 * A figure that says what it means and how it comes from the counts when it is pointed at or tapped, which the dashes
 * under it (`hub-told`) give away. `name` is for the words that name a figure, or that hold one: they answer alike,
 * but the dashes stay under the figure. `focus` lets the keyboard reach it too, for the few that lead a page.
 */
export function Explained({
  told,
  name = false,
  focus = false,
  children,
}: {
  told: Told | null
  name?: boolean
  focus?: boolean
  children: ReactNode
}) {
  return (
    <Tip label={told?.label} line={told?.line}>
      <span className={told && !name ? "hub-told" : undefined} tabIndex={told && focus ? 0 : undefined}>
        {children}
      </span>
    </Tip>
  )
}

/** Kills, deaths and assists per game, each with one decimal; a dash while no game tells them. */
export function ScorePerGame({ numbers }: { numbers: Scored & { games: number } }) {
  const { text, languageTag } = useStreamLocale()
  const figures = useFigures()
  if (!numbers.scored) return <>–</>
  const each = (total: number) => figures.tenths(perGame(total, numbers.scored))
  return (
    <Explained told={scoreTold(numbers, text, languageTag)}>
      <span className="score-per-game">
        {each(numbers.kills)}
        <i>/</i>
        {each(numbers.deaths)}
        <i>/</i>
        {each(numbers.assists)}
      </span>
    </Explained>
  )
}

/** The damage dealt or taken per game; a dash while no game tells it. */
export function DamagePerGame({ numbers, way }: { numbers: Dealt & { games: number }; way: "dealt" | "taken" }) {
  const { text, languageTag } = useStreamLocale()
  const { whole } = useFigures()
  const each =
    way === "dealt"
      ? perGame(numbers.damageDealt, numbers.dealtGames)
      : perGame(numbers.damageTaken, numbers.takenGames)
  return <Explained told={damageTold(numbers, way, text, languageTag)}>{whole(each)}</Explained>
}

/** The damage dealt or taken per minute, which a long game does not raise; a dash while no length is known. */
export function DamagePerMinute({ numbers, way }: { numbers: Paced; way: "dealt" | "taken" }) {
  const { text, languageTag } = useStreamLocale()
  const { whole } = useFigures()
  const each =
    way === "dealt"
      ? perMinute(numbers.dealtTimed, numbers.dealtSeconds)
      : perMinute(numbers.takenTimed, numbers.takenSeconds)
  return <Explained told={paceTold(numbers, way, text, languageTag)}>{whole(each)}</Explained>
}

/** The share of some games that were won, with its word: "62% won". */
export function WonShare({ numbers }: { numbers: { wins: number; games: number } }) {
  const { text, languageTag } = useStreamLocale()
  const { percent } = useFigures()
  const share = percent(numbers.games ? numbers.wins / numbers.games : null)
  const [before, after] = text("thắng %s", "%s won").split("%s")
  return (
    <Explained told={winsTold(numbers, text, languageTag)} name>
      {before}
      <span className="hub-told">{share}</span>
      {after}
    </Explained>
  )
}

/**
 * The KDA of some games, which says what it means and how it comes from the counts when it is pointed at or tapped.
 * `named` writes "KDA" before the number, for a place no heading names.
 */
export function Kda({ numbers, named = false }: { numbers: Scored; named?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const { tenths } = useFigures()
  const value = tenths(kdaRatio(numbers))
  return (
    <Explained told={kdaTold(numbers, text, languageTag)} name={named}>
      {named && "KDA "}
      {named ? <span className="hub-told">{value}</span> : value}
    </Explained>
  )
}

/** The word "KDA" over numbers or above a column, which says how it is worked out. */
export function KdaWord() {
  const { text } = useStreamLocale()
  return (
    <Abbr
      short="KDA"
      long={kdaRule(text)}
      more={text(
        "Mỗi lần chết góp được bao nhiêu hạ gục hoặc hỗ trợ",
        "How many kills or assists come for every death",
      )}
    />
  )
}
