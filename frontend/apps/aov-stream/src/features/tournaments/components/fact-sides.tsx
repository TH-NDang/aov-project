import { Link } from "react-router"
import type { Side } from "@aov/community-contracts"
import { Abbr } from "../../../components/abbr"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { sideSplits, type Sides } from "../../../lib/facts-model"
import { gamesText } from "../../../lib/feed-words"
import { sidesWords } from "../../../lib/highlights"
import { stageName } from "../../../lib/match-labels"
import { shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import { STATS_PLACES } from "./stats-summary"
import "./fact-sides.css"

/** A part of the competition and what each side won in it; the whole competition's line stands first. */
type SplitLine = { key: string; name: string; blue: number; red: number; whole?: boolean }

/** One side's share of a part's games over the games it won; the side that won more stands strong. */
function SideCell({ data, line, side }: { data: StatsData; line: SplitLine; side: Side }) {
  const { text, languageTag } = useStreamLocale()
  const games = line.blue + line.red
  const own = side === "BLUE" ? line.blue : line.red
  const other = side === "BLUE" ? line.red : line.blue
  const sideName = side === "BLUE" ? text("Bên xanh", "Blue side") : text("Bên đỏ", "Red side")
  const share = shareText(own, games)
  const body = (
    <>
      <b>{share}</b>
      <small>{gamesText(own, text, languageTag)}</small>
    </>
  )
  return (
    <td data-side={side} data-ahead={own > other || undefined}>
      <Tip
        label={line.name}
        line={text(
          `${sideName} thắng ${gamesText(own, text, languageTag)} trong ${games} ván`,
          `${sideName} won ${gamesText(own, text, languageTag)} of ${games}`,
        )}
      >
        {line.whole && own > 0 ? (
          <Link to={statsHref(data.view.id, { question: { side, won: true }, scope: data.period?.key })}>{body}</Link>
        ) : (
          <span tabIndex={0}>{body}</span>
        )}
      </Tip>
    </td>
  )
}

/**
 * What the two sides of the map won, as a small table of shares: the whole competition first, then stage by stage
 * and in the deciding games, each share over the games it counts, the side that won more standing strong. A verdict
 * beside the title says whether the difference is one that chance makes, or one that the teams on the sides explain;
 * pointed at or tapped, it says so in a sentence. A screen reader hears that sentence after the heading, which stays
 * short in the list of headings.
 */
export function FactSides({ data, sides }: { data: StatsData; sides: Sides }) {
  const { text, languageTag } = useStreamLocale()
  const { verdict, sentence } = sidesWords(sides, text, languageTag)
  const splits = sideSplits(data.feed)
  const decided = sides.blue + sides.red
  const lines: SplitLine[] = [
    { key: "whole", name: text("Cả giải", "Whole event"), blue: sides.blue, red: sides.red, whole: true },
    ...splits.map((split) => ({
      key: split.stage?.code ?? "decider",
      name: split.stage ? stageName(split.stage.name) : text("Ván quyết định", "Deciding games"),
      blue: split.blue,
      red: split.red,
    })),
  ]
  const title = text("Bên xanh, bên đỏ", "Blue side, red side")
  return (
    <Section id={STATS_PLACES.sides} rank="part" title={title} note={<Abbr plain short={verdict} long={sentence} />}>
      <p className="sr-only">{sentence}</p>
      {decided > 0 && (
        <table className="tn-fact-sides" aria-label={title}>
          <thead>
            <tr>
              <td />
              <th scope="col" data-side="BLUE">
                {text("Bên xanh thắng", "Blue side won")}
              </th>
              <th scope="col" data-side="RED">
                {text("Bên đỏ thắng", "Red side won")}
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.key} data-whole={line.whole || undefined}>
                <th scope="row">{line.name}</th>
                <SideCell data={data} line={line} side="BLUE" />
                <SideCell data={data} line={line} side="RED" />
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Section>
  )
}
