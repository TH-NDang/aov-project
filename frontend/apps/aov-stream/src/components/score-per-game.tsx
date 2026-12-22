import type { ReactNode } from "react"
import { kdaRatio, perGame, type Dealt, type Scored } from "../lib/end-stats"
import { damageTold, kdaRule, kdaTold, scoreTold, winsTold, type Told } from "../lib/score-words"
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
 * A figure, or its name, that says what it means and how it comes from the counts when it is pointed at or tapped.
 * `focus` lets the keyboard reach it too, for the few that lead a page.
 */
export function Explained({
  told,
  focus = false,
  children,
}: {
  told: Told | null
  focus?: boolean
  children: ReactNode
}) {
  return (
    <Tip label={told?.label} line={told?.line}>
      <span tabIndex={told && focus ? 0 : undefined}>{children}</span>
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

/** The share of some games that were won, with its word: "62% won". */
export function WonShare({ numbers }: { numbers: { wins: number; games: number } }) {
  const { text, languageTag } = useStreamLocale()
  const { percent } = useFigures()
  const share = percent(numbers.games ? numbers.wins / numbers.games : null)
  return <Explained told={winsTold(numbers, text, languageTag)}>{text(`thắng ${share}`, `${share} won`)}</Explained>
}

/**
 * The KDA of some games, which says what it means and how it comes from the counts when it is pointed at or tapped.
 * `named` writes "KDA" before the number, for a place no heading names.
 */
export function Kda({ numbers, named = false }: { numbers: Scored; named?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const { tenths } = useFigures()
  return (
    <Explained told={kdaTold(numbers, text, languageTag)}>
      {named && "KDA "}
      {tenths(kdaRatio(numbers))}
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
