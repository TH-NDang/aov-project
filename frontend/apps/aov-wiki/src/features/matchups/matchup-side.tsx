import { marketName } from "@aov/ui/lib/locale-text"
import type { Peek } from "../../components/piece-peek"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { pairPiece } from "./matchup-card"
import { MatchupFace, Pips, SideTitle } from "./matchup-parts"
import {
  kitSideOf,
  mainCount,
  marksOf,
  otherHero,
  sideOf,
  type Matchup,
  type MatchupHero,
  type MatchupSide as Side,
  type MatchupSource,
} from "./model/matchup-model"
import { LEVEL_WORDS, REASON_WORDS, SOURCE_WORDS } from "./model/matchup-words"
import { useMatchupsData } from "./use-matchups"
import "./matchup-side.css"

/** How many the abilities alone speak for stand under a side; the part on the abilities has all of them. */
const BY_ABILITIES = 5

/** What a source has to say of a pair beside its marks. */
function useSourceNote(source: MatchupSource) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  return ({ times, boards }: Matchup) => {
    if (source === "events") {
      const often = times.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      return text(`gấp ${often} lần`, `${often}x usual`)
    }
    if (source === "ranked")
      return boards.length > 1
        ? text(`${boards.length} khu vực`, `${boards.length} regions`)
        : marketName(boards[0]!, locale)
    return undefined
  }
}

/** One hero of a side: the clear ones large with their name and marks, the others by their face alone. */
export function MatchupTile({
  matchup,
  side,
  source = "all",
  small = false,
  peek,
}: {
  matchup: Matchup
  side: Side
  source?: MatchupSource
  small?: boolean
  peek: Peek
}) {
  const text = useWikiText()
  const { heroName } = useMatchupsData()
  const note = useSourceNote(source)(matchup)
  const other = otherHero(matchup, side)
  const marks = marksOf(matchup, source)
  const words = marks >= 0 ? text(...LEVEL_WORDS[marks]!) : undefined
  return (
    <button
      type="button"
      {...peek(pairPiece(matchup.key, other))}
      className="wiki-matchup-tile"
      aria-label={[heroName(other), words, note].filter(Boolean).join(", ")}
    >
      <MatchupFace code={other} guess={marks === 0} />
      {!small && (
        <>
          <b>{heroName(other)}</b>
          {marks > 0 ? <Pips count={marks} /> : words && <small>{words}</small>}
          {note && <small>{note}</small>}
        </>
      )}
    </button>
  )
}

/** Those who beat the hero, or those it beats, by the chosen source, then the few its abilities alone speak for. */
export function MatchupSide({
  hero,
  side,
  source,
  peek,
}: {
  hero: MatchupHero
  side: Side
  source: MatchupSource
  peek: Peek
}) {
  const text = useWikiText()
  const { heroName } = useMatchupsData()
  const listed = sideOf(hero, side, source)
  const large = mainCount(listed, source)
  const rest = listed.slice(large)
  const kits =
    source === "all"
      ? kitSideOf(hero, side)
          .filter(({ level }) => level <= 0)
          .slice(0, BY_ABILITIES)
      : []
  return (
    <section className="wiki-matchups-side">
      <h3>
        <SideTitle side={side} code={hero.code} />
      </h3>
      {listed.length > 0 && (
        <div className="wiki-matchups-side-faces">
          <ul>
            {listed.slice(0, large).map((matchup) => (
              <li key={matchup.key}>
                <MatchupTile matchup={matchup} side={side} source={source} peek={peek} />
              </li>
            ))}
          </ul>
          {rest.length > 0 && (
            <ul data-small="" aria-label={text("Khắc chế nhẹ hơn", "Lighter counters")}>
              {rest.map((matchup) => (
                <li key={matchup.key}>
                  <MatchupTile matchup={matchup} side={side} source={source} small peek={peek} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {!listed.length && !kits.length && (
        <p className="wiki-matchups-none">
          {text(
            `${text(...SOURCE_WORDS[source])}: chưa thấy tướng nào.`,
            `${text(...SOURCE_WORDS[source])}: no hero stands out yet.`,
          )}
        </p>
      )}
      {kits.length > 0 && (
        <div className="wiki-matchups-side-kits">
          <p>{text("Theo bộ chiêu", "By abilities")}</p>
          <ul>
            {kits.map((matchup) => {
              const other = otherHero(matchup, side)
              return (
                <li key={matchup.key}>
                  <button type="button" {...peek(pairPiece(matchup.key, other))} className="wiki-matchup-chip">
                    <MatchupFace code={other} />
                    <span>
                      <b>{heroName(other)}</b>
                      <small>{text(...REASON_WORDS[matchup.kit!.answers[0]!.reason].name)}</small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
