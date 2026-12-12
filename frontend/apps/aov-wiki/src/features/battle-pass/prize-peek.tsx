import { useMemo, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import type { HeroFace } from "../../components/official-videos/use-hero-faces"
import { SkinAcquisitionLabel, useSkinAcquisition } from "../../components/hero-shop"
import { SkinTierLabel } from "../../components/skin-preview"
import { SkinPassReward, useSkinPassReward } from "../../components/skin-pass-level"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { passDays, passMonth, type BattlePass } from "../../lib/battle-pass"
import type { RetiredPassSkin } from "../../lib/battle-pass-seasons"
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

/**
 * The way on from a look: to a hero's page, or to a skin there, which the page opens with the skin chosen in its skins
 * section (a skin has no page of its own on the Wiki).
 */
function PeekLink({ heroCode, skinKey, children }: { heroCode: string; skinKey?: string; children: ReactNode }) {
  const { href } = useWikiContext()
  return (
    <Link className="wiki-pass-peek-go" to={href(`/hero/${heroCode}`)} state={skinKey ? { skin: skinKey } : undefined}>
      {children}
      <WikiIcon name="arrow" size={14} />
    </Link>
  )
}

/** A hero prize: the hero library's preview on hover, with the way to the hero's page at its foot. */
export function HeroPeek({ peek, children }: { peek?: PeekHero; children: ReactNode }) {
  const text = useWikiText()
  if (!peek) return children
  return (
    <HeroPreview
      hero={peek.hero}
      price={peek.price}
      action={<PeekLink heroCode={peek.hero.code}>{text("Đến trang tướng", "Go to hero")}</PeekLink>}
    >
      {children}
    </HeroPreview>
  )
}

/**
 * A skin's tier, the battle pass level that gave it, and how to get it today: its price in vouchers, its event, or
 * that it is not available now. Rows the Wiki has no answer for stay out.
 */
function SkinFacts({ skin }: { skin: SkinEntry }) {
  const text = useWikiText()
  const acquisition = useSkinAcquisition(skin.heroId, skin.skinKey, skin.acquisition)
  const reward = useSkinPassReward(skin)
  if (!skin.badge && !reward && !acquisition) return null
  return (
    <dl className="wiki-pass-peek-facts">
      {skin.badge && (
        <div>
          <dt>{text("Bậc", "Tier")}</dt>
          <dd>
            <SkinTierLabel className="wiki-pass-peek-tier" badge={skin.badge} inline />
          </dd>
        </div>
      )}
      {reward && (
        <div>
          <dt>{text("Phần thưởng", "Reward")}</dt>
          <dd>
            <SkinPassReward reward={reward} />
          </dd>
        </div>
      )}
      {acquisition && (
        <div>
          <dt>{text("Cách nhận", "How to get")}</dt>
          <dd className="wiki-pass-peek-obtain" data-voucher={acquisition.voucher || undefined}>
            <SkinAcquisitionLabel acquisition={acquisition} size={16} />
          </dd>
        </div>
      )}
    </dl>
  )
}

/**
 * A skin prize on hover: its wide artwork, name, hero, tier label and how to get it today, a button that opens it large
 * in the viewer (as a press on the prize does) and the way to the skin on its hero's page.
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
          <SkinFacts skin={skin} />
          <div className="wiki-pass-peek-actions">
            <button type="button" className="wiki-pass-peek-view" onClick={onOpen}>
              <WikiIcon name="expand" size={14} />
              {text("Xem lớn", "View large")}
            </button>
            <PeekLink heroCode={skin.heroCode} skinKey={skin.skinKey}>
              {text("Đến trang phục", "Go to skin")}
            </PeekLink>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}

/**
 * A skin the Wiki lacks, on hover: its name, its hero, a word that it is not here yet, and the way to the hero. A skin
 * of a hero that left the game shows its artwork with where it was found, names the hero that took its place, and
 * leads to that hero instead.
 */
export function MissingPeek({
  name,
  heroCode,
  hero,
  retired,
  successor,
  children,
}: {
  name: string
  heroCode: string
  hero?: HeroFace
  retired?: RetiredPassSkin
  /** The hero that replaced a retired skin's hero. */
  successor?: HeroFace
  children: ReactNode
}) {
  const text = useWikiText()
  if (retired) {
    const heir = successor?.name ?? retired.successor
    return (
      <HoverCard openDelay={OPEN_DELAY} closeDelay={CLOSE_DELAY}>
        <HoverCardTrigger asChild>{children}</HoverCardTrigger>
        <HoverCardContent side="top" sideOffset={8} className="wiki-pass-peek" data-kind="retired">
          <span className="wiki-pass-peek-art">
            <WikiImage frameWidth={320} src={retired.art} alt="" loading="lazy" decoding="async" />
          </span>
          <div className="wiki-pass-peek-body">
            <p className="wiki-pass-peek-name">{name}</p>
            <p className="wiki-pass-peek-hero">
              <WikiImage
                className="wiki-pass-peek-face"
                frameWidth={24}
                src={retired.head}
                alt=""
                placeholder={false}
              />
              {retired.heroName}
            </p>
            <p className="wiki-pass-peek-gap">
              {text(`${retired.heroName} đã được thay bằng ${heir}.`, `${heir} replaced ${retired.heroName}.`)}
            </p>
            <p className="wiki-pass-peek-credit">
              {text("Ảnh:", "Picture:")}{" "}
              <a href={retired.source.url} target="_blank" rel="noreferrer">
                {retired.source.label}
              </a>
            </p>
            <div className="wiki-pass-peek-actions">
              <PeekLink heroCode={retired.successor}>{text(`Đến trang ${heir}`, `Go to ${heir}`)}</PeekLink>
            </div>
          </div>
        </HoverCardContent>
      </HoverCard>
    )
  }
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
            <PeekLink heroCode={heroCode}>{text("Đến trang tướng", "Go to hero")}</PeekLink>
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
