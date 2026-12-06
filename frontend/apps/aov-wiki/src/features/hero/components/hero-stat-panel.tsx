import { useState } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { heroStatTerm } from "@aov/ui/lib/hero-stat-terms"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { WikiIcon } from "../../../components/wiki-icon"
import { heroStatRulesQuery, type HeroDetail } from "../../../lib/hero-api"
import {
  growsWithLevel,
  heroStatInfo,
  mainStatKeys,
  MAX_HERO_LEVEL,
  statGrowthText,
  statOf,
  statReading,
  valueAtLevel,
} from "../model/hero-stat-analysis"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { HeroStatSheet } from "./hero-stat-sheet"
import "./hero-stat-panel.css"

/** The hero level the stats are read at; only shown when some stat rises with the level. */
export function StatLevel({ level, onChange }: { level: number; onChange: (level: number) => void }) {
  const text = useWikiText()
  return (
    <label className="wiki-stat-level">
      <span>
        {text("Cấp", "Level")} <strong>{level}</strong>
      </span>
      <input
        type="range"
        min={1}
        max={MAX_HERO_LEVEL}
        step={1}
        value={level}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

/**
 * The stats a reader looks for first, as the game's attribute screen writes them at level 1. The comparison with the
 * other heroes, the rest of the stats and their caps open in a sheet of their own, so the overview stays short.
 */
export function HeroStatPanel({ hero, framed = false }: { hero: HeroDetail; framed?: boolean }) {
  const scope = useWikiContext()
  const text = useWikiText()
  const rules = useQuery(heroStatRulesQuery())
  const [level, setLevel] = useState(1)
  const [open, setOpen] = useState(false)
  const own = hero.content.combatStats?.values
  const roles = hero.content.profile?.roles ?? []
  const keys = mainStatKeys(roles, (key) => statOf(key, own, rules.data)?.baseValue)
  if (!keys.length) return null
  const stats = keys.map((key) => ({ key, stat: statOf(key, own, rules.data)!, info: heroStatInfo(key)! }))
  const grows = growsWithLevel(stats.map((entry) => entry.stat))

  return (
    <section
      className="wiki-stat-panel"
      data-framed={framed || undefined}
      id="wiki-hero-stats"
      tabIndex={-1}
      aria-labelledby="wiki-stat-panel-title"
    >
      <header className="wiki-stat-panel-head">
        <h3 id="wiki-stat-panel-title">{text("Chỉ số", "Stats")}</h3>
        {grows ? <StatLevel level={level} onChange={setLevel} /> : <span>{text("Cấp 1", "Level 1")}</span>}
      </header>
      <dl className="wiki-stat-grid">
        {stats.map(({ key, stat, info }) => {
          const Icon = gameplayIcons[info.icon]
          const term = heroStatTerm(key)
          const label = text(info.vi, info.en)
          const rise = level > 1 && stat.growthPerLevel ? valueAtLevel(stat, level) - (stat.baseValue ?? 0) : 0
          const growth = statGrowthText(stat.growthPerLevel, text("cấp", "level"))
          return (
            <div key={key}>
              <dt>
                <Icon size={16} className="wiki-stat-icon" />
                {term ? <Link to={scope.href(`/terms/${encodeURIComponent(term)}`)}>{label}</Link> : label}
              </dt>
              <dd>
                {statReading(stat, level)}
                {rise > 0 ? <small>+{formatGameNumber(rise)}</small> : growth && <small>{growth}</small>}
              </dd>
            </div>
          )
        })}
      </dl>
      <button type="button" className="wiki-stat-open" onClick={() => setOpen(true)}>
        <WikiIcon name="stats" size={16} />
        {text("So với tướng khác", "Compare with other heroes")}
        <WikiIcon name="chevronRight" size={14} />
      </button>
      <HeroStatSheet hero={hero} open={open} onOpenChange={setOpen} level={level} onLevel={setLevel} />
    </section>
  )
}
