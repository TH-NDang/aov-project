import { kdaRatio, perGame, type Scored } from "../lib/end-stats"
import { kdaRule, kdaTold } from "../lib/score-words"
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

/** Kills, deaths and assists per game, each with one decimal; a dash while no game tells them. */
export function ScorePerGame({ numbers }: { numbers: Scored }) {
  const figures = useFigures()
  if (!numbers.scored) return <>–</>
  const each = (total: number) => figures.tenths(perGame(total, numbers.scored))
  return (
    <span className="score-per-game">
      {each(numbers.kills)}
      <i>/</i>
      {each(numbers.deaths)}
      <i>/</i>
      {each(numbers.assists)}
    </span>
  )
}

/**
 * The KDA of some games, which says what it means and how it comes from the counts when it is pointed at or tapped.
 * `named` writes "KDA" before the number, for a place no heading names.
 */
export function Kda({ numbers, named = false }: { numbers: Scored; named?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const { tenths } = useFigures()
  const told = kdaTold(numbers, text, languageTag)
  return (
    <Tip label={told?.label} line={told?.line}>
      <span>
        {named && "KDA "}
        {tenths(kdaRatio(numbers))}
      </span>
    </Tip>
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
