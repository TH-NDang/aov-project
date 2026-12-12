import { memo, useState, type MouseEvent } from "react"
import { Link } from "react-router"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { ArtStates, useArtStates } from "../../../components/art-states"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import { WikiImageCredit } from "../../../components/wiki-image-credit"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import type { HeroListItem } from "../../../lib/hero-api"
import { HERO_POSITIONS, HERO_ROLES, localizedHeroOptions } from "../../../lib/hero-classifications"
import { HeroGlyph } from "../../../components/hero-glyph"
import { heroPriceIn, type HeroPrice, type HeroPriceCurrency } from "../../../lib/hero-order"
import type { Release } from "../../../lib/skin-release"
import { releaseFigure } from "../../../components/release-names"
import "./hero-card.css"

/**
 * A hero as a card: the portrait, the name, the roles and the lanes. Roles are written out where the card has room and
 * drawn as marks where it does not; lanes are always marks, named by the filters above the list. While the library is
 * ordered by a price, the price takes the roles' line, that currency first, so a phone reads it without a preview; while
 * it is ordered by release, the date takes that line the same way.
 * A hero whose look goes through states, such as a male and a female body, shows them in turn (ADR-056).
 * A card draws again only when what it shows changes.
 */
export const HeroCard = memo(function HeroCard({
  hero,
  from,
  current = false,
  credit = false,
  price,
  priceFirst,
  release,
  releaseFirst = false,
  onPick,
}: {
  hero: HeroListItem
  /** The list the reader comes from, so the hero's page can lead back to it with its filters. */
  from: string
  /** Marks the hero whose page is open; picking it again only closes the list. */
  current?: boolean
  /** Offers the source of the picture beside the card. */
  credit?: boolean
  /** What the hero costs today; shown only with `priceFirst`. */
  price?: HeroPrice
  /** The currency the library is ordered by: the card shows the price in place of the roles, this currency first. */
  priceFirst?: HeroPriceCurrency
  /** When the hero came out in the market being read; shown only with `releaseFirst`. */
  release?: Release
  /** Whether the library is ordered by release: the card shows the date in place of the roles. */
  releaseFirst?: boolean
  onPick?: () => void
}) {
  const { href, locale } = useWikiContext()
  const [failedUrls, setFailedUrls] = useState<string[]>([])
  const [statesFailed, setStatesFailed] = useState(false)
  const states = useArtStates(hero.id)
  const look = statesFailed ? undefined : states
  const portraitUrl = hero.portrait?.currentVersion?.url
  const imageUrl = [portraitUrl, hero.head?.currentVersion?.url].find((url) => url && !failedUrls.includes(url))
  const media = look ? look.look.states[0].image : imageUrl === portraitUrl ? hero.portrait : hero.head
  const positions = localizedHeroOptions(HERO_POSITIONS, locale).filter((option) =>
    hero.positions?.includes(option.value),
  )
  const roles = localizedHeroOptions(HERO_ROLES, locale).filter((option) => hero.roles.includes(option.value))
  const positionWord = wikiText(locale, "Vị trí", "Lane")
  const positionNames = positions.map((option) => option.label).join(", ")
  const roleWord = wikiText(locale, "Vai trò", "Role")
  const roleNames = roles.map((option) => option.label).join(", ")
  const positionLabel = `${positionWord}: ${positionNames}`
  const roleLabel = `${roleWord}: ${roleNames}`
  const undated = hero.unscopedBaseline ? wikiText(locale, "Chưa rõ mốc", "Undated baseline") : ""
  const amounts =
    priceFirst && heroPriceIn(price, priceFirst) !== null
      ? ([priceFirst, priceFirst === "gold" ? "voucher" : "gold"] as const)
          .map((currency) => ({ currency, amount: heroPriceIn(price, currency) }))
          .filter((entry): entry is { currency: HeroPriceCurrency; amount: number } => entry.amount !== null)
      : []
  const priceWord = wikiText(locale, "Giá", "Price")
  const priceNames = amounts
    .map(
      ({ currency, amount }) =>
        `${formatGameNumber(amount)} ${currency === "gold" ? wikiText(locale, "vàng", "gold") : wikiText(locale, "quân huy", "vouchers")}`,
    )
    .join(", ")
  const priceLabel = amounts.length ? `${priceWord}: ${priceNames}` : ""
  const dated = releaseFirst && release ? releaseFigure(release, locale) : ""
  const releaseWord = wikiText(locale, "Ra mắt", "Released")
  const releaseLabel = dated ? `${releaseWord}: ${dated}` : ""
  const label = [
    current ? wikiText(locale, `Đang xem: ${hero.name}`, `Currently viewing: ${hero.name}`) : hero.name,
    roles.length ? roleLabel : "",
    positions.length ? positionLabel : "",
    priceLabel,
    releaseLabel,
    undated,
  ]
    .filter(Boolean)
    .join(". ")

  function pick(event: MouseEvent<HTMLAnchorElement>) {
    if (!onPick || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

    if (current) event.preventDefault()
    onPick()
  }

  return (
    <div className="wiki-hero-card-cell">
      <Link
        className="wiki-hero-card"
        to={href(hero.path ?? `/hero/${hero.code}`)}
        state={{ from }}
        aria-label={label}
        aria-current={current ? "page" : undefined}
        onClick={pick}
      >
        <span
          className="wiki-hero-card-portrait"
          data-image-kind={look || imageUrl === portraitUrl ? "portrait" : "head"}
        >
          {look ? (
            <ArtStates
              look={look.look}
              offset={look.offset}
              frameWidth={192}
              width="140"
              height="175"
              onFail={() => setStatesFailed(true)}
            />
          ) : imageUrl ? (
            <WikiImage
              frameWidth={192}
              src={imageUrl}
              focus={media?.currentVersion?.focalPoint}
              alt=""
              width="140"
              height="175"
              loading="lazy"
              decoding="async"
              onError={() => setFailedUrls((failed) => [...failed, imageUrl])}
            />
          ) : (
            <span className="wiki-hero-card-placeholder">{hero.name.charAt(0)}</span>
          )}
          {current && (
            <span className="wiki-hero-card-current">
              <WikiIcon name="check" size={14} />
            </span>
          )}
        </span>
        <span className="wiki-hero-card-body" aria-hidden="true">
          <span className="wiki-hero-card-name">{hero.name}</span>
          {amounts.length ? (
            <WikiTip title={priceWord} line={priceNames}>
              <span className="wiki-hero-card-price">
                {amounts.map(({ currency, amount }) => (
                  <span key={currency} data-currency={currency}>
                    <GameCurrencyIcon currency={currency} size="1.15em" />
                    {formatGameNumber(amount)}
                  </span>
                ))}
              </span>
            </WikiTip>
          ) : null}
          {dated && (
            <WikiTip title={releaseWord} line={dated}>
              <span className="wiki-hero-card-price" data-release>
                <span>
                  <WikiIcon name="season" size={13} />
                  <time dateTime={release!.releasedOn}>{dated}</time>
                </span>
              </span>
            </WikiTip>
          )}
          {!amounts.length && !dated && !!roles.length && (
            <WikiTip title={roleWord} line={roleNames}>
              <span className="wiki-hero-card-roles">
                {roles.map((role) => (
                  <span key={role.value}>
                    <HeroGlyph name={role.glyph} />
                    <span className="wiki-hero-card-role-name">{role.label}</span>
                  </span>
                ))}
              </span>
            </WikiTip>
          )}
          {!!positions.length && (
            <WikiTip title={positionWord} line={positionNames}>
              <span className="wiki-hero-card-lanes">
                {positions.map((position) => (
                  <HeroGlyph key={position.value} name={position.glyph} />
                ))}
              </span>
            </WikiTip>
          )}
          {undated && <span className="wiki-hero-card-note">{undated}</span>}
        </span>
      </Link>
      {/* The list leaves the head's credits to the hero's page when a portrait carries them (spec 03, section 4). */}
      {credit && (look || imageUrl) && media?.currentVersion && (look || media === hero.portrait || !hero.portrait) && (
        <WikiImageCredit
          className="wiki-hero-card-credit"
          sources={media.currentVersion.sources}
          contactHref={`/contact?assetId=${media.assetId}&versionId=${media.currentVersion.versionId}`}
        />
      )}
    </div>
  )
})
