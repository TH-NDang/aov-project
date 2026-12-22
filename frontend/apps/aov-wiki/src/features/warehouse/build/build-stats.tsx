import { useId, useState, type ReactNode } from "react"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { StatLevel, StatLevelValue } from "../../../components/stat-level"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import type { StatGroup } from "../../../lib/hero-stat-analysis"
import { StatConditions, StatMoments, StatSources } from "./build-stat-sources"
import { loadoutChanges, loadoutReading, signedAmount, type LoadoutMoment, type LoadoutStat } from "./loadout-stats"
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
  heroName: string | undefined
  /** The hero's own stats count in `stats`. */
  counted: boolean
  pending: boolean
  level: number
  onLevel: (level: number) => void
  /** The build has enchantments, which the sums leave out. */
  hasSet: boolean
}

/** A line of the panel that opens what stands behind its number. */
export function Fold({ head, children }: { head: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <>
      <button
        type="button"
        className="wiki-build-stat"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {head}
        <WikiIcon name="chevron" size={14} />
      </button>
      <div id={id} hidden={!open}>
        {open && children}
      </div>
    </>
  )
}

/** One stat with the build on, what the build adds to it, and behind it where each part comes from. */
function StatLine({
  stat,
  change,
  heroName,
  level,
  catalog,
}: {
  stat: LoadoutStat
  /** What the pointed item would change. */
  change: { value: number; percent: number } | undefined
  heroName: string
  level: number
  catalog: BuildCatalog
}) {
  const text = useWikiText()
  const Icon = gameplayIcons[stat.icon]
  const gain = stat.base === null ? 0 : stat.value - stat.base
  const beside = change
    ? change.value
      ? signedAmount(change.value, stat.inPercent)
      : signedAmount(change.percent, true)
    : stat.cap !== null
      ? text("tối đa", "max")
      : gain
        ? signedAmount(gain, stat.inPercent)
        : null
  return (
    <li data-change={change && ((change.value || change.percent) > 0 ? "up" : "down")}>
      <Fold
        head={
          <>
            <Icon size={16} />
            <span className="wiki-build-stat-name">{text(stat.vi, stat.en)}</span>
            {beside && <small>{beside}</small>}
            <strong>{loadoutReading(stat) || "0"}</strong>
          </>
        }
      >
        <StatSources sources={stat.sources} heroName={heroName} level={level} catalog={catalog} />
      </Fold>
      <StatConditions sources={stat.sources} catalog={catalog} />
    </li>
  )
}

/**
 * The hero's stats with the build on, at the level the reader picks. While an item of the shop is pointed at, the
 * panel reads as if it were in the open slot, and the lines that change say by how much.
 */
export function BuildStats({
  stats,
  after,
  moments,
  heroName,
  counted,
  pending,
  level,
  onLevel,
  hasSet,
  catalog,
}: BuildStatsReading & { catalog: BuildCatalog }) {
  const text = useWikiText()
  const levelId = useId()
  const title = text("Chỉ số sau lắp", "Stats with the build")
  const changes = after && loadoutChanges(stats, after)
  const shown = after ?? stats
  // A stat the pointed item would take away stays in its place, at the hero's own, so the lines do not jump.
  const gone = after ? stats.filter((stat) => !after.some((other) => other.key === stat.key)) : []
  const inGroup = (group: StatGroup) => [
    ...shown.filter((stat) => stat.group === group),
    ...gone
      .filter((stat) => stat.group === group)
      .map((stat) => ({ ...stat, value: stat.base ?? 0, percent: null, cap: null })),
  ]

  return (
    <section className="wiki-build-stats" aria-label={title}>
      <header className="wiki-build-stats-head">
        <h2>{title}</h2>
        {counted && <StatLevelValue level={level} sliderId={levelId} />}
      </header>
      {counted && <StatLevel id={levelId} level={level} onChange={onLevel} />}
      {pending ? (
        <div className="wiki-build-stats-waiting" aria-busy="true" />
      ) : (
        <>
          {!counted && (
            <p className="wiki-build-stats-note">
              {heroName
                ? text("Chưa có chỉ số gốc của tướng này.", "This hero's own stats are not recorded yet.")
                : text("Chọn tướng để cộng cả chỉ số gốc.", "Pick a hero to add their own stats.")}
            </p>
          )}
          {GROUPS.map((group) => {
            const members = inGroup(group.key)
            return (
              members.length > 0 && (
                <div key={group.key} className="wiki-build-stats-group">
                  <h3>{text(...group.name)}</h3>
                  <ul>
                    {members.map((stat) => (
                      <StatLine
                        key={stat.key}
                        stat={stat}
                        change={changes?.get(stat.key)}
                        heroName={heroName ?? ""}
                        level={level}
                        catalog={catalog}
                      />
                    ))}
                  </ul>
                </div>
              )
            )
          })}
          {moments.length > 0 && (
            <div className="wiki-build-stats-group">
              <Fold
                head={
                  <>
                    <WikiIcon name="spark" size={16} />
                    <span className="wiki-build-stat-name">
                      {text("Cộng dồn, có điều kiện", "Stacks and conditions")}
                    </span>
                    <strong>{moments.length}</strong>
                  </>
                }
              >
                <StatMoments moments={moments} catalog={catalog} />
              </Fold>
            </div>
          )}
          {hasSet && (
            <p className="wiki-build-stats-note">
              {text("Chưa tính hiệu ứng phù hiệu.", "Enchantment effects are not counted.")}
            </p>
          )}
        </>
      )}
    </section>
  )
}
