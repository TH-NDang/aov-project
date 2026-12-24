import { useSyncExternalStore } from "react"
import { Check, X } from "lucide-react"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { marketName } from "@aov/ui/lib/locale-text"
import { MarketFlag } from "../setup/market-badge"

/** The markets whose shop is entered, each with prices and skins of its own (ADR-072); the Wiki reads the first. */
export const SHOP_MARKETS = ["VN", "TH", "TW", "ID"] as const
export type ShopMarket = (typeof SHOP_MARKETS)[number]
export const HOME_MARKET: ShopMarket = "VN"

let chosen: ShopMarket = HOME_MARKET
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * The market whose shop is being read and written. It stays while moving between heroes and their tabs, so a run of
 * prices from one market takes one choice, and starts at Vietnam again when Admin is reopened.
 */
export function useShopMarket() {
  const market = useSyncExternalStore(subscribe, () => chosen)
  const choose = (next: ShopMarket) => {
    chosen = next
    for (const listener of listeners) listener()
  }
  return [market, choose] as const
}

/** What a market says about the hero or skin on show: it has it, it never got it, or nobody recorded either. */
export type MarketState = { mark: "has" | "never" | "unknown"; words: string }

/** One tab per market, each with what is known there, so a gap or an absence shows without opening it. */
export function ShopMarketTabs({
  label,
  market,
  onChange,
  stateOf,
}: {
  label: string
  market: ShopMarket
  onChange: (market: ShopMarket) => void
  stateOf: (market: ShopMarket) => MarketState | undefined
}) {
  return (
    <FilterTabs label={label} className="border-b-0 p-0">
      {SHOP_MARKETS.map((code) => {
        const state = stateOf(code)
        const words = state && `${marketName(code, "vi-VN")}: ${state.words}`
        return (
          <FilterTab
            key={code}
            active={code === market}
            className="h-7 px-2"
            title={words}
            aria-label={words ?? marketName(code, "vi-VN")}
            onClick={() => onChange(code)}
          >
            <MarketFlag code={code} />
            {code}
            {state?.mark === "has" && <Check className="text-(--aov-success)" aria-hidden="true" />}
            {state?.mark === "never" && <X aria-hidden="true" />}
          </FilterTab>
        )
      })}
    </FilterTabs>
  )
}

/** The page a step was read from. */
export function ShopSourceLink({ url }: { url: string | null | undefined }) {
  if (!url) return null
  return (
    <a
      className="text-foreground underline underline-offset-2"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={url}
    >
      Nguồn
    </a>
  )
}
