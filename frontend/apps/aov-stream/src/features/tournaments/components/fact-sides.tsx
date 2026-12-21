import type { CSSProperties } from "react"
import { Link } from "react-router"
import type { Side } from "@aov/community-contracts"
import { Abbr } from "../../../components/abbr"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { sideSplits, type SideSplit, type Sides } from "../../../lib/facts-model"
import { gamesText } from "../../../lib/feed-words"
import { sidesWords } from "../../../lib/highlights"
import { stageName } from "../../../lib/match-labels"
import { shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { FactWords } from "./fact-words"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./fact-sides.css"

/** One part's split as a thin bar with each side's share at its end. */
function SplitRow({ split }: { split: SideSplit }) {
  const { text, languageTag } = useStreamLocale()
  const games = split.blue + split.red
  const name = split.stage ? stageName(split.stage.name) : text("Ván quyết định", "Deciding games")
  const number = (value: number) => value.toLocaleString(languageTag)
  return (
    <li>
      <span>{name}</span>
      <Tip
        label={name}
        line={text(
          `Bên xanh thắng ${number(split.blue)}, bên đỏ thắng ${gamesText(split.red, text, languageTag)}`,
          `Blue side won ${number(split.blue)}, red side won ${gamesText(split.red, text, languageTag)}`,
        )}
      >
        <span className="tn-fact-sides-split" tabIndex={0}>
          <b data-side="BLUE">{shareText(split.blue, games)}</b>
          <span className="tn-fact-sides-bar" aria-hidden="true">
            {split.blue > 0 && <i data-side="BLUE" style={{ "--part": split.blue } as CSSProperties} />}
            {split.red > 0 && <i data-side="RED" style={{ "--part": split.red } as CSSProperties} />}
          </span>
          <b data-side="RED">{shareText(split.red, games)}</b>
        </span>
      </Tip>
    </li>
  )
}

/**
 * What the two sides of the map won, as two parts of one bar. A verdict beside the title says whether the difference is
 * one that chance makes, or one that the teams on the sides explain; pointed at or tapped, it says so in a sentence. A
 * screen reader hears that sentence after the heading, which stays short in the list of headings.
 */
export function FactSides({ data, sides }: { data: StatsData; sides: Sides }) {
  const { text, languageTag } = useStreamLocale()
  const { verdict, sentence } = sidesWords(sides, text, languageTag)
  const splits = sideSplits(data.feed)
  const decided = sides.blue + sides.red
  const parts: [Side, number, string][] = [
    ["BLUE", sides.blue, text("Bên xanh thắng", "Blue side won")],
    ["RED", sides.red, text("Bên đỏ thắng", "Red side won")],
  ]
  return (
    <Section
      rank="part"
      title={text("Bên xanh, bên đỏ", "Blue side, red side")}
      note={<Abbr plain short={verdict} long={sentence} />}
    >
      <p className="sr-only">{sentence}</p>
      <div className="tn-fact-sides">
        {decided > 0 && (
          <p className="tn-fact-sides-shares">
            {parts.map(([side, count, name]) => (
              <Tip key={side} label={`${name} ${shareText(count, decided)}`} line={gamesText(count, text, languageTag)}>
                <b data-side={side}>{shareText(count, decided)}</b>
              </Tip>
            ))}
          </p>
        )}
        <span className="tn-fact-sides-bar" aria-hidden="true">
          {parts.map(([side, count]) =>
            count > 0 ? <i key={side} data-side={side} style={{ "--part": count } as CSSProperties} /> : null,
          )}
        </span>
        <ul>
          {parts.map(([side, count, name]) => {
            const said = `${name} *${gamesText(count, text, languageTag)}*`
            return (
              <li key={side}>
                {count > 0 ? (
                  <Link to={statsHref(data.view.id, { question: { side, won: true }, scope: data.period?.key })}>
                    <FactWords words={said} />
                  </Link>
                ) : (
                  <FactWords words={said} />
                )}
              </li>
            )
          })}
        </ul>
        {splits.length > 0 && (
          <ul className="tn-fact-sides-splits">
            {splits.map((split) => (
              <SplitRow key={split.stage?.code ?? "decider"} split={split} />
            ))}
          </ul>
        )}
      </div>
    </Section>
  )
}
