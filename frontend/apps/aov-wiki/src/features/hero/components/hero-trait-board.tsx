import { RankBadge, medalOf } from "@aov/ui/components/rank-badge"
import { heroTraitInfo } from "@aov/ui/lib/hero-traits"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { SkillIcon } from "../../../components/hero-skill-icon"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import type { TraitStanding } from "../model/hero-trait-standing"
import { skillLabel } from "./skill-slot-label"
import { TRAIT_GROUP_ICONS, TraitRanking, TraitTier } from "./hero-trait-ranking"
import "./hero-trait-board.css"

export type TraitBoardLook = "medal" | "ladder"

interface BoardProps {
  hero: HeroDetail
  standings: readonly TraitStanding[]
  onOpenSkill: (skillKey: string) => void
}

/** The abilities that give a trait, as small pictures that open the ability above. */
function TraitSkills({
  hero,
  standing,
  onOpenSkill,
}: { hero: HeroDetail; standing: TraitStanding } & Pick<BoardProps, "onOpenSkill">) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const kit = hero.content.skills?.skills ?? []
  const named = standing.skillKeys.flatMap((key) => kit.filter((skill: PublicSkill) => skill.skillKey === key))
  if (!named.length) return null
  return (
    <span className="wiki-trait-skills">
      {named.map((skill) => (
        <button
          key={skill.skillKey}
          type="button"
          aria-label={`${skillLabel(skill, locale)} · ${skill.name ?? ""}. ${text("Xem kỹ năng", "Open the ability")}`}
          onClick={() => onOpenSkill(skill.skillKey)}
        >
          <SkillIcon hero={hero} skill={skill} locale={locale} />
        </button>
      ))}
    </span>
  )
}

function Place({ standing }: { standing: TraitStanding }) {
  const text = useWikiText()
  if (standing.rank == null)
    return (
      <span className="wiki-trait-place" title={text("Chưa xếp hạng", "Not ranked yet")}>
        <strong>–</strong>
        <small>/{standing.of}</small>
      </span>
    )
  return (
    <span className="wiki-trait-place">
      <strong>#{standing.rank}</strong>
      <small>/{standing.of}</small>
    </span>
  )
}

/** The three traits the hero ranks highest at as medals, the others as small tiles under them. */
function MedalBoard({ hero, standings, onOpenSkill }: BoardProps) {
  const text = useWikiText()
  const top = standings.filter((standing) => standing.rank != null).slice(0, 3)
  const rest = standings.filter((standing) => !top.includes(standing))
  return (
    <div className="wiki-trait-board" data-look="medal">
      <ol className="wiki-trait-medals">
        {top.map((standing) => {
          const info = heroTraitInfo(standing.code)!
          const Icon = TRAIT_GROUP_ICONS[standing.group]
          return (
            <li key={standing.code} data-group={standing.group}>
              <TraitRanking code={standing.code} heroId={hero.id} of={standing.of}>
                <button type="button" className="wiki-trait-medal">
                  <span className="wiki-trait-medal-badge">
                    {medalOf(standing.rank!) ? (
                      <RankBadge place={standing.rank!} size={56} />
                    ) : (
                      <span className="wiki-trait-medal-socket">{standing.rank}</span>
                    )}
                  </span>
                  <span className="wiki-trait-medal-name">
                    <Icon size={16} />
                    {text(info.shortVi, info.shortEn)}
                  </span>
                  <span className="wiki-trait-medal-of">
                    {text(`trong ${standing.of} tướng`, `of ${standing.of} heroes`)}
                  </span>
                  <TraitTier tier={standing.tier} label={text("Mức", "Strength")} className="wiki-trait-medal-tier" />
                </button>
              </TraitRanking>
              <TraitSkills hero={hero} standing={standing} onOpenSkill={onOpenSkill} />
            </li>
          )
        })}
      </ol>
      {!!rest.length && (
        <ul className="wiki-trait-tiles">
          {rest.map((standing) => {
            const info = heroTraitInfo(standing.code)!
            const Icon = TRAIT_GROUP_ICONS[standing.group]
            return (
              <li key={standing.code} data-group={standing.group}>
                <TraitRanking code={standing.code} heroId={hero.id} of={standing.of}>
                  <button type="button" className="wiki-trait-tile">
                    <Icon size={16} />
                    <span className="wiki-trait-tile-name">{text(info.shortVi, info.shortEn)}</span>
                    <Place standing={standing} />
                  </button>
                </TraitRanking>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** One row per trait, best first: a track of every hero that has it, with a mark where this hero stands. */
function LadderBoard({ hero, standings, onOpenSkill }: BoardProps) {
  const text = useWikiText()
  return (
    <ul className="wiki-trait-board" data-look="ladder">
      {standings.map((standing) => {
        const info = heroTraitInfo(standing.code)!
        const Icon = TRAIT_GROUP_ICONS[standing.group]
        const at = standing.rank == null ? null : standing.of > 1 ? (standing.rank - 1) / (standing.of - 1) : 0
        return (
          <li key={standing.code} data-group={standing.group} data-top={at != null && at <= 0.1 ? "" : undefined}>
            <TraitRanking code={standing.code} heroId={hero.id} of={standing.of}>
              <button type="button" className="wiki-trait-row">
                <span className="wiki-trait-row-name">
                  <Icon size={16} />
                  {text(info.shortVi, info.shortEn)}
                </span>
                <span className="wiki-trait-row-track" aria-hidden="true">
                  {at != null && <i style={{ left: `${at * 100}%` }} />}
                </span>
                <Place standing={standing} />
              </button>
            </TraitRanking>
            <TraitSkills hero={hero} standing={standing} onOpenSkill={onOpenSkill} />
          </li>
        )
      })}
    </ul>
  )
}

/** The hero's kit traits gathered from its abilities, each with where the hero stands among the heroes sharing it. */
export function HeroTraitBoard({ look, ...props }: BoardProps & { look: TraitBoardLook }) {
  if (!props.standings.length) return null
  return look === "ladder" ? <LadderBoard {...props} /> : <MedalBoard {...props} />
}
