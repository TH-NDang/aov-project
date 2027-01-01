import type { Peek } from "../../components/piece-peek"
import { useWikiText } from "../../context/wiki-context"
import { MatchupTile } from "./matchup-side"
import { kitSideOf, MATCHUP_SIDES, type Matchup, type MatchupHero, type MatchupSide } from "./model/matchup-model"
import { abilityNames, REASON_WORDS, sideTitle, weaknessOf } from "./model/matchup-words"
import { useMatchupsData } from "./use-matchups"
import "./ability-answers.css"

/** A side by the reasons in the abilities: each reason once, with everybody it holds for first. */
function useReasons(hero: MatchupHero, side: MatchupSide) {
  const text = useWikiText()
  const groups = new Map<string, { told: Set<string>; matchups: Matchup[] }>()
  for (const matchup of kitSideOf(hero, side)) {
    const { reason, over, under } = matchup.kit!.answers[0]!
    const name = text(...REASON_WORDS[reason].name)
    const group = groups.get(name) ?? { told: new Set<string>(), matchups: [] }
    // What of this hero it is about: what it lives on, or the abilities it does it with.
    const told = side === "beatenBy" ? weaknessOf(reason, under, hero.code, text) : abilityNames(over, text)
    if (told) group.told.add(told)
    group.matchups.push(matchup)
    groups.set(name, group)
  }
  return [...groups].map(([name, { told, matchups }]) => ({ name, told: [...told].join("; "), matchups }))
}

function AbilitySide({ hero, side, peek }: { hero: MatchupHero; side: MatchupSide; peek: Peek }) {
  const text = useWikiText()
  const { heroName } = useMatchupsData()
  const reasons = useReasons(hero, side)
  return (
    <section>
      <h3>{sideTitle(side, heroName(hero.code), text)}</h3>
      {!reasons.length && (
        <p className="wiki-matchups-none">{text("Chưa thấy bộ chiêu nào khắc rõ.", "No abilities clearly counter.")}</p>
      )}
      <div className="wiki-matchups-causes">
        {reasons.map(({ name, told, matchups }) => (
          <section key={name}>
            <h4>
              {name}
              {told && <small>{told}</small>}
            </h4>
            <ul>
              {matchups.map((matchup) => (
                <li key={matchup.key}>
                  <MatchupTile matchup={matchup} side={side} peek={peek} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  )
}

/** Everybody whose abilities answer those of a hero, or are answered by them, one reason at a time. */
export const AbilityAnswers = ({ hero, peek }: { hero: MatchupHero; peek: Peek }) =>
  MATCHUP_SIDES.map((side) => <AbilitySide key={side} hero={hero} side={side} peek={peek} />)
