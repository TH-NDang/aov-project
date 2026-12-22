import { perGame, type Scored } from "../lib/end-stats"
import { useStreamLocale } from "./stream-locale"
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
