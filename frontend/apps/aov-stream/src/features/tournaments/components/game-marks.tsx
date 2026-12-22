import type { CSSProperties } from "react"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import "./game-marks.css"

/** One game of a row of marks; `gap` starts another match. */
export type GameMark = { won: boolean | null; gap?: boolean }

/** Rows longer than this read as a bar of two parts, because marks thinner than three pixels are no marks. */
const MOST_MARKS = 60

/** The width of a cell that lets the longest row of a list fill `track` pixels; under three it is no cell any more. */
export const cellUnit = (longest: number, track: number) => Math.min(10, Math.floor(track / Math.max(1, longest)) - 1.5)

/**
 * Games in the order they were played, the first on the left, one mark each along a line: a game won stands above the
 * line, one lost hangs below it, and one nobody knows the result of is a hollow mark on the line. `fill` spreads the
 * marks over the width instead of giving each the same. The figures stand beside the marks.
 */
export function GameMarks({
  marks,
  unit = 7,
  height = 20,
  fill = false,
}: {
  marks: readonly (GameMark | boolean | null)[]
  unit?: number
  height?: number
  fill?: boolean
}) {
  const games = marks.map((mark): GameMark => (mark === null || typeof mark === "boolean" ? { won: mark } : mark))
  if (games.length > MOST_MARKS && !fill) {
    const won = games.filter((game) => game.won === true).length
    return <Tally wins={won} losses={games.filter((game) => game.won === false).length} length="180px" height={10} />
  }
  return (
    <span
      className="tn-marks"
      data-fill={fill || undefined}
      style={
        { "--mark-unit": `${unit}px`, "--mark-half": `${Math.max(2, Math.floor((height - 3) / 2))}px` } as CSSProperties
      }
      aria-hidden="true"
    >
      {games.map((game, index) => (
        <i
          key={index}
          data-won={game.won === true || undefined}
          data-open={game.won === null || undefined}
          data-gap={(game.gap && index > 0) || undefined}
        />
      ))}
    </span>
  )
}

/** What the two parts of a bar say in words when pointed at, such as "Group stage: won 46 games". */
export type TallyWords = { won: string; lost: string }

/**
 * Games won, then games lost, as one bar of two parts as long as the games are many. A bar given `told` writes each
 * number on its own part, and says in words what it counts when the part is pointed at.
 */
function Tally({
  wins,
  losses,
  length,
  height,
  told,
}: {
  wins: number
  losses: number
  length: string
  height: number
  told?: TallyWords
}) {
  const part = (won: boolean, count: number) => {
    const mark = (
      <i key={won ? "won" : "lost"} data-won={won ? "" : undefined} style={{ "--part": count } as CSSProperties}>
        {told && <b>{count}</b>}
      </i>
    )
    return told ? (
      <Tip key={won ? "won" : "lost"} label={won ? told.won : told.lost}>
        {mark}
      </Tip>
    ) : (
      mark
    )
  }
  return (
    <span
      className="tn-marks-tally"
      data-told={told ? "" : undefined}
      style={{ "--tally-length": length, "--mark-height": `${height}px` } as CSSProperties}
      aria-hidden="true"
    >
      {wins > 0 && part(true, wins)}
      {losses > 0 && part(false, losses)}
    </span>
  )
}

/**
 * Games won, then games lost, as one bar of two parts: for rows where the order the games were played in says nothing.
 * One unit for all rows of a list, so a short row looks short; `whole` is the longest row, for lists too long for a
 * unit of three pixels.
 */
export function GameCells({
  wins,
  losses,
  unit,
  whole,
  height = 12,
  told,
}: {
  wins: number
  losses: number
  unit: number
  whole: number
  height?: number
  /** Writes the numbers on the bar, and what each counts for a pointer. */
  told?: TallyWords
}) {
  const games = wins + losses
  const length = unit < 3 ? `${(games / (whole || 1)) * 100}%` : `${games * (unit + 1.5)}px`
  return <Tally wins={wins} losses={losses} length={length} height={height} told={told} />
}

/** The words for the bars of two parts: the colour of the games won and of those lost, by `who` where it is said. */
export function GameTallyLegend({ who }: { who?: string }) {
  const { text } = useStreamLocale()
  return (
    <span className="tn-marks-legend" data-tally="" aria-hidden="true">
      <span>
        <i data-won="" />
        {who ? text(`${who} thắng`, `${who} won`) : text("thắng", "won")}
      </span>
      <span>
        <i />
        {who ? text(`${who} thua`, `${who} lost`) : text("thua", "lost")}
      </span>
    </span>
  )
}
