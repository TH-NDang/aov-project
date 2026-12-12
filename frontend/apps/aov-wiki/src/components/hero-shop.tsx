import { useQuery } from "@tanstack/react-query"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { heroShopQuery } from "../lib/hero-api"
import { WikiTip } from "./wiki-tip"

/**
 * What the hero costs in the market being read, next to its roles. It stays out of the way when nothing is known.
 * A form sold on its own has its own price; otherwise it shows the price of the hero that holds it (ADR-024).
 */
export function HeroPriceTag({ heroId, fallbackHeroId }: { heroId: string; fallbackHeroId?: string }) {
  const { region } = useWikiContext()
  const text = useWikiText()
  const { data } = useQuery(heroShopQuery(heroId, region))
  const fallback = useQuery({
    ...heroShopQuery(fallbackHeroId ?? heroId, region),
    enabled: !!fallbackHeroId && !!data && !data.price,
  })
  const price = data?.price ?? (fallbackHeroId ? fallback.data?.price : undefined)
  if (!price) return null
  if (price.availability === "NOT_OPEN" || price.availability === "COMING_SOON") {
    return (
      <span>
        <GameCurrencyIcon currency="gold" size={17} />
        {price.availability === "NOT_OPEN" ? text("Chưa mở bán", "Not on sale") : text("Sắp ra mắt", "Coming soon")}
      </span>
    )
  }
  // Each currency is its picture from the game and the amount, as the game's shop writes a price.
  const amounts = [
    price.goldPrice != null && { currency: "gold" as const, amount: price.goldPrice, word: text("vàng", "gold") },
    price.voucherPrice != null && {
      currency: "voucher" as const,
      amount: price.voucherPrice,
      word: text("quân huy", "vouchers"),
    },
  ].filter((entry) => !!entry)
  if (!amounts.length) return null
  return (
    <WikiTip
      title={text("Giá", "Price")}
      line={amounts.map((entry) => `${formatGameNumber(entry.amount)} ${entry.word}`).join(", ")}
    >
      <span className="wiki-hero-price">
        {amounts.map((entry) => (
          <span key={entry.currency} className="wiki-hero-price-amount">
            <GameCurrencyIcon currency={entry.currency} size={17} />
            {formatGameNumber(entry.amount)}
            <span className="sr-only"> {entry.word}</span>
          </span>
        ))}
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

/** A recorded way to get a skin in the words a player would use; null when it was never recorded. */
function acquisitionOf(row: SkinAcquisitionRow | null | undefined, text: ReturnType<typeof useWikiText>) {
  if (!row || row.method === "UNKNOWN") return null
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
