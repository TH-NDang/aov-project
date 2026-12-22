import { useId, useState, type CSSProperties, type ReactNode } from "react"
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
  riseAtLevel,
  statGrowthText,
  statOf,
  statReading,
} from "../../../lib/hero-stat-analysis"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { HeroStatSheet } from "./hero-stat-sheet"
import "./hero-stat-panel.css"

/** Levels whose number is written under the slider on a phone; on a wide screen every level has its number. */
const MAJOR_LEVELS = new Set([1, 5, 10, 15])

/** The hero level the stats are read at, as "Level 7", for the head beside the slider that sets it. */
export function StatLevelValue({ level, sliderId }: { level: number; sliderId: string }) {
  const text = useWikiText()
  return (
    <output className="wiki-stat-level-value" htmlFor={sliderId}>
      {text("Cấp", "Level")} <strong>{level}</strong>
    </output>
  )
}

/**
 * The hero level the stats are read at, drawn like the cooldown slider of the skills: a track filled up to the thumb
 * and, under it, a notch for every level from 1 to 15 that is also a shortcut to it. Only shown when some stat rises
 * with the level.
 */
export function StatLevel({ id, level, onChange }: { id: string; level: number; onChange: (level: number) => void }) {
  const text = useWikiText()
  const levels = Array.from({ length: MAX_HERO_LEVEL }, (_, index) => index + 1)
  const at = (value: number) => (value - 1) / (MAX_HERO_LEVEL - 1)
  return (
    <div className="wiki-stat-level" style={{ "--wiki-stat-level-at": at(level) } as CSSProperties}>
      <input
        id={id}
        type="range"
        min={1}
        max={MAX_HERO_LEVEL}
        step={1}
        value={level}
        aria-label={text("Cấp của tướng", "Hero level")}
        aria-valuetext={text(`Cấp ${level}`, `Level ${level}`)}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {/* The notches are shortcuts for a pointer; the slider itself is what a keyboard moves. */}
      <div className="wiki-stat-level-stops" aria-hidden="true">
        {levels.map((stop) => (
          <button
            key={stop}
            type="button"
            tabIndex={-1}
            data-major={MAJOR_LEVELS.has(stop) || undefined}
            data-on={stop === level || undefined}
            data-passed={stop < level || undefined}
            style={{ "--wiki-stat-level-stop": at(stop) } as CSSProperties}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => onChange(stop)}
          >
            <span>{stop}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * The stats a reader looks for first, as the game's attribute screen writes them at the chosen level (1 at first). The
 * comparison with the other heroes, the rest of the stats and their caps open in a sheet of their own, so the overview
 * stays short.
 */
export function HeroStatPanel({
  hero,
  framed = false,
  children,
}: {
  hero: HeroDetail
  framed?: boolean
  /** Other ways on, beside the one to the comparison. */
  children?: ReactNode
}) {
  const scope = useWikiContext()
  const text = useWikiText()
  const rules = useQuery(heroStatRulesQuery())
  const [level, setLevel] = useState(1)
  const [open, setOpen] = useState(false)
  const levelId = useId()
  const own = hero.content.combatStats?.values
  const roles = hero.content.profile?.roles ?? []
  const keys = mainStatKeys(roles, (key) => statOf(key, own, rules.data)?.baseValue)
  if (!keys.length) return <>{children}</>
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
        {grows && <StatLevel id={levelId} level={level} onChange={setLevel} />}
        {grows ? <StatLevelValue level={level} sliderId={levelId} /> : <span>{text("Cấp 1", "Level 1")}</span>}
      </header>
      <dl className="wiki-stat-grid">
        {stats.map(({ key, stat, info }) => {
          const Icon = gameplayIcons[info.icon]
          const term = heroStatTerm(key)
          const label = text(info.vi, info.en)
          const rise = level > 1 ? riseAtLevel(stat, level) : 0
          const growth = statGrowthText(stat.growthPerLevel, text("cấp", "level"))
          return (
            <div key={key}>
              <dt>
                <Icon size={16} className="wiki-stat-icon" />
                {term ? <Link to={scope.href(`/terms/${encodeURIComponent(term)}`)}>{label}</Link> : label}
              </dt>
              <dd>
                {statReading(stat, level)}
                {rise > 0 ? <small>+{formatGameNumber(rise)}</small> : level === 1 && growth && <small>{growth}</small>}
              </dd>
            </div>
          )
        })}
      </dl>
      <div className="wiki-stat-ways">
        <button type="button" className="wiki-stat-open" onClick={() => setOpen(true)}>
          <WikiIcon name="stats" size={16} />
          {text("So với tướng khác", "Compare with other heroes")}
        </button>
        {children}
      </div>
      <HeroStatSheet hero={hero} open={open} onOpenChange={setOpen} level={level} onLevel={setLevel} />
    </section>
  )
}
