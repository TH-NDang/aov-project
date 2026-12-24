import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../context/wiki-context"
import { heroBuildsQuery } from "./hero-api"
import { marketRank } from "./market-order"

/**
 * The recommended builds of a hero in one market (ADR-026): the reader's own to start with, or the first other market
 * that has some when theirs has none. `markets` are the ones to switch between, the reader's own first.
 */
export function useHeroBuilds(heroCode: string) {
  const { region } = useWikiContext()
  const [chosen, setMarket] = useState<string | null>(null)
  const own = useQuery(heroBuildsQuery(heroCode, region))
  const markets = [...(own.data?.markets ?? [])].sort((a, b) => marketRank(a, region) - marketRank(b, region))
  const market = chosen && markets.includes(chosen) ? chosen : (markets[0] ?? region)
  const reading = useQuery({
    ...heroBuildsQuery(heroCode, market),
    enabled: !own.isPending,
    // The builds of the market before stay in place until those of the new one arrive, but never another hero's.
    placeholderData: (before) => (before?.heroCode === heroCode ? before : undefined),
  })
  return {
    reading,
    sources: (reading.data?.sources ?? []).filter((source) => source.builds.length > 0),
    markets,
    market,
    setMarket,
  }
}
