import { Link } from "react-router"
import type { PeekTurns } from "../../components/piece-peek"
import { LookWay } from "../../components/look-link"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { HERO_ROLES, localizedHeroOptions, type HeroPosition } from "../../lib/hero-classifications"
import { matchupsPath } from "../../lib/matchup-address"
import { warehousePath } from "../../lib/wiki-catalog"
import { ItemCard } from "./item-card"
import { LaneTiers, MatchupFace, Pips, SideTitle, useChanges, useLanes } from "./matchup-parts"
import { KitReasons, MatchupProof } from "./matchup-proof"
import { cardSide, otherHero, type LaneStanding, type MatchupSide } from "./model/matchup-model"
import { hasMoved, stepName } from "./model/matchup-tiers"
import { LEVEL_WORDS, REASON_WORDS, SOURCE_WORDS } from "./model/matchup-words"
import { useMatchupsData, type MatchupsData } from "./use-matchups"
import "./matchup-card.css"

/** The most height a card of a hero takes, for the side it stands on. */
export const CARD_HEIGHT = 440

/*
 * What a card is about, as one string: a hero in a lane of the ranking, a hero as one of a pair, or an item.
 */
export const heroPiece = (code: string, lane?: HeroPosition) => `hero|${code}|${lane ?? ""}`
export const pairPiece = (key: string, code: string) => `pair|${code}|${key}`
export const itemPiece = (code: string) => `item|${code}|`

/** What the sheet of a card is titled on a phone. */
export function pieceName(piece: string, data: MatchupsData) {
  const [kind, code = ""] = piece.split("|")
  return kind === "item" ? data.itemName(code) : data.heroName(code)
}

/** The few who beat a hero or are beaten by it; a press turns the card to them. */
function CardSide({
  code,
  side,
  without,
  turns,
}: {
  code: string
  side: MatchupSide
  without?: string
  turns: PeekTurns
}) {
  const text = useWikiText()
  const { model, heroName } = useMatchupsData()
  const shown = cardSide(model.heroes.get(code)!, side, without)
  if (!shown.length) return null
  return (
    <section className="wiki-matchup-card-side">
      <h4>
        <SideTitle side={side} code={code} />
      </h4>
      <ul>
        {shown.map((matchup) => {
          const other = otherHero(matchup, side)
          const { level, kit } = matchup
          const words =
            level > 0
              ? text(...LEVEL_WORDS[level]!)
              : level < 0 && kit
                ? text(...REASON_WORDS[kit.answers[0]!.reason].name)
                : text(...LEVEL_WORDS[0]!)
          return (
            <li key={matchup.key}>
              <button
                type="button"
                aria-label={`${heroName(other)}, ${words}`}
                onClick={() => turns.turn(pairPiece(matchup.key, other))}
              >
                <MatchupFace code={other} guess={level === 0} />
                <b>{heroName(other)}</b>
                {level > 0 ? (
                  <Pips count={level} />
                ) : (
                  <small>{level < 0 ? text("Bộ chiêu", "Abilities") : words}</small>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The hero between the two sides of its card, with its tier in each lane. */
function CardHero({ code, lane }: { code: string; lane?: HeroPosition }) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const { model, heroOf, heroName } = useMatchupsData()
  const lanes = useLanes()
  const changes = useChanges()
  const hero = model.heroes.get(code)!
  const standing = hero.lanes.find((entry) => entry.lane === lane)
  const roles = localizedHeroOptions(HERO_ROLES, locale)
    .filter((option) => heroOf(code)?.roles.includes(option.value))
    .map((option) => option.label)
  const changed = changes(hero)
  return (
    <div className="wiki-matchup-card-hero">
      <MatchupFace code={code} />
      <div>
        <strong>{heroName(code)}</strong>
        {standing ? (
          <>
            {hero.lanes.length > 1 && <p>{lanes.lane(standing.lane).label}</p>}
            <SourceSteps standing={standing} />
            {changed && <p>{changed}</p>}
          </>
        ) : (
          <p>{roles.join(", ")}</p>
        )}
      </div>
      <LaneTiers lanes={hero.lanes} size={20} brief />
      <span className="sr-only">{text("Thứ hạng", "Tier list")}</span>
    </div>
  )
}

/** The step each source gives the hero in the lane it was opened from. */
function SourceSteps({ standing }: { standing: LaneStanding }) {
  const text = useWikiText()
  return (
    <p>
      {(["ranked", "events", "players"] as const)
        .filter((source) => standing[source] >= 0)
        .map((source) => (
          <span key={source}>
            {text(...SOURCE_WORDS[source])} {stepName(standing[source])}
            {source === "players" &&
              hasMoved(standing) &&
              ` (${text("trước", "before")} ${stepName(standing.playersListed)})`}
          </span>
        ))}
    </p>
  )
}

/**
 * The card of a hero: who beats it on top, the hero, then whom it beats, and the ways on. Opened from one side of
 * another hero it also tells why the two stand so; its own faces turn the card to those heroes.
 */
function HeroCard({ code, lane, pair, turns }: { code: string; lane?: HeroPosition; pair?: string; turns: PeekTurns }) {
  const text = useWikiText()
  const { href } = useWikiContext()
  const { model, heroOf } = useMatchupsData()
  const matchup = pair ? model.matchups.get(pair) : undefined
  const without = matchup && (matchup.over === code ? matchup.under : matchup.over)
  return (
    <>
      <CardSide code={code} side="beatenBy" without={without} turns={turns} />
      <CardHero code={code} lane={lane} />
      <CardSide code={code} side="beats" without={without} turns={turns} />
      {matchup?.kit && <KitReasons matchup={matchup} />}
      {matchup && <MatchupProof matchup={matchup} />}
      <div className="wiki-matchup-card-ways">
        <Link to={href(matchupsPath(code))} data-main="">
          {text("Xem khắc chế", "See matchups")}
        </Link>
        <LookWay to={href(heroOf(code)?.path ?? `/hero/${code}`)}>{text("Trang tướng", "Hero page")}</LookWay>
      </div>
    </>
  )
}

/** The card of a piece of the page (`heroPiece`, `pairPiece`, `itemPiece`), with the way back once it was turned. */
export function MatchupCard({ piece, turns }: { piece: string; turns: PeekTurns }) {
  const text = useWikiText()
  const { href } = useWikiContext()
  const data = useMatchupsData()
  const [kind, code = "", rest] = piece.split("|")
  return (
    <div className="wiki-matchup-card" data-kind={kind}>
      {turns.back && (
        <button type="button" className="wiki-matchup-card-back" onClick={turns.back.go}>
          <WikiIcon name="chevron" size={16} />
          {pieceName(turns.back.piece, data)}
        </button>
      )}
      {kind === "item" ? (
        <>
          <ItemCard code={code} />
          <div className="wiki-matchup-card-ways">
            <LookWay to={href(warehousePath("items", code))}>{text("Chi tiết trang bị", "Item details")}</LookWay>
          </div>
        </>
      ) : (
        <HeroCard
          code={code}
          lane={kind === "hero" && rest ? (rest as HeroPosition) : undefined}
          pair={kind === "pair" ? rest : undefined}
          turns={turns}
        />
      )}
    </div>
  )
}
