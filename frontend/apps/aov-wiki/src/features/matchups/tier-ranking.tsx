import { useRef, type MouseEvent } from "react"
import { Link } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { HeroFilterChips } from "../../components/hero-filter-chips"
import { HeroGlyph } from "../../components/hero-glyph"
import { PiecePeek, type PeekProps } from "../../components/piece-peek"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { matchupsPath } from "../../lib/matchup-address"
import { CARD_HEIGHT, heroPiece, MatchupCard, pieceName } from "./matchup-card"
import { MatchupFace, MovedMark, StepMark, useLanes } from "./matchup-parts"
import { LANES, placedHeroes, stepName, tierLines, tierOf, type PlacedHero } from "./model/matchup-tiers"
import { SourceBar } from "./source-bar"
import { useMatchupChoices, useMatchupsData } from "./use-matchups"
import "./tier-ranking.css"

/** A press meant for the browser: a new tab, a new window or a download. */
const forBrowser = (event: MouseEvent) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey

/**
 * A hero in the ranking. A mouse or a key goes on to its two sides, which the card shows first while the mouse rests on
 * it; a finger cannot rest, so a tap opens the card and its button is the way on.
 */
function RankedHero({ placed, peek }: { placed: PlacedHero; peek: PeekProps }) {
  const { href } = useWikiContext()
  const { heroName } = useMatchupsData()
  const { source } = useMatchupChoices()
  const compact = usePageLayout() === "compact"
  const touched = useRef(false)
  const { hero, standing } = placed
  return (
    <Link
      {...peek}
      to={href(matchupsPath(hero.code))}
      className="wiki-matchups-ranked"
      aria-label={`${heroName(hero.code)}, ${stepName(source === "all" ? standing.step : standing[source])}`}
      onPointerDown={(event) => {
        touched.current = event.pointerType !== "mouse"
        peek.onPointerDown(event)
      }}
      onClick={(event) => {
        if (forBrowser(event) || (!compact && !touched.current)) return
        event.preventDefault()
        peek.onClick(event)
      }}
    >
      <MatchupFace code={hero.code}>{source === "players" && <MovedMark standing={standing} />}</MatchupFace>
    </Link>
  )
}

/**
 * How strong every hero is now, a line for each step from T0+ to T4−: in every lane it is played in on a wide screen,
 * and on a phone in one lane at a time, or once each where it stands highest.
 */
export function TierRanking() {
  const compact = usePageLayout() === "compact"
  const text = useWikiText()
  const data = useMatchupsData()
  const { params, set, source } = useMatchupChoices()
  const { lanes, lane } = useLanes()
  const chosen = LANES.find((value) => value === params.get("lane")) ?? null
  const columns = compact
    ? [placedHeroes(data.model, source, chosen)]
    : LANES.map((value) => placedHeroes(data.model, source, value))
  return (
    <section className="wiki-matchups-ranking" aria-label={text("Thứ hạng", "Tier list")}>
      <SourceBar view="ranking">
        {compact && (
          <HeroFilterChips
            label={text("Vị trí", "Lane")}
            options={lanes}
            selected={chosen ? [chosen] : []}
            onToggle={(value) => set({ lane: value === chosen ? null : value })}
            layout="icons"
          />
        )}
      </SourceBar>
      <PiecePeek
        className="wiki-matchup-peek"
        tall={CARD_HEIGHT}
        sheet={(piece) => pieceName(piece, data)}
        card={(piece, turns) => <MatchupCard piece={piece} turns={turns} />}
      >
        {(peek) => (
          <div className="wiki-matchups-lines">
            {!compact && (
              <div className="wiki-matchups-columns" aria-hidden="true">
                <span />
                {LANES.map((value) => (
                  <span key={value}>
                    <HeroGlyph name={lane(value).glyph} />
                    {lane(value).label}
                  </span>
                ))}
              </div>
            )}
            {tierLines(columns, source).map((line) => (
              <section
                key={line.step}
                className="wiki-matchups-line"
                data-tier={tierOf(line.step).tier}
                data-leads={line.leads || undefined}
              >
                <h3>
                  <StepMark step={line.step} size={23} />
                </h3>
                {line.columns.map((column, at) => (
                  <div key={at}>
                    {column.map((placed) => (
                      <RankedHero
                        key={placed.hero.code}
                        placed={placed}
                        peek={peek(heroPiece(placed.hero.code, placed.standing.lane))}
                      />
                    ))}
                  </div>
                ))}
              </section>
            ))}
          </div>
        )}
      </PiecePeek>
    </section>
  )
}
