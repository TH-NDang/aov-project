import { useQuery } from "@tanstack/react-query"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import {
  RANKING_CAPTURE_DAY,
  RANKING_FIGURES,
  rankingAmount,
  rankingFigures,
  rankingPercent,
  type HeroRankingReading,
} from "@aov/ui/lib/hero-ranking"
import { marketName } from "@aov/ui/lib/locale-text"
import { rankedTier } from "@aov/ui/lib/hero-tier"
import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { useState } from "react"
import { Link } from "react-router"
import { RankingChange } from "../../../components/ranking-change"
import { RankingMarketsTable } from "../../../components/ranking-markets-table"
import { RankingTrend } from "../../../components/ranking-trend"
import { ViewSwitch } from "../../../components/view-switch"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { heroRankingMarketsQuery } from "../../../lib/hero-api"
import { patchDayLabel } from "../../../lib/patch-day-label"
import {
  marketPatches,
  MEASURE_NAMES,
  measureChange,
  RANKING_RATES,
  rankingComparisons,
  type RankingRate,
} from "../../../lib/ranking-series"
import { SECTION_NAMES } from "../../../lib/wiki-sections"
import { patchReleasesQuery } from "../../../lib/updates-api"
import { useHeroTrendPatches } from "../../../lib/use-trend-patches"

/**
 * The game's ranked figures of one hero (ADR-025): its rates with what the newest patch did to them, their trend
 * across the patches, the other markets when more than one is read, and the figures of a match with the hero's place
 * among all heroes. The whole board is one press away.
 */
export function HeroRankingCard({ heroId, reading }: { heroId: string; reading: HeroRankingReading }) {
  const scope = useWikiContext()
  const { locale, href } = scope
  const text = useWikiText()
  const [rate, setRate] = useState<RankingRate>("winRate")
  const snapshot = reading.snapshot!
  const entry = reading.entry!
  const region = snapshot.regionCode
  const markets = useQuery(heroRankingMarketsQuery(heroId)).data?.markets ?? []
  const releases = useQuery(patchReleasesQuery(scope))
  const own = markets.find((market) => market.regionCode === region)
  const patches = marketPatches(releases.data ?? [], region)
  const comparison = own && rankingComparisons(own.snapshots, patches)[0]
  const trendPatches = useHeroTrendPatches(heroId, patches)
  const tier = rankedTier(entry)
  const figures = rankingFigures(entry)
  const patch = comparison?.patches.at(-1)

  return (
    <article className="wiki-evaluation-card" aria-label={text("Số liệu đấu hạng", "Ranked figures")}>
      <dl className="wiki-evaluation-rates">
        {tier && (
          <div>
            <dt>Tier</dt>
            <dd>
              <HeroTierMark tier={tier.tier} />
            </dd>
          </div>
        )}
        {RANKING_RATES.map((key) => (
          <div key={key}>
            <dt>{text(...MEASURE_NAMES[key].name)}</dt>
            <dd>
              {rankingPercent(entry[key], locale)}
              {comparison && (
                <RankingChange
                  measure={key}
                  change={measureChange(key, own.hero[key][comparison.before]!, own.hero[key][comparison.after]!)}
                />
              )}
            </dd>
          </div>
        ))}
      </dl>
      {own && comparison && (
        <div className="wiki-evaluation-trend">
          <header>
            <ViewSwitch
              label={text("Chỉ số của biểu đồ", "The figure drawn")}
              options={RANKING_RATES.map((key) => ({ value: key, label: text(...MEASURE_NAMES[key].short) }))}
              value={rate}
              onChange={setRate}
            />
            <small>
              {patch
                ? text(
                    `Tăng giảm tính từ trước bản ${patchDayLabel(patch.day, patch.timeZone)}`,
                    `Changes count from before version ${patchDayLabel(patch.day, patch.timeZone)}`,
                  )
                : text("Tăng giảm so với lần trước", "Changes since the last update")}
            </small>
          </header>
          <RankingTrend measure={rate} snapshots={own.snapshots} values={own.hero[rate]} patches={trendPatches} />
        </div>
      )}
      <RankingMarketsTable markets={markets} region={region} />
      {!!figures.length && (
        <dl className="wiki-evaluation-figures">
          {figures.map((figure) => (
            <div key={figure.metric}>
              <dt>{text(...RANKING_FIGURES[figure.metric]!)}</dt>
              <dd>
                <span>{rankingAmount(figure.value, locale)}</span>
                {figure.rank != null && (
                  <span className="wiki-evaluation-rank">
                    {text(`hạng ${figure.rank}/${figure.of}`, `#${figure.rank} of ${figure.of}`)}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <footer className="wiki-evaluation-origin">
        <MetaFacts
          label={text("Nguồn số liệu", "Where the figures come from")}
          facts={[
            {
              key: "board",
              icon: <WikiIcon name="stats" size={14} />,
              value: text("Đấu hạng Tinh Anh trở lên", "Ranked, Elite and up"),
            },
            {
              key: "server",
              icon: <WikiIcon name="globe" size={14} />,
              value: text(`Máy chủ ${marketName(region, "vi-VN")}`, `${marketName(region, "en-US")} server`),
            },
            {
              key: "captured",
              icon: <WikiIcon name="season" size={14} />,
              label: text("Số liệu ngày", "Figures of"),
              value: (
                <LocalTime
                  value={snapshot.capturedAt}
                  sourceTimeZone={snapshot.sourceTimeZone}
                  format={RANKING_CAPTURE_DAY}
                  locale={locale}
                />
              ),
            },
          ]}
        />
        <Link to={href("/ranked")}>
          {text(...SECTION_NAMES.ranked!)}
          <WikiIcon name="arrow" size={16} />
        </Link>
      </footer>
    </article>
  )
}
