import { marketName, type LocaleText } from "@aov/ui/lib/locale-text"
import { MarketFlag } from "../context/wiki-preferences"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import type { SkinEntry, SkinMarkets } from "../lib/skin-api"
import { marketMark, namedMarkets, type MarketMark } from "../lib/skin-markets"
import "./skin-markets.css"

/** A mark in words: "not in Vietnam", "only in Vietnam". */
export function marketMarkName(mark: MarketMark, region: string, text: LocaleText) {
  return mark === "not-here"
    ? text(`Chưa có ở ${marketName(region, "vi-VN")}`, `Not in ${marketName(region, "en-US")}`)
    : text(`Chỉ có ở ${marketName(region, "vi-VN")}`, `Only in ${marketName(region, "en-US")}`)
}

/**
 * What sets a skin apart by market, after the flags of the markets that have it. Nothing shows for a skin the reader's
 * market has like the others, or one whose markets are not recorded.
 */
export function SkinMarketMark({ skin }: { skin: SkinEntry }) {
  const { region, locale } = useWikiContext()
  const text = useWikiText()
  const mark = marketMark(skin.markets, region)
  if (!mark) return null
  const released = namedMarkets(skin.markets, region)?.released ?? []
  return (
    <span className="wiki-skin-market-mark" data-mark={mark}>
      {!!released.length && (
        <span className="wiki-skin-market-flags">
          {released.map((code) => (
            <MarketFlag key={code} code={code} />
          ))}
        </span>
      )}
      <span>{marketMarkName(mark, region, text)}</span>
      {mark === "not-here" && !!released.length && (
        <span className="sr-only">
          , {text("có ở", "found in")} {released.map((code) => marketName(code, locale)).join(", ")}
        </span>
      )}
    </span>
  )
}

/** The rows of a skin's facts that name the markets it came out in and those that never got it. */
export function SkinMarketFacts({ markets }: { markets?: SkinMarkets | null }) {
  const { region, locale } = useWikiContext()
  const text = useWikiText()
  const named = namedMarkets(markets, region)
  if (!named) return null
  const rows = [
    { key: "released", label: text("Có ở", "Found in"), codes: named.released },
    { key: "not-released", label: text("Chưa có ở", "Not in"), codes: named.notReleased },
  ]
  return rows.map(
    ({ key, label, codes }) =>
      codes.length > 0 && (
        <div key={key}>
          <dt>{label}</dt>
          <dd className="wiki-skin-market-names">
            {codes.map((code) => (
              <span key={code}>
                <MarketFlag code={code} />
                {marketName(code, locale)}
              </span>
            ))}
          </dd>
        </div>
      ),
  )
}
