import { useId, useLayoutEffect, useRef, type ReactNode } from "react"
import { Link, useNavigationType } from "react-router"
import { PiecePeek, type Peek } from "../../components/piece-peek"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { HERO_ROLES, localizedHeroOptions } from "../../lib/hero-classifications"
import { AbilityAnswers } from "./ability-answers"
import { HeroPlay } from "./hero-play"
import { HeroSteps } from "./hero-steps"
import { ItemAnswers } from "./item-answers"
import { CARD_HEIGHT, MatchupCard, pieceName } from "./matchup-card"
import { GamePartsMark, LaneTiers, MatchupFace, Pips } from "./matchup-parts"
import { MatchupSide } from "./matchup-side"
import { LANES } from "./model/matchup-tiers"
import type { MatchupHero } from "./model/matchup-model"
import { DIFFICULTY_WORDS, PHASES, type Words } from "./model/matchup-words"
import { useMatchupChoices, useMatchupsData } from "./use-matchups"
import "./hero-stage.css"

/** What more there is to a hero, one part at a time under its two sides. */
const PARTS = {
  items: ["Đồ khắc chế", "Counter items"],
  abilities: ["Bộ chiêu", "Abilities"],
  tiers: ["Thứ hạng", "Tier list"],
  play: ["Lối chơi", "Playstyle"],
} satisfies Record<string, Words>
type Part = keyof typeof PARTS
const PART_KEYS = Object.keys(PARTS) as Part[]

/** The hero between those that beat it and those it beats. */
function StageHero({ hero }: { hero: MatchupHero }) {
  const text = useWikiText()
  const { locale, href } = useWikiContext()
  const { heroOf, heroName } = useMatchupsData()
  const { params } = useMatchupChoices()
  const entry = heroOf(hero.code)
  const roles = localizedHeroOptions(HERO_ROLES, locale).filter((option) => entry?.roles.includes(option.value))
  const phase = hero.phase[0] && PHASES[hero.phase[0]]
  return (
    <header className="wiki-matchups-hero">
      <MatchupFace code={hero.code} />
      <div>
        <h2>{heroName(hero.code)}</h2>
        <p>{roles.map((option) => option.label).join(", ")}</p>
      </div>
      <LaneTiers lanes={hero.lanes} size={28} marked={LANES.find((lane) => lane === params.get("lane"))} />
      <dl>
        <div>
          <dt>{text("Độ khó", "Difficulty")}</dt>
          <dd>
            <Pips count={hero.difficulty} of={4} />
            {text(...DIFFICULTY_WORDS[hero.difficulty - 1]!)}
          </dd>
        </div>
        <div>
          <dt>{text("Mạnh lúc", "Strong in")}</dt>
          <dd>
            {phase && <GamePartsMark parts={phase.parts} />}
            {phase ? text(...phase.words) : text("Chưa đủ ván", "Too few games")}
          </dd>
        </div>
      </dl>
      <Link className="wiki-matchups-hero-page" to={href(entry?.path ?? `/hero/${hero.code}`)}>
        <span>{text("Trang tướng", "Hero page")}</span>
        <WikiIcon name="arrow" size={16} />
      </Link>
    </header>
  )
}

/** The parts under the two sides; the one being read stays open when the hero changes. */
function StageParts({ hero, peek }: { hero: MatchupHero; peek: Peek }) {
  const text = useWikiText()
  const id = useId()
  const { params, set } = useMatchupChoices()
  const part = PART_KEYS.find((key) => key === params.get("part")) ?? "items"
  const choose = (key: Part) => set({ part: key === "items" ? null : key })
  const panels: Record<Part, () => ReactNode> = {
    items: () => <ItemAnswers hero={hero} peek={peek} />,
    abilities: () => <AbilityAnswers hero={hero} peek={peek} />,
    tiers: () => <HeroSteps hero={hero} />,
    play: () => <HeroPlay hero={hero} peek={peek} />,
  }
  return (
    <>
      <div className="wiki-matchups-parts plate-tabs" role="tablist" aria-label={text("Xem thêm", "More")}>
        {PART_KEYS.map((key, at) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`${id}-${key}`}
            aria-controls={`${id}-panel`}
            aria-selected={key === part}
            tabIndex={key === part ? 0 : -1}
            onClick={() => choose(key)}
            onKeyDown={(event) => {
              const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
              if (!step) return
              const next = PART_KEYS[(at + step + PART_KEYS.length) % PART_KEYS.length]!
              choose(next)
              document.getElementById(`${id}-${next}`)?.focus()
            }}
          >
            {text(...PARTS[key])}
          </button>
        ))}
      </div>
      <div
        className="wiki-matchups-part"
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${part}`}
        data-part={part}
      >
        {panels[part]()}
      </div>
    </>
  )
}

/** A hero gone to from a card starts at its top; one taken from the board stays at the part being read. */
function useStartInView() {
  const stage = useRef<HTMLElement>(null)
  const action = useNavigationType()
  useLayoutEffect(() => {
    const top = stage.current!.getBoundingClientRect().top
    const margin = parseFloat(getComputedStyle(stage.current!).scrollMarginTop)
    if (action === "PUSH" && top < margin) stage.current!.scrollIntoView()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- each hero is a stage of its own, so once is enough
  }, [])
  return stage
}

/**
 * One hero: those that beat it on top, itself, those it beats, and what more there is to know of it. A press on any
 * hero or item only opens its card; the card has the ways on.
 */
export function HeroStage({ hero }: { hero: MatchupHero }) {
  const data = useMatchupsData()
  const { source } = useMatchupChoices()
  const stage = useStartInView()
  return (
    <PiecePeek
      className="wiki-matchup-peek"
      tall={CARD_HEIGHT}
      sheet={(piece) => pieceName(piece, data)}
      card={(piece, turns) => <MatchupCard piece={piece} turns={turns} />}
    >
      {(peek) => (
        <article ref={stage} className="wiki-matchups-stage" aria-label={data.heroName(hero.code)}>
          <MatchupSide hero={hero} side="beatenBy" source={source} peek={peek} />
          <StageHero hero={hero} />
          <MatchupSide hero={hero} side="beats" source={source} peek={peek} />
          <StageParts hero={hero} peek={peek} />
        </article>
      )}
    </PiecePeek>
  )
}
