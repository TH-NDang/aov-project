import { marketName, type LocaleText } from "@aov/ui/lib/locale-text"
import { MarketFlag } from "../context/wiki-preferences"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import type { SkinEntry, SkinMarkets } from "../lib/skin-api"
import { marketMark, namedMarkets, type MarketMark } from "../lib/skin-markets"
import "./skin-markets.css"

/** A mark in words: "not in Vietnam", "only in Vietnam". `short` writes the market's code, for a narrow card. */
export function marketMarkName(mark: MarketMark, region: string, text: LocaleText, short = false) {
  const [vi, en] = short ? [region, region] : [marketName(region, "vi-VN"), marketName(region, "en-US")]
  return mark === "not-here" ? text(`Chưa có ở ${vi}`, `Not in ${en}`) : text(`Chỉ có ở ${vi}`, `Only in ${en}`)
}

/** The other markets known to have a skin this one never got, in words; empty when none is known. */
export function foundElsewhere(skin: SkinEntry, region: string, locale: string, text: LocaleText) {
  if (marketMark(skin.markets, region) !== "not-here") return ""
  const names = (namedMarkets(skin.markets, region)?.released ?? []).map((code) => marketName(code, locale)).join(", ")
  return names && text(`Có ở ${names}`, `Found in ${names}`)
}

/** The flags of the markets that have a skin which its market mark sets apart. */
export function SkinMarketFlags({ skin }: { skin: SkinEntry }) {
  const { region } = useWikiContext()
  const released = marketMark(skin.markets, region) ? (namedMarkets(skin.markets, region)?.released ?? []) : []
  if (!released.length) return null
  return (
    <span className="wiki-skin-market-flags">
      {released.map((code) => (
        <MarketFlag key={code} code={code} />
      ))}
    </span>
  )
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
  const elsewhere = foundElsewhere(skin, region, locale, text)
  return (
    <span className="wiki-skin-market-mark">
      <SkinMarketFlags skin={skin} />
      {marketMarkName(mark, region, text)}
      {elsewhere && <span className="sr-only">. {elsewhere}</span>}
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
