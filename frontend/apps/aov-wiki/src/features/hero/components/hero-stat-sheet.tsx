import { useId, useMemo, useState, type CSSProperties } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { heroStatTerm } from "@aov/ui/lib/hero-stat-terms"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { StatLevel, StatLevelValue } from "../../../components/stat-level"
import { WikiIcon } from "../../../components/wiki-icon"
import { HERO_ROLES, localizedHeroOptions } from "../../../lib/hero-classifications"
import { heroCatalogQuery, heroStatIndexQuery, heroStatRulesQuery, type HeroDetail } from "../../../lib/hero-api"
import {
  compareStat,
  growsWithLevel,
  HERO_STATS,
  rangeText,
  STANDING_WORDS,
  statGrowthText,
  statOf,
  statReading,
  type StatGroup,
} from "../../../lib/hero-stat-analysis"
import "./hero-stat-sheet.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { HeroGlyph } from "../../../components/hero-glyph"

type Peers = "ALL" | "ROLE"

const GROUPS: Record<StatGroup, readonly [string, string]> = {
  SURVIVAL: ["Sống sót và di chuyển", "Survival and movement"],
  ATTACK: ["Tấn công", "Attack"],
}

/** The roles of every hero and form of the list, by id, to compare a hero with those that share a role. */
function useRolesById() {
  const scope = useWikiContext()
  const catalog = useQuery(heroCatalogQuery(scope))
  return useMemo(() => {
    const roles = new Map<string, readonly string[]>()
    for (const hero of catalog.data?.items ?? []) {
      roles.set(hero.id, hero.roles)
      for (const form of hero.forms ?? []) roles.set(form.id, form.roles)
    }
    return roles
  }, [catalog.data])
}

/**
 * Every stat of the hero with where it stands among the other heroes of the market: a bar from the lowest to the
 * highest value, the hero's mark on it and its place. Stats every hero shares are gathered on one line at the end.
 */
export function HeroStatSheet({
  hero,
  open,
  onOpenChange,
  level,
  onLevel,
}: {
  hero: HeroDetail
  open: boolean
  onOpenChange: (open: boolean) => void
  level: number
  onLevel: (level: number) => void
}) {
  const { region, locale, href } = useWikiContext()
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const [peers, setPeers] = useState<Peers>("ALL")
  const levelId = useId()
  const rules = useQuery({ ...heroStatRulesQuery(), enabled: open })
  const index = useQuery({ ...heroStatIndexQuery(region), enabled: open })
  const rolesById = useRolesById()
  const name = hero.content.profile?.name ?? hero.code
  const roles = hero.content.profile?.roles ?? []
  const roleOptions = localizedHeroOptions(HERO_ROLES, locale).filter((role) => roles.includes(role.value))
  const others = (index.data?.heroes ?? []).filter(
    (peer) =>
      peer.id !== hero.id &&
      (peers === "ALL" || (rolesById.get(peer.id) ?? []).some((role) => (roles as string[]).includes(role))),
  )
  const own = hero.content.combatStats?.values
  const rows = HERO_STATS.flatMap((info) => {
    const stat = statOf(info.key, own, rules.data)
    if (!stat) return []
    const comparison = index.data ? compareStat(info.key, stat, others, rules.data, level) : undefined
    const cap = rules.data?.find((rule) => rule.statKey === info.key)?.capValue
    return [{ info, stat, comparison, cap }]
  })
  const differing = rows.filter((row) => row.comparison?.standing !== "SAME")
  const same = rows.filter((row) => row.comparison?.standing === "SAME")
  const grows = growsWithLevel(rows.map((row) => row.stat))
  const termLink = (key: string, label: string) => {
    const term = heroStatTerm(key)
    return term ? <Link to={href(`/terms/${encodeURIComponent(term)}`)}>{label}</Link> : label
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="wiki-stat-sheet" showCloseButton={false}>
        <div className="wiki-stat-sheet-head">
          <DialogTitle>{text(`Chỉ số của ${name}`, `${name}'s stats`)}</DialogTitle>
          {!compact && (
            <DialogClose className="wiki-stat-sheet-close" aria-label={text("Đóng", "Close")}>
              <WikiIcon name="close" size={18} />
            </DialogClose>
          )}
        </div>
        <DialogDescription className="sr-only">
          {text(
            "Mỗi chỉ số của tướng và vị trí của nó giữa các tướng khác.",
            "Each stat of the hero and where it stands among the other heroes.",
          )}
        </DialogDescription>
        <div className="wiki-stat-sheet-tools">
          <div className="wiki-stat-peers" role="group" aria-label={text("So với", "Compare with")}>
            <button type="button" aria-pressed={peers === "ALL"} onClick={() => setPeers("ALL")}>
              {text("Mọi tướng", "All heroes")}
            </button>
            {roleOptions.length > 0 && (
              <button type="button" aria-pressed={peers === "ROLE"} onClick={() => setPeers("ROLE")}>
                <MetaFacts
                  facts={roleOptions.map((role) => ({
                    key: role.value,
                    value: role.label,
                    icon: <HeroGlyph name={role.glyph} />,
                  }))}
                />
              </button>
            )}
          </div>
          {grows && <StatLevelValue level={level} sliderId={levelId} />}
        </div>
        {grows && <StatLevel id={levelId} level={level} onChange={onLevel} />}
        {index.isError && (
          <p className="wiki-stat-sheet-note" role="status">
            {text("Chưa tải được chỉ số của các tướng khác.", "Other heroes' stats could not be loaded.")}{" "}
            <button type="button" onClick={() => void index.refetch()}>
              {text("Thử lại", "Retry")}
            </button>
          </p>
        )}
        {(["SURVIVAL", "ATTACK"] as const).map((group) => {
          const entries = differing.filter((row) => row.info.group === group)
          if (!entries.length) return null
          return (
            <section key={group} className="wiki-stat-sheet-group">
              <h3>{text(...GROUPS[group])}</h3>
              <ul>
                {entries.map(({ info, stat, comparison, cap }) => {
                  const Icon = gameplayIcons[info.icon]
                  const label = text(info.vi, info.en)
                  return (
                    <li key={info.key} className="wiki-stat-row" data-standing={comparison?.standing}>
                      <Icon size={18} className="wiki-stat-row-icon" />
                      <span className="wiki-stat-row-name">{termLink(info.key, label)}</span>
                      <span className="wiki-stat-row-value">
                        <strong>{statReading(stat, level)}</strong>
                        {comparison && <span>{text(...STANDING_WORDS[comparison.standing])}</span>}
                      </span>
                      {comparison && comparison.standing !== "UNUSED" ? (
                        <>
                          <span
                            className="wiki-stat-row-bar"
                            aria-hidden="true"
                            style={
                              {
                                "--stat-at": `${comparison.position * 100}%`,
                                "--stat-median": `${((comparison.median - comparison.min) / (comparison.max - comparison.min || 1)) * 100}%`,
                              } as CSSProperties
                            }
                          >
                            <i />
                          </span>
                          <span className="wiki-stat-row-range">
                            {rangeText(comparison.min, stat.unit)} – {rangeText(comparison.max, stat.unit)}
                            <span>
                              {comparison.tied
                                ? text(
                                    `đồng hạng ${comparison.place}/${comparison.total} (${comparison.tied + 1} tướng)`,
                                    `tied #${comparison.place} of ${comparison.total} (${comparison.tied + 1} heroes)`,
                                  )
                                : text(
                                    `hạng ${comparison.place}/${comparison.total}`,
                                    `#${comparison.place} of ${comparison.total}`,
                                  )}
                            </span>
                          </span>
                        </>
                      ) : (
                        index.isPending && <span className="wiki-stat-row-wait wiki-skeleton" aria-hidden="true" />
                      )}
                      {(cap != null || !!stat.growthPerLevel) && (
                        <span className="wiki-stat-row-extra">
                          {stat.growthPerLevel ? (
                            <span>{statGrowthText(stat.growthPerLevel, text("cấp", "level"))}</span>
                          ) : null}
                          {cap != null && (
                            <span>
                              {text(`Tối đa ${rangeText(cap, stat.unit)}`, `Max ${rangeText(cap, stat.unit)}`)}
                            </span>
                          )}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
        {same.length > 0 && (
          <section className="wiki-stat-sheet-group" data-same>
            <h3>{text("Như mọi tướng", "Same for every hero")}</h3>
            <ul className="wiki-stat-same">
              {same.map(({ info, stat, cap }) => (
                <li key={info.key}>
                  <span>{termLink(info.key, text(info.vi, info.en))}</span>
                  <strong>{statReading(stat, level)}</strong>
                  {cap != null && (
                    <small>{text(`tối đa ${rangeText(cap, stat.unit)}`, `max ${rangeText(cap, stat.unit)}`)}</small>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {index.data && (
          <p className="wiki-stat-sheet-note">
            {text(
              `So với ${others.length} tướng khác, ở cấp ${level}`,
              `Compared with ${others.length} other heroes at level ${level}`,
            )}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
