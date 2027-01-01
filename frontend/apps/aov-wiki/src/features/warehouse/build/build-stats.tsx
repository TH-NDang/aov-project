import { useState } from "react"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { HeroListItem } from "../../../lib/hero-api"
import { MAX_HERO_LEVEL, type StatGroup } from "../../../lib/hero-stat-analysis"
import { BUILD_PANEL_ID, PART_NAMES } from "./build-board"
import { Fold, FoldHead, useFolds } from "./build-fold"
import { PiecePeek } from "../../../components/piece-peek"
import { sourceCard, sourceKind } from "./build-source-card"
import { StatHint } from "./build-stat-hint"
import { StatConditions, StatMoments, StatSources, type SourcePeek } from "./build-stat-sources"
import {
  loadoutChanges,
  loadoutReading,
  signedAmount,
  statAmount,
  type LoadoutMoment,
  type LoadoutStat,
} from "./loadout-stats"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-stats.css"

const GROUPS: readonly { key: StatGroup; name: readonly [string, string] }[] = [
  { key: "ATTACK", name: ["Tấn công", "Attack"] },
  { key: "SURVIVAL", name: ["Sống sót", "Survival"] },
]

/** What the stats panel shows; the page works it out once, for the panel beside the board or the phone's sheet. */
export interface BuildStatsReading {
  stats: LoadoutStat[]
  /** The stats with the shop's item under the pointer in the open slot; null while none is pointed at. */
  after: LoadoutStat[] | null
  moments: LoadoutMoment[]
  hero: HeroListItem | undefined
  /** The hero's own stats with nothing on. */
  own: LoadoutStat[]
  /** The arcana page as the address writes it. */
  slots: string | null
  /** The hero's own stats count in `stats`. */
  counted: boolean
  pending: boolean
  /** The build has enchantments, of which the sums count only what simply gives a stat. */
  hasSet: boolean
}

/** One stat with the build on, what the build adds to it, and behind it where each part comes from. */
function StatLine({
  stat,
  change,
  hero,
  catalog,
  peek,
  fold,
}: {
  stat: LoadoutStat
  /** What the pointed item would change. */
  change: { value: number; percent: number } | undefined
  hero: HeroListItem | undefined
  catalog: BuildCatalog
  peek: SourcePeek
  fold: { open: boolean; onToggle: () => void }
}) {
  const text = useWikiText()
  const Icon = gameplayIcons[stat.icon]
  const gain = stat.base === null ? 0 : stat.value - stat.base
  const full = stat.limit !== null && stat.value >= stat.limit
  const beside = change
    ? change.value
      ? signedAmount(change.value, stat.inPercent)
      : signedAmount(change.percent, true)
    : full
      ? text("tối đa", "max")
      : gain
        ? signedAmount(gain, stat.inPercent)
        : null
  return (
    <li data-change={change && ((change.value || change.percent) > 0 ? "up" : "down")}>
      <Fold
        {...fold}
        icon={<Icon size={16} />}
        name={text(stat.vi, stat.en)}
        hint={<StatHint stat={stat} />}
        end={
          <>
            {beside && <small>{beside}</small>}
            <strong>{loadoutReading(stat) || "0"}</strong>
          </>
        }
      >
        <StatSources sources={stat.sources} hero={hero} catalog={catalog} peek={peek} />
      </Fold>
      {stat.wasted > 0 && (
        <p className="wiki-build-stat-condition" data-over>
          {text(
            `Giới hạn ${statAmount(stat.limit!, stat.inPercent)}, dư ${statAmount(stat.wasted, stat.inPercent)}`,
            `Limit ${statAmount(stat.limit!, stat.inPercent)}, ${statAmount(stat.wasted, stat.inPercent)} wasted`,
          )}
        </p>
      )}
      <StatConditions sources={stat.sources} catalog={catalog} />
    </li>
  )
}

/** The stats of one kind, under a name that opens or closes them all. */
function StatList({
  name,
  stats,
  changes,
  hero,
  catalog,
  peek,
}: {
  name: string
  stats: readonly LoadoutStat[]
  changes: ReturnType<typeof loadoutChanges> | null
  hero: HeroListItem | undefined
  catalog: BuildCatalog
  peek: SourcePeek
}) {
  const folds = useFolds(stats.map((stat) => stat.key))
  return (
    <div className="wiki-build-stats-group">
      <h3>
        <FoldHead title={name} folds={folds} />
      </h3>
      <ul>
        {stats.map((stat) => (
          <StatLine
            key={stat.key}
            stat={stat}
            change={changes?.get(stat.key)}
            hero={hero}
            catalog={catalog}
            peek={peek}
            fold={folds.line(stat.key)}
          />
        ))}
      </ul>
    </div>
  )
}

/**
 * The hero's stats with the build on, at the last level: a build is whole late in a match, so its sum at an early level
 * would show a hero no one meets. While an item of the shop is pointed at, the panel reads as if it were in the open
 * slot, and the lines that change say by how much.
 */
export function BuildStats({
  stats,
  after,
  moments,
  hero,
  own,
  slots,
  counted,
  pending,
  hasSet,
  catalog,
  whole,
}: BuildStatsReading & {
  catalog: BuildCatalog
  /** The way to the overview of the whole build, where the stats stand beside the board. */
  whole?: { open: boolean; onToggle: () => void }
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [stacksOpen, setStacksOpen] = useState(false)
  const title = text("Chỉ số sau lắp", "Stats with the build")
  const changes = after && loadoutChanges(stats, after)
  const shown = after ?? stats
  // A stat the pointed item would take away stays in its place, at the hero's own, so the lines do not jump.
  const gone = after ? stats.filter((stat) => !after.some((other) => other.key === stat.key)) : []
  const inGroup = (group: StatGroup) => [
    ...shown.filter((stat) => stat.group === group),
    ...gone
      .filter((stat) => stat.group === group)
      .map((stat) => ({ ...stat, value: stat.base ?? 0, percent: null, wasted: 0 })),
  ]

  return (
    <section className="wiki-build-stats" aria-label={title}>
      <header className="wiki-build-stats-head">
        <h2>{title}</h2>
        {counted && <span>{text(`Cấp ${MAX_HERO_LEVEL}`, `Level ${MAX_HERO_LEVEL}`)}</span>}
        {whole && (
          <WikiTip title={text(...PART_NAMES.overview)}>
            <button
              type="button"
              aria-label={text(...PART_NAMES.overview)}
              aria-pressed={whole.open}
              aria-controls={BUILD_PANEL_ID}
              onClick={whole.onToggle}
            >
              <WikiIcon name="overview" size={18} />
            </button>
          </WikiTip>
        )}
      </header>
      {pending ? (
        <div className="wiki-build-stats-waiting" aria-busy="true" />
      ) : (
        <PiecePeek
          card={(piece) => sourceCard(piece, { hero, own, slots, catalog }, locale)}
          sheet={(piece) => text(...sourceKind(piece))}
        >
          {(peek) => (
            <>
              {!counted && (
                <p className="wiki-build-stats-note">
                  {hero
                    ? text("Chưa có chỉ số gốc của tướng này.", "This hero's own stats are not recorded yet.")
                    : text("Chọn tướng để cộng cả chỉ số gốc.", "Pick a hero to add their own stats.")}
                </p>
              )}
              {GROUPS.map((group) => {
                const members = inGroup(group.key)
                return (
                  members.length > 0 && (
                    <StatList
                      key={group.key}
                      name={text(...group.name)}
                      stats={members}
                      changes={changes}
                      hero={hero}
                      catalog={catalog}
                      peek={peek}
                    />
                  )
                )
              })}
              {moments.length > 0 && (
                <div className="wiki-build-stats-group">
                  <Fold
                    open={stacksOpen}
                    onToggle={() => setStacksOpen(!stacksOpen)}
                    icon={<WikiIcon name="spark" size={16} />}
                    name={text("Cộng dồn, có điều kiện", "Stacks and conditions")}
                    end={<strong>{moments.length}</strong>}
                  >
                    <StatMoments moments={moments} catalog={catalog} peek={peek} />
                  </Fold>
                </div>
              )}
              {hasSet && (
                <p className="wiki-build-stats-note">
                  {text(
                    "Phù hiệu chỉ tính phần cộng thẳng chỉ số.",
                    "Of the enchantments, only plain stats are counted.",
                  )}
                </p>
              )}
            </>
          )}
        </PiecePeek>
      )}
    </section>
  )
}
