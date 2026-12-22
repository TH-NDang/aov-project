import { useRef, useState, type ReactNode } from "react"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { capital } from "../../../lib/capital"
import {
  asksAnything,
  conditions,
  namesSide,
  NOTHING_ASKED,
  type ConditionKey,
  type HeroRole,
  type Question,
} from "../../../lib/finder-model"
import { turnedAround } from "../../../lib/found-model"
import type { FeedHero } from "../../../lib/game-feed"
import { conditionWords } from "../../../lib/question-words"
import { FindOverlay } from "./find-overlay"
import { FindPanel, ROLE_NAMES } from "./find-panel"
import type { Finder, Spot } from "./find-question"
import { HeroPortrait } from "./hero-portrait"
import "./find-asked.css"

/** The panel of the hero chip pressed last, and where the focus goes when it closes. */
function useHeroPanel({ ask }: Finder) {
  const [chip, setChip] = useState<{ role: HeroRole; hero: FeedHero } | null>(null)
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLElement | null>(null)
  const back = useRef(true)
  return {
    chip,
    open,
    anchor,
    isOpen: (role: HeroRole, hero: FeedHero) => open && chip?.role === role && chip.hero.key === hero.key,
    show: (at: HTMLElement, role: HeroRole, hero: FeedHero) => {
      const again = open && anchor.current === at
      back.current = true
      anchor.current = at
      if (!again) setChip({ role, hero })
      setOpen(!again)
    },
    /** Asks what was chosen in the panel, which closes it; the question takes the focus where it says. */
    choose: (next: Question, spot: Spot) => {
      back.current = false
      setOpen(false)
      ask(next, spot)
    },
    close: (left: boolean) => {
      back.current = !left
      setOpen(false)
    },
    closed: () => {
      if (back.current) anchor.current?.focus({ preventScroll: true })
      back.current = true
    },
  }
}

/** The conditions that are told in words of their own, after the names. */
const WORDED: Partial<Record<ConditionKey, readonly [string, string]>> = {
  duel: ["Đối đầu", "Duel"],
  lane: ["Đường", "Lane"],
  mvp: ["MVP", "MVP"],
  turn: ["Lượt", "Turn"],
  side: ["Bên", "Side"],
  won: ["Kết quả", "Result"],
  length: ["Độ dài", "Length"],
  days: ["Ngày", "Days"],
}

/** A chip that lets go of what it names. */
function Token({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) {
  return (
    <button type="button" className="tn-find-token" aria-label={label} onClick={onRemove}>
      {children}
      <StreamIcon name="close" size={14} />
    </button>
  )
}

/**
 * What is asked, read as a sentence of chips: side A with its team, player and picks, whom it met, what was banned, then
 * the rest in words. A team, a player or a word lets go of itself; a hero opens what else can be asked of it.
 */
export function FindAsked({ finder }: { finder: Finder }) {
  const { text, languageTag } = useStreamLocale()
  const { data, question, names, ask } = finder
  const panel = useHeroPanel(finder)
  if (!asksAnything(question)) return null
  const { team, opp, player, pick, vs, ban, banA, banB } = question
  const { teams } = data.view.content
  const all = conditions(question)
  const without = (key: ConditionKey) => all.find((item) => item.key === key)?.without ?? question
  const word = (words: string) => <span className="tn-find-word">{words}</span>
  const own = team ? names.team(team) : text("Đội này", "This side")
  const other = opp ? names.team(opp) : text("Đối thủ", "The opponent")
  const club = (id: string, key: "team" | "opp") => (
    <Token
      label={text(`Bỏ ${names.team(id)}`, `Remove ${names.team(id)}`)}
      onRemove={() => ask(without(key), "search")}
    >
      <StreamImage src={teams[id]?.logoUrl} darkSrc={teams[id]?.logoDarkUrl} logo name={names.team(id)} />
      {names.team(id)}
    </Token>
  )
  const heroes = (role: HeroRole, list: FeedHero[]) =>
    list.map((hero) => (
      <button
        key={`${role}:${hero.key}`}
        type="button"
        className="tn-find-token"
        data-hero=""
        aria-haspopup="dialog"
        aria-expanded={panel.isOpen(role, hero)}
        onClick={(event) => panel.show(event.currentTarget, role, hero)}
      >
        <HeroPortrait hero={hero} banned={role !== "pick" && role !== "vs"} />
        {hero.name}
        <StreamIcon name="chevronDown" size={14} />
      </button>
    ))
  const part = (key: string, children: ReactNode) => (
    <span key={key} className="tn-find-part">
      {children}
    </span>
  )
  const worded = all.filter(({ key }) => WORDED[key])
  return (
    <div className="tn-find-asked" role="group" aria-label={text("Đang tìm", "Asked")}>
      {(team || player || pick.length > 0) &&
        part(
          "a",
          <>
            {team && club(team, "team")}
            {player && (
              <>
                {team && word(text("có", "with"))}
                <Token
                  label={text(`Bỏ ${names.player(player)}`, `Remove ${names.player(player)}`)}
                  onRemove={() => ask(without("player"), "search")}
                >
                  {names.player(player)}
                </Token>
              </>
            )}
            {pick.length > 0 && (
              <>
                {word(text("chọn", "picked"))}
                {heroes("pick", pick)}
              </>
            )}
          </>,
        )}
      {(opp || vs.length > 0) &&
        part(
          "b",
          <>
            {word(text("gặp", "against"))}
            {opp && club(opp, "opp")}
            {opp && vs.length > 0 && word(text("chọn", "picking"))}
            {heroes("vs", vs)}
          </>,
        )}
      {ban.length > 0 &&
        part(
          "ban",
          <>
            {word(text("bị cấm", "banned"))}
            {heroes("ban", ban)}
          </>,
        )}
      {banA.length > 0 &&
        part(
          "banA",
          <>
            {word(text(`${own} cấm`, `${own} banned`))}
            {heroes("banA", banA)}
          </>,
        )}
      {banB.length > 0 &&
        part(
          "banB",
          <>
            {word(text(`${other} cấm`, `${other} banned`))}
            {heroes("banB", banB)}
          </>,
        )}
      {worded.map((condition) => {
        const words = capital(conditionWords(condition, question, names, text, languageTag))
        const label = text(...WORDED[condition.key]!)
        return (
          <Token
            key={condition.key}
            label={text(`Bỏ ${label}: ${words}`, `Remove ${label}: ${words}`)}
            onRemove={() => ask(condition.without, "answer")}
          >
            {words}
          </Token>
        )
      })}
      <FindOverlay
        open={panel.open}
        anchor={panel.anchor}
        title={text(...ROLE_NAMES[panel.chip?.role ?? "pick"])}
        label={panel.chip ? `${panel.chip.hero.name}, ${text(...ROLE_NAMES[panel.chip.role])}` : ""}
        className="tn-find-panel"
        onClose={panel.close}
        onClosed={panel.closed}
      >
        {panel.chip && <FindPanel finder={finder} hero={panel.chip.hero} role={panel.chip.role} onAsk={panel.choose} />}
      </FindOverlay>
    </div>
  )
}

/** What can be done with the whole question: seeing it from the other side, and letting go of it. */
export function FindActs({ finder: { question, ask } }: { finder: Finder }) {
  const { text } = useStreamLocale()
  return (
    <span className="tn-find-acts">
      {namesSide(question) && (
        <button type="button" onClick={() => ask(turnedAround(question), "answer")}>
          {text("Đổi hai bên", "Swap sides")}
        </button>
      )}
      <button type="button" onClick={() => ask(NOTHING_ASKED, "search")}>
        {text("Xóa hết", "Clear all")}
      </button>
    </span>
  )
}
