import { useMemo, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import type { HeroFace } from "../../components/official-videos/use-hero-faces"
import { SkinTierLabel } from "../../components/skin-preview"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { passDays, passMonth, type BattlePass } from "../../lib/battle-pass"
import { heroCatalogQuery, heroPricesQuery, type HeroListItem } from "../../lib/hero-api"
import type { HeroPrice } from "../../lib/hero-order"
import type { SkinEntry } from "../../lib/skin-api"
import { HeroPreview } from "../../components/hero-preview"
import "./prize-peek.css"

/** A hero a pass gives, with what the hero library's preview shows of it. */
export interface PeekHero {
  hero: HeroListItem
  price?: HeroPrice
}

const OPEN_DELAY = 350
const CLOSE_DELAY = 80

/** The Wiki's heroes by code, with today's price in the market being read; empty while they load. */
export function usePeekHeroes() {
  const scope = useWikiContext()
  const heroes = useQuery(heroCatalogQuery(scope))
  const shop = useQuery(heroPricesQuery(scope.region))
  return useMemo(() => {
    const prices = new Map<string, HeroPrice>((shop.data?.prices ?? []).map((entry) => [entry.heroId, entry]))
    const peeks = new Map<string, PeekHero>()
    for (const hero of heroes.data?.items ?? []) {
      // A hero that holds forms is sold as one: its default form's price stands for it.
      const form = (hero.forms ?? []).find((candidate) => prices.has(candidate.id))
      peeks.set(hero.code, { hero, price: prices.get(hero.id) ?? (form && prices.get(form.id)) })
    }
    return peeks
  }, [heroes.data, shop.data])
}

/** A hero prize: the hero library's preview on hover; the prize itself stays the link to the hero's page. */
export function HeroPeek({ peek, children }: { peek?: PeekHero; children: ReactNode }) {
  if (!peek) return children
  return (
    <HeroPreview hero={peek.hero} price={peek.price}>
      {children}
    </HeroPreview>
  )
}

/** The way to a skin on its hero's page, which opens with the skin chosen in its skins section. */
function HeroPageLink({ heroCode, skinKey }: { heroCode: string; skinKey?: string }) {
  const { href } = useWikiContext()
  const text = useWikiText()
  return (
    <Link className="wiki-pass-peek-go" to={href(`/hero/${heroCode}`)} state={skinKey ? { skin: skinKey } : undefined}>
      {text("Đến trang tướng", "Go to hero")}
      <WikiIcon name="arrow" size={14} />
    </Link>
  )
}

/**
 * A skin prize on hover: its wide artwork, name, hero and tier label, a button that opens it large in the viewer (as a
 * press on the prize does) and the way to its hero's page.
 */
export function SkinPeek({ skin, onOpen, children }: { skin: SkinEntry; onOpen: () => void; children: ReactNode }) {
  const text = useWikiText()
  const art = skin.art?.currentVersion?.url ?? skin.portrait?.currentVersion?.url
  const face = skin.heroHead?.currentVersion?.url
  return (
    <HoverCard openDelay={OPEN_DELAY} closeDelay={CLOSE_DELAY}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent side="top" sideOffset={8} className="wiki-pass-peek">
        <span className="wiki-pass-peek-art">
          {art && <WikiImage frameWidth={320} src={art} alt="" loading="lazy" decoding="async" />}
        </span>
        <div className="wiki-pass-peek-body">
          <p className="wiki-pass-peek-name">{skin.name}</p>
          <p className="wiki-pass-peek-hero">
            {face && (
              <WikiImage className="wiki-pass-peek-face" frameWidth={24} src={face} alt="" placeholder={false} />
            )}
            {skin.heroName}
          </p>
          {skin.badge && <SkinTierLabel className="wiki-pass-peek-tier" badge={skin.badge} />}
          <div className="wiki-pass-peek-actions">
            <button type="button" className="wiki-pass-peek-view" onClick={onOpen}>
              <WikiIcon name="expand" size={14} />
              {text("Xem lớn", "View large")}
            </button>
            <HeroPageLink heroCode={skin.heroCode} skinKey={skin.skinKey} />
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}

/** A skin the Wiki lacks, on hover: its name, its hero, a word that it is not here yet, and the way to the hero. */
export function MissingPeek({
  name,
  heroCode,
  hero,
  children,
}: {
  name: string
  heroCode: string
  hero?: HeroFace
  children: ReactNode
}) {
  const text = useWikiText()
  return (
    <HoverCard openDelay={OPEN_DELAY} closeDelay={CLOSE_DELAY}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent side="top" sideOffset={8} className="wiki-pass-peek" data-kind="missing">
        <div className="wiki-pass-peek-body">
          <p className="wiki-pass-peek-name">{name}</p>
          <p className="wiki-pass-peek-hero">
            {hero?.head && <img className="wiki-pass-peek-face" src={hero.head} alt="" />}
            {hero?.name ?? heroCode}
          </p>
          <p className="wiki-pass-peek-gap">
            {text("Trang phục này chưa có trên Wiki.", "This skin is not on the Wiki yet.")}
          </p>
          <div className="wiki-pass-peek-actions">
            <HeroPageLink heroCode={heroCode} />
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}

/** How many reward pictures a pass shows on hover. */
const PASS_PEEK_PICTURES = 4

/**
 * The pass before or after, on hover over the step to it: its number and name, its days, and its rewards side by
 * side, so the reader knows where the step goes.
 */
export function PassPeek({
  pass,
  title,
  children,
}: {
  pass: BattlePass<SkinEntry>
  title: string
  children: ReactNode
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const rewards = (pass.season?.rewards ?? []).flatMap(({ prize }) => (prize.kind === "skin" ? [prize.skin] : []))
  const pictures = (rewards.length ? rewards : pass.skins)
    .flatMap((skin) => {
      const url = skin.portrait?.currentVersion?.url ?? skin.head?.currentVersion?.url
      return url ? [{ key: skin.skinKey, url }] : []
    })
    .slice(0, PASS_PEEK_PICTURES)
  const when = pass.season
    ? passDays(pass.season.from, pass.season.to, locale)
    : pass.firstAt
      ? passMonth(pass.firstAt, locale)
      : null
  return (
    <HoverCard openDelay={OPEN_DELAY} closeDelay={CLOSE_DELAY}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent side="bottom" align="end" sideOffset={8} className="wiki-pass-peek" data-kind="pass">
        {pictures.length > 0 && (
          <span className="wiki-pass-peek-strip">
            {pictures.map((picture) => (
              <WikiImage key={picture.key} frameWidth={80} src={picture.url} alt="" loading="lazy" decoding="async" />
            ))}
          </span>
        )}
        <div className="wiki-pass-peek-body">
          <p className="wiki-pass-peek-kicker">{text(`Sổ sứ mệnh ${pass.number}`, `Battle Pass ${pass.number}`)}</p>
          <p className="wiki-pass-peek-name">{title}</p>
          {when && <p className="wiki-pass-peek-hero">{when}</p>}
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}
