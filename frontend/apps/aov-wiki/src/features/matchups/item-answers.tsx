import { useId, type ReactNode } from "react"
import { HeroGlyph } from "../../components/hero-glyph"
import { HeroQuickSwitch } from "../../components/hero-quick-switch"
import type { Peek } from "../../components/piece-peek"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { HERO_ROLES, localizedHeroOptions } from "../../lib/hero-classifications"
import { patchDayLabel } from "../../lib/patch-day-label"
import { itemPiece } from "./matchup-card"
import { GuardMark, MatchupFace, MatchupItem } from "./matchup-parts"
import { ENOUGH_SEATS, guards, hides, itemIdeas, rolesOf, type ItemIdea } from "./model/matchup-items"
import type { MatchupHero } from "./model/matchup-model"
import { EFFECT_WORDS, IDEA_WORDS, STEALS_WORDS, withAbilities } from "./model/matchup-words"
import { useMatchupChoices, useMatchupsData } from "./use-matchups"
import "./item-answers.css"

/** Items teams have clearly more often against the hero than otherwise. */
function CountedItems({ hero, peek }: { hero: MatchupHero; peek: Peek }) {
  const text = useWikiText()
  const { model, itemName, heroName } = useMatchupsData()
  const effectOf = (code: string) => {
    const effect = model.items.get(code)?.effect
    // Cutting healing does nothing to a hero that only steals life, so the item is not there for that.
    if (!effect || (effect === "cutHealing" && hero.steals)) return undefined
    return effect === "sight" && hides(hero) ? IDEA_WORDS.stealth.answer : EFFECT_WORDS[effect]
  }
  return (
    <>
      <ul className="wiki-matchups-counted">
        {hero.counted!.map(([code, share, usual]) => {
          const effect = effectOf(code)
          return (
            <li key={code}>
              <button type="button" {...peek(itemPiece(code))}>
                <MatchupItem code={code} />
                <span>
                  <b>{itemName(code)}</b>
                  {effect && <small>{text(...effect)}</small>}
                </span>
                <span>
                  <b>{share}%</b>
                  <small>{text(`thường ${usual}%`, `usually ${usual}%`)}</small>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="wiki-matchups-none">
        {text(
          `Phần trăm đội có món này khi gặp ${heroName(hero.code)}.`,
          `Share of teams with the item against ${heroName(hero.code)}.`,
        )}
      </p>
    </>
  )
}

/** Under an item: that it is protection, or the roles that build it; for a hero to play, how often that one does. */
function IdeaItemNote({ code, player }: { code: string; player?: MatchupHero }) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const { model } = useMatchupsData()
  const item = model.items.get(code)!
  const roles = localizedHeroOptions(HERO_ROLES, locale)
  if (player) {
    const guard = guards(item, !!player.magic)
    const enough = (player.seats ?? 0) >= ENOUGH_SEATS
    if (!guard && !enough) return null
    return (
      <span className="wiki-matchups-idea-note">
        <span>
          {guard && <GuardMark />}
          {enough ? `${player.builds?.[code] ?? 0}%` : text("Bảo hộ", "Protection")}
        </span>
      </span>
    )
  }
  return (
    <span className="wiki-matchups-idea-note">
      {guards(item) && (
        <span>
          <GuardMark />
          {text("Bảo hộ", "Protection")}
        </span>
      )}
      {rolesOf(item).map(([role]) => {
        const option = roles.find((entry) => entry.value === role)!
        return (
          <span key={role}>
            <HeroGlyph name={option.glyph} />
            <span className="sr-only">{option.label}</span>
          </span>
        )
      })}
    </span>
  )
}

/** One thing the hero does and the items that answer it. */
function Idea({ idea, player, peek }: { idea: ItemIdea; player?: MatchupHero; peek: Peek }) {
  const text = useWikiText()
  const id = useId()
  const { itemName } = useMatchupsData()
  const words = IDEA_WORDS[idea.kind]
  return (
    <section className="wiki-matchups-idea" aria-labelledby={id}>
      <h4 id={id}>
        {text(...words.answer)}
        <small>{withAbilities(text(...(idea.steals ? STEALS_WORDS : words.does)), idea.abilities, text)}</small>
      </h4>
      <ul>
        {idea.items.map((code) => (
          <li key={code}>
            <button type="button" {...peek(itemPiece(code))}>
              <MatchupItem code={code} />
              <b>{itemName(code)}</b>
              <IdeaItemNote code={code} player={player} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** What the order of the suggestions rests on, once the reader has said whom they play. */
function usePlayerNote(hero: MatchupHero, player: MatchupHero | undefined, found: boolean) {
  const text = useWikiText()
  const { model, heroName } = useMatchupsData()
  if (!player) return undefined
  const [name, against] = [heroName(player.code), heroName(hero.code)]
  const seats = player.seats ?? 0
  if (!found)
    return text(
      `Chưa thấy ${name} lên món nào khắc được ${against}.`,
      `${name} builds nothing that counters ${against} yet.`,
    )
  if (seats >= ENOUGH_SEATS)
    return text(
      `Phần trăm ${name} lên món đó, ${seats} ván ở giải.`,
      `How often ${name} builds it, ${seats} tournament games.`,
    )
  const day = patchDayLabel(model.counted.proBuilds, "UTC")
  return text(
    `${name} ít ra ở giải, nên xếp theo Đề cử Pro trong game ngày ${day}.`,
    `${name} is rare at tournaments, so the order follows the game's Pro builds of ${day}.`,
  )
}

/** Whom the reader plays: the suggestions then keep to what that hero really builds. */
function PlayerChoice({ player }: { player?: MatchupHero }) {
  const text = useWikiText()
  const { set } = useMatchupChoices()
  const { heroOf, heroName } = useMatchupsData()
  const label = text("Chọn tướng bạn chơi", "Pick the hero you play")
  return (
    <div className="wiki-matchups-player">
      <HeroQuickSwitch
        currentHeroId={player && heroOf(player.code)?.id}
        onHero={(code) => set({ me: code })}
        label={label}
        shape={{ title: label }}
        trigger={
          <button type="button" aria-label={player ? `${heroName(player.code)}. ${label}` : undefined}>
            {player ? (
              <>
                <MatchupFace code={player.code} />
                <b>{heroName(player.code)}</b>
              </>
            ) : (
              <b>{text("Bạn chơi", "You play")}</b>
            )}
            <WikiIcon name="chevron" size={16} />
          </button>
        }
      />
      {player && (
        <button
          type="button"
          onClick={() => set({ me: null })}
          aria-label={text("Bỏ tướng bạn chơi", "Clear your hero")}
        >
          <WikiIcon name="close" size={16} />
        </button>
      )}
    </div>
  )
}

/** Items against a hero: those tournaments count, then what its kit suggests, for anyone or for one hero to play. */
export function ItemAnswers({ hero, peek }: { hero: MatchupHero; peek: Peek }): ReactNode {
  const text = useWikiText()
  const { model } = useMatchupsData()
  const { params } = useMatchupChoices()
  const chosen = params.get("me")
  // Nobody meets the hero they play.
  const player = chosen && chosen !== hero.code ? model.heroes.get(chosen) : undefined
  const ideas = itemIdeas(model, hero, player)
  const note = usePlayerNote(hero, player, ideas.length > 0)
  const counted = !!hero.counted?.length
  return (
    <>
      {counted && <CountedItems hero={hero} peek={peek} />}
      <div className="wiki-matchups-ideas-head" data-after={counted || undefined}>
        <h3>{counted ? text("Gợi ý thêm", "More ideas") : text("Gợi ý", "Ideas")}</h3>
        <PlayerChoice player={player} />
      </div>
      {ideas.map((idea) => (
        <Idea key={idea.kind} idea={idea} player={player} peek={peek} />
      ))}
      {note && <p className="wiki-matchups-none">{note}</p>}
    </>
  )
}
