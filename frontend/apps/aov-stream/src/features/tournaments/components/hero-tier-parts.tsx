import type { ReactNode } from "react"
import { Link } from "react-router"
import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { DRAFT_TIER_WORDS, type HeroTier } from "@aov/ui/lib/hero-tier"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { gamesText } from "../../../lib/feed-words"
import { tierReason, tierRule, type TieredHero, type TierRow } from "../../../lib/hero-tiers"
import { wonShare } from "../../../lib/heroes-view"
import { shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { wonTone } from "./figure-table"
import { HeroGlanced } from "./hero-glances"
import { HeroPortrait } from "./hero-portrait"
import type { StatsData } from "./stats-data"
import "./hero-tier-parts.css"

/** What the faces need to know: the games they count, and the names of the two parts a change of tier lies between. */
export type TierBoard = { data: StatsData; before?: string; now?: string }

/** A triangle in a round plate: up on solid ink, down on a quiet one. */
function MoveMark({ up = false }: { up?: boolean }) {
  return (
    <span className="tn-tier-move" data-up={up || undefined} aria-hidden="true">
      <svg viewBox="0 0 10 10" width={10} height={10}>
        <path d={up ? "M5 1.5 9 8H1z" : "M5 8.5 1 2h8z"} fill="currentColor" />
      </svg>
    </span>
  )
}

/** The sign of a hero whose tier changed since the part before: up or down, the two tiers said when pointed at. */
function MoveSign({ board, hero }: { board: TierBoard; hero: TieredHero }) {
  const { move, line } = hero
  if (!move) return null
  return (
    <Tip label={line.hero.name} line={`${board.before}: T${move.from}, ${board.now}: T${move.to}`}>
      <span
        className="tn-tier-moved"
        role="img"
        tabIndex={0}
        aria-label={`${board.before}: T${move.from}, ${board.now}: T${move.to}`}
      >
        <MoveMark up={move.to < move.from} />
      </span>
    </Tip>
  )
}

/** A hero's face and name, leading to its page. */
function TierFace({ board, hero }: { board: TierBoard; hero: TieredHero }) {
  const { hero: who } = hero.line
  return (
    <HeroGlanced hero={who}>
      <Link className="tn-tier-face" to={statsHref(board.data.view.id, { hero: who, scope: board.data.period?.key })}>
        <HeroPortrait hero={who} />
        <span>{who.name}</span>
      </Link>
    </HeroGlanced>
  )
}

/** The two numbers a tier is made of, in words: the share of games the hero was seen in and the share it won. */
function TierFigures({ board, hero }: { board: TierBoard; hero: TieredHero }) {
  const { text, languageTag } = useStreamLocale()
  const { line, reading } = hero
  const { shown } = board.data.counted
  const presence = shareText(line.seen, shown)
  const share = wonShare(line)
  // Too few games for a share are told as they are.
  const won = share ?? (line.picks ? `${line.wins}/${line.wins + line.losses}` : "–")
  const said = [
    text(
      `Có mặt ${line.seen} trong ${gamesText(shown, text, languageTag)}`,
      `Seen in ${line.seen} of ${gamesText(shown, text, languageTag)}`,
    ),
    line.picks ? text(`thắng ${line.wins}, thua ${line.losses}`, `won ${line.wins}, lost ${line.losses}`) : null,
  ]
  const reason = tierReason(reading, text)
  return (
    <Tip label={reason ?? line.hero.name} line={said.filter(Boolean).join(", ")}>
      <span className="tn-tier-figures" tabIndex={0}>
        <span>{text(`Có mặt ${presence}`, `Seen ${presence}`)}</span>
        <span data-tone={share ? wonTone(line.wins, line.losses) : undefined}>
          {text(`Thắng ${won}`, `Won ${won}`)}
        </span>
      </span>
    </Tip>
  )
}

/** The head of a tier: its plate, what it says of its heroes and how many they are. */
function TierHead({ tier, count }: { tier: HeroTier; count: number }) {
  const { text } = useStreamLocale()
  const heroes = text(`${count} tướng`, `${count} ${count === 1 ? "hero" : "heroes"}`)
  return (
    <div className="tn-tier-head">
      <Tip label={text(...DRAFT_TIER_WORDS[tier])} line={tierRule(tier, text)}>
        <HeroTierMark tier={tier} size={tier < 2 ? 34 : 26} tabIndex={0} />
      </Tip>
      <span>
        <b>{text(...DRAFT_TIER_WORDS[tier])}</b>
        <small>{heroes}</small>
      </span>
    </div>
  )
}

/** What the signs of the heroes that moved compare with. */
export function MoveKey({ before }: { before: string }) {
  const { text } = useStreamLocale()
  return (
    <span className="tn-tier-key">
      <MoveMark up />
      <MoveMark />
      {text(`so với ${before}`, `since ${before}`)}
    </span>
  )
}

/**
 * The heroes in tiers, a row a tier: its head, then its faces, larger and saying more the higher the tier. `rest` is
 * what stands after the faces of a tier not shown whole. In a `slide` each row keeps to one line on a phone and slides
 * sideways.
 */
export function TierRows({
  board,
  rows,
  slide,
  rest,
}: {
  board: TierBoard
  rows: { row: TierRow; count: number }[]
  slide?: boolean
  rest?: (row: TierRow, count: number) => ReactNode
}) {
  return (
    <ol className="tn-tiers" data-slide={slide || undefined}>
      {rows.map(({ row, count }) => (
        <li key={row.tier} className="tn-tier" data-tier={row.tier}>
          <TierHead tier={row.tier} count={count} />
          <ol>
            {row.heroes.map((hero) => (
              <li key={hero.line.hero.key}>
                <TierFace board={board} hero={hero} />
                <MoveSign board={board} hero={hero} />
                {row.tier < 3 && <TierFigures board={board} hero={hero} />}
              </li>
            ))}
            {rest && count > row.heroes.length && <li>{rest(row, count)}</li>}
          </ol>
        </li>
      ))}
    </ol>
  )
}
