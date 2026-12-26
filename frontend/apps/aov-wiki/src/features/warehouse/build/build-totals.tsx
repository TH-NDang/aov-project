import type { ReactNode } from "react"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { useWikiText } from "../../../context/wiki-context"
import { loadoutReading, signedAmount, type LoadoutShare, type LoadoutStat } from "./loadout-stats"
import "./build-totals.css"

function Totals({
  title,
  apart,
  stats,
}: {
  title?: string
  /** A line sets them apart from what stands over them. */
  apart?: boolean
  stats: readonly (Pick<LoadoutStat, "key" | "vi" | "en" | "icon"> & { reading: ReactNode })[]
}) {
  const text = useWikiText()
  return (
    <div className="wiki-build-totals" data-apart={apart || undefined}>
      {title && <h4>{title}</h4>}
      <dl>
        {stats.map(({ key, vi, en, icon, reading }) => {
          const Icon = gameplayIcons[icon]
          return (
            <div key={key}>
              <dt>{text(vi, en)}</dt>
              <dd>
                <Icon size={16} />
                {reading}
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}

/** What one part of the build adds up to, under what it holds. A part that gives no plain stat says so. */
export function PartTotals({ shares }: { shares: readonly LoadoutShare[] }) {
  const text = useWikiText()
  if (!shares.length)
    return <p className="wiki-build-totals-none">{text("Không cộng thẳng chỉ số nào.", "Gives no plain stats.")}</p>
  return (
    <Totals
      apart
      title={text("Tổng cộng", "In total")}
      stats={shares.map((share) => ({
        ...share,
        reading: [
          share.amount !== 0 && signedAmount(share.amount, share.inPercent),
          share.percent !== 0 && signedAmount(share.percent, true),
        ]
          .filter(Boolean)
          .join(" "),
      }))}
    />
  )
}

/** The hero's own stats, as the build finds them. */
export function HeroTotals({ stats, apart }: { stats: readonly LoadoutStat[]; apart?: boolean }) {
  return <Totals apart={apart} stats={stats.map((stat) => ({ ...stat, reading: loadoutReading(stat) }))} />
}
