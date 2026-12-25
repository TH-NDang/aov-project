import { useQuery } from "@tanstack/react-query"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { MarketFlag } from "../context/wiki-preferences"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { marketName, type LocaleText } from "@aov/ui/lib/locale-text"
import { heroShopQuery, type HeroShop } from "../lib/hero-api"
import { heroPriceIn, unsoldState, type HeroPrice } from "../lib/hero-order"
import { marketsFrom } from "../lib/market-order"
import { unsoldWords } from "./price-words"
import { WikiIcon } from "./wiki-icon"
import { WikiTip } from "./wiki-tip"
import "./hero-shop.css"

/** The currencies a hero is bought with, each with its amount and its word for a screen reader. */
function priceAmounts(price: HeroPrice | null | undefined, text: LocaleText) {
  return [
    { currency: "gold" as const, word: text("vàng", "gold") },
    { currency: "voucher" as const, word: text("quân huy", "vouchers") },
  ].flatMap((entry) => {
    const amount = heroPriceIn(price, entry.currency)
    return amount === null ? [] : [{ ...entry, amount }]
  })
}

/**
 * A price as the game's shop writes it, each currency its picture and the amount; the state of a hero the market does
 * not sell, or that no price is known, in words.
 */
function PriceFigures({ price, size }: { price: HeroPrice | null | undefined; size: number }) {
  const text = useWikiText()
  const amounts = priceAmounts(price, text)
  const unsold = unsoldState(price)
  if (!amounts.length)
    return (
      <span className="wiki-hero-price-word">
        {unsold ? unsoldWords(text)[unsold] : text("Chưa có giá", "No price yet")}
      </span>
    )
  return amounts.map((entry) => (
    <span key={entry.currency} className="wiki-hero-price-amount">
      <GameCurrencyIcon currency={entry.currency} size={size} />
      {formatGameNumber(entry.amount)}
      <span className="sr-only"> {entry.word}</span>
    </span>
  ))
}

/** Every market's price of the hero, the reader's own first; one nobody has recorded says so. */
function MarketPrices({ own, others }: { own: HeroPrice | null; others: NonNullable<HeroShop["otherMarkets"]> }) {
  const { region, locale } = useWikiContext()
  return (
    <span className="wiki-market-prices">
      {marketsFrom(region).map((code) => (
        <span key={code} className="wiki-market-price" data-own={code === region || undefined}>
          <span className="wiki-market-price-name">
            <MarketFlag code={code} />
            {marketName(code, locale)}
          </span>
          <PriceFigures
            price={code === region ? own : others.find((entry) => entry.region === code)?.price}
            size={15}
          />
        </span>
      ))}
    </span>
  )
}

/**
 * What the hero costs in the market being read, next to its roles. A form sold on its own has its own price; otherwise
 * it shows the price of the hero that holds it (ADR-024). It stays out of the way when nothing is known. Prices differ
 * from one market to the next (ADR-072): once another market's is recorded, the tag names its market by its flag and
 * opens a card of every market's price, on a press too, so a phone gets it.
 */
export function HeroPriceTag({ heroId, fallbackHeroId }: { heroId: string; fallbackHeroId?: string }) {
  const { region } = useWikiContext()
  const text = useWikiText()
  const { data } = useQuery(heroShopQuery(heroId, region))
  const fallback = useQuery({
    ...heroShopQuery(fallbackHeroId ?? heroId, region),
    enabled: !!fallbackHeroId && !!data && !(data.price && data.otherMarkets?.length),
  })
  const holder = fallbackHeroId ? fallback.data : undefined
  const price = data?.price ?? holder?.price ?? null
  const others = data?.otherMarkets?.length ? data.otherMarkets : (holder?.otherMarkets ?? [])
  const amounts = priceAmounts(price, text)
  const title = text(`Giá ở ${marketName(region, "vi-VN")}`, `Price in ${marketName(region, "en-US")}`)
  if (others.length)
    return (
      <WikiTip
        press
        side="bottom"
        title={text("Giá theo khu vực", "Price by region")}
        line={<MarketPrices own={price} others={others} />}
      >
        <button type="button" className="wiki-hero-price">
          <MarketFlag code={region} />
          <span className="wiki-hero-price-title">{title}</span>
          <PriceFigures price={price} size={17} />
          <WikiIcon name="chevron" size={14} />
        </button>
      </WikiTip>
    )
  if (unsoldState(price))
    return (
      <span>
        <GameCurrencyIcon currency="gold" size={17} />
        <PriceFigures price={price} size={17} />
      </span>
    )
  if (!amounts.length) return null
  return (
    <WikiTip title={title} line={amounts.map((entry) => `${formatGameNumber(entry.amount)} ${entry.word}`).join(", ")}>
      <span className="wiki-hero-price">
        <PriceFigures price={price} size={17} />
      </span>
    </WikiTip>
  )
}

/** A recorded way to get a skin, as the hero's shop or the skin list gives it. */
export interface SkinAcquisitionRow {
  method: string
  voucherPrice?: number | null
  eventName?: string | null
}

/**
 * A recorded way to get a skin in the words a player would use; null when it was never recorded, and for a skin the
 * market never got, which its market mark says instead.
 */
function acquisitionOf(row: SkinAcquisitionRow | null | undefined, text: ReturnType<typeof useWikiText>) {
  if (!row || row.method === "UNKNOWN" || row.method === "NOT_RELEASED") return null
  if (row.method === "VOUCHER")
    return row.voucherPrice == null
      ? { label: text("Mua bằng quân huy", "Bought with vouchers"), voucher: true }
      : {
          label: formatGameNumber(row.voucherPrice),
          spoken: `${formatGameNumber(row.voucherPrice)} ${text("quân huy", "vouchers")}`,
          voucher: true,
        }
  return {
    voucher: false,
    label:
      row.method === "EVENT"
        ? row.eventName
          ? `${text("Sự kiện", "Event")}: ${row.eventName}`
          : text("Nhận từ sự kiện", "From an event")
        : row.method === "NOT_OPEN"
          ? text("Hiện chưa mở", "Not available now")
          : text("Cách nhận khác", "Obtained another way"),
  }
}

/**
 * How a skin is obtained in the market being read, in the words a player would use. Nothing comes back while the
 * answer is loading or when it was never recorded, unless the skin list already gave a way (`listed`), which stands
 * in until the shop answers with its event names. A price in vouchers comes with the number alone, for the voucher
 * picture to stand beside it.
 */
export function useSkinAcquisition(
  heroId: string,
  skinKey: string,
  listed?: SkinAcquisitionRow | null,
): SkinAcquisition | null {
  const { region } = useWikiContext()
  const text = useWikiText()
  const { data } = useQuery(heroShopQuery(heroId, region))
  const row = data?.skins.find((entry) => entry.skinKey === skinKey)
  return acquisitionOf(row ?? listed, text)
}

export type SkinAcquisition = {
  /** What is written. */
  label: string
  /** What a screen reader says instead, when the label is a bare number. */
  spoken?: string
  /** The skin is bought with vouchers, so their picture goes before the label. */
  voucher: boolean
}

/** How a skin is obtained as a short run of text: the voucher picture before a voucher price. */
export function SkinAcquisitionLabel({ acquisition, size = 15 }: { acquisition: SkinAcquisition; size?: number }) {
  return (
    <>
      {acquisition.voucher && <GameCurrencyIcon currency="voucher" size={size} />}
      {acquisition.spoken ? (
        <>
          <span aria-hidden="true">{acquisition.label}</span>
          <span className="sr-only">{acquisition.spoken}</span>
        </>
      ) : (
        acquisition.label
      )}
    </>
  )
}

/** The same answer as a line of its own, for the skin viewer. */
export function SkinAcquisitionText({
  heroId,
  skinKey,
  className,
}: {
  heroId: string
  skinKey: string
  className?: string
}) {
  const acquisition = useSkinAcquisition(heroId, skinKey)
  if (!acquisition) return null
  return (
    <p className={className}>
      <SkinAcquisitionLabel acquisition={acquisition} />
    </p>
  )
}
