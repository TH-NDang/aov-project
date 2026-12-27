import type { ReactNode } from "react"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { HeroGlyph } from "./hero-glyph"
import { useWikiContext, wikiText } from "../context/wiki-context"
import type { HeroListItem } from "../lib/hero-api"
import { HERO_DIFFICULTIES, HERO_POSITIONS, HERO_ROLES, localizedHeroOptions } from "../lib/hero-classifications"
import { DIFFICULTY_WORDS, difficultyBand, difficultyLevel } from "@aov/ui/lib/hero-difficulty"
import { heroPriceIn, unsoldState, type HeroPrice, type HeroStanding } from "../lib/hero-order"
import type { Release } from "../lib/skin-release"
import { unsoldWords } from "./price-words"
import { releaseDateName } from "./release-names"
import "./hero-preview.css"

/** Ratings of the hero profile are on the game's ten-point scale. */
const DIFFICULTY_MAXIMUM = 10

/**
 * A short look at a hero while the pointer rests on its card: roles, lanes, how hard it is, what it costs in gold and
 * vouchers, when it came out and, when a confirmed ranking holds it, its tier and rates. It only helps a mouse, so the
 * library offers it on wide screens alone, and a card stays the way to the hero's page. A page that wants a way on
 * from the look itself passes it as `action`, drawn at its foot.
 */
export function HeroPreview({
  hero,
  standing,
  price,
  release,
  action,
  children,
}: {
  hero: HeroListItem
  standing?: HeroStanding
  /** What the hero costs today in the market being read. */
  price?: HeroPrice
  /** When the hero came out in the market being read. */
  release?: Release
  /** A way on from the look, such as a link to the hero's page. */
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <HoverCard openDelay={350} closeDelay={80}>
      <HoverCardTrigger asChild>
        <div className="wiki-hero-preview-anchor">{children}</div>
      </HoverCardTrigger>
      <HoverCardContent side="right" align="start" sideOffset={10} className="wiki-hero-preview">
        <p className="wiki-hero-preview-name">
          {hero.name}
          {standing && standing.tier !== null && <HeroTierMark tier={standing.tier} />}
        </p>
        <HeroSummary hero={hero} standing={standing} price={price} release={release} />
        {action && <div className="wiki-hero-preview-action">{action}</div>}
      </HoverCardContent>
    </HoverCard>
  )
}

/** What a hero is, costs and does in ranked play today: its facts, then its rates when a confirmed ranking holds it. */
export function HeroSummary({
  hero,
  standing,
  price,
  release,
}: {
  hero: FactsHero
  standing?: HeroStanding
  price?: HeroPrice
  release?: Release
}) {
  const { locale } = useWikiContext()
  const percent = (value: number | null) => (value === null ? "—" : `${value.toLocaleString(locale)}%`)
  const rates = standing && (standing.winRate ?? standing.pickRate ?? standing.banRate) !== null
  return (
    <>
      <HeroFacts hero={hero}>
        <PreviewPrice price={price} locale={locale} />
        {release && (
          <div>
            <dt>{wikiText(locale, "Ra mắt", "Released")}</dt>
            <dd>
              <time dateTime={release.releasedOn}>
                {releaseDateName(release, (vi, en) => wikiText(locale, vi, en), locale)}
              </time>
            </dd>
          </div>
        )}
      </HeroFacts>
      {rates && (
        <dl className="wiki-hero-preview-rates">
          <div>
            <dt>{wikiText(locale, "Thắng", "Win")}</dt>
            <dd>{percent(standing.winRate)}</dd>
          </div>
          <div>
            <dt>{wikiText(locale, "Chọn", "Pick")}</dt>
            <dd>{percent(standing.pickRate)}</dd>
          </div>
          <div>
            <dt>{wikiText(locale, "Cấm", "Ban")}</dt>
            <dd>{percent(standing.banRate)}</dd>
          </div>
        </dl>
      )}
    </>
  )
}

/** What the facts of a hero are read from. */
type FactsHero = Pick<HeroListItem, "roles" | "positions" | "difficulty">

/** What a hero is, a row a fact: roles, lanes and how hard it is, then the rows the caller adds. */
export function HeroFacts({ hero, children }: { hero: FactsHero; children?: ReactNode }) {
  const { locale } = useWikiContext()
  const roles = localizedHeroOptions(HERO_ROLES, locale).filter((option) => hero.roles.includes(option.value))
  const lanes = localizedHeroOptions(HERO_POSITIONS, locale).filter((option) => hero.positions?.includes(option.value))
  const level = typeof hero.difficulty === "number" ? difficultyLevel(hero.difficulty, DIFFICULTY_MAXIMUM) : undefined
  const band = level
    ? HERO_DIFFICULTIES.find((option) => option.value === difficultyBand(level).toUpperCase())
    : undefined
  return (
    <dl className="wiki-hero-preview-facts">
      {!!roles.length && (
        <div>
          <dt>{wikiText(locale, "Vai trò", "Role")}</dt>
          <dd>
            {roles.map((role) => (
              <span key={role.value}>
                <HeroGlyph name={role.glyph} className="wiki-hero-preview-glyph" />
                {role.label}
              </span>
            ))}
          </dd>
        </div>
      )}
      {!!lanes.length && (
        <div>
          <dt>{wikiText(locale, "Vị trí", "Lane")}</dt>
          <dd>
            {lanes.map((lane) => (
              <span key={lane.value}>
                <HeroGlyph name={lane.glyph} className="wiki-hero-preview-glyph" />
                {lane.label}
              </span>
            ))}
          </dd>
        </div>
      )}
      {level && band && (
        <div>
          <dt>{wikiText(locale, "Độ khó", "Difficulty")}</dt>
          <dd>
            <span>
              <HeroGlyph name={band.glyph} className="wiki-hero-preview-glyph" />
              {wikiText(locale, DIFFICULTY_WORDS[level - 1]![0], DIFFICULTY_WORDS[level - 1]![1])}
            </span>
          </dd>
        </div>
      )}
      {children}
    </dl>
  )
}

/** The price row: each currency's picture from the game and its amount, or the shop's state while it does not sell. */
function PreviewPrice({ price, locale }: { price?: HeroPrice; locale: string }) {
  if (!price) return null
  const label = <dt>{wikiText(locale, "Giá", "Price")}</dt>
  const unsold = unsoldState(price)
  if (unsold)
    return (
      <div>
        {label}
        <dd className="wiki-hero-preview-price-state">{unsoldWords((vi, en) => wikiText(locale, vi, en))[unsold]}</dd>
      </div>
    )
  const amounts = (["gold", "voucher"] as const)
    .map((currency) => ({ currency, amount: heroPriceIn(price, currency) }))
    .filter((entry): entry is { currency: "gold" | "voucher"; amount: number } => entry.amount !== null)
  if (!amounts.length) return null
  return (
    <div>
      {label}
      <dd className="wiki-hero-preview-price">
        {amounts.map(({ currency, amount }) => (
          <span key={currency}>
            <GameCurrencyIcon currency={currency} size={16} />
            {formatGameNumber(amount)}
            <span className="sr-only">
              {" "}
              {currency === "gold" ? wikiText(locale, "vàng", "gold") : wikiText(locale, "quân huy", "vouchers")}
            </span>
          </span>
        ))}
      </dd>
    </div>
  )
}
