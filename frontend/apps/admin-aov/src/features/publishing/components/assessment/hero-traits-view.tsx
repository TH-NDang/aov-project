import type { CSSProperties } from "react"
import { heroTraitGroupIcons } from "@aov/ui/components/hero-trait-icons"
import { HERO_TRAIT_GROUPS, heroTraitInfo, traitSkillNotes, type HeroTraitInfo } from "@aov/ui/lib/hero-traits"
import { pickTranslation } from "@aov/ui/lib/translation-fallback"
import type { Skill, Trait } from "@/lib/hero-types"
import { selectSkillTranslation, skillLabel } from "../../model/skills/hero-skills"
import { SkillArtwork } from "../skills/skill-artwork"
import { traitGroupColor } from "../skills/skill-trait-tags"

/**
 * The hero's confirmed traits by group, as on the Wiki: each group a small panel in its colour, each trait with the
 * skills that give it and what the editor noted about each one. A skill opens in the skills section; the part of the
 * note that names no skill, such as what the kit spends instead of mana, stays under the trait.
 */
export function HeroTraitsView({
  traits,
  skills,
  locale,
  heroId,
  waiting,
  onOpenSkill,
}: {
  traits: readonly Trait[]
  skills: readonly Skill[]
  locale: string
  heroId?: string
  /** Traits the skill text suggests that no editor has confirmed yet. */
  waiting: number
  onOpenSkill?: (skillKey: string) => void
}) {
  if (!traits.length)
    return (
      <p className="type-body text-muted-foreground">
        {!skills.length
          ? "Thêm kỹ năng trước, đặc điểm được đánh dấu theo kỹ năng."
          : waiting
            ? `Chưa đánh dấu đặc điểm nào. Mô tả kỹ năng gợi ý ${waiting} đặc điểm để xem lại.`
            : "Chưa đánh dấu đặc điểm nào."}
      </p>
    )
  const known = traits.flatMap((trait) => {
    const info = heroTraitInfo(trait.code)
    return info ? [{ trait, info }] : []
  })
  return (
    <div className="grid items-start gap-3 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-3">
      {HERO_TRAIT_GROUPS.map((group) => {
        const rows = known.filter((row) => row.info.group === group.key)
        if (!rows.length) return null
        const Icon = heroTraitGroupIcons[group.key]
        return (
          <section
            key={group.key}
            aria-label={group.vi}
            data-trait-group={group.key}
            style={{ "--trait": traitGroupColor(group.key) } as CSSProperties}
            className="min-w-0 rounded-xl border border-t-2 border-t-(--trait) bg-[linear-gradient(180deg,color-mix(in_srgb,var(--trait)_9%,transparent),transparent_3.5rem)] px-3 pt-2.5 pb-1"
          >
            <h3 className="type-label flex items-center gap-1.5 tracking-wide text-muted-foreground uppercase">
              <Icon size={16} className="shrink-0 text-(--trait)" />
              {group.vi}
            </h3>
            <ul className="divide-y">
              {rows.map(({ trait, info }) => (
                <TraitRow
                  key={trait.code}
                  trait={trait}
                  info={info}
                  skills={skills}
                  locale={locale}
                  heroId={heroId}
                  onOpenSkill={onOpenSkill}
                />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

/** One trait: its name, the skills that give it with the editor's note on each, and the rest of the note. */
function TraitRow({
  trait,
  info,
  skills,
  locale,
  heroId,
  onOpenSkill,
}: {
  trait: Trait
  info: HeroTraitInfo
  skills: readonly Skill[]
  locale: string
  heroId?: string
  onOpenSkill?: (skillKey: string) => void
}) {
  const given = skills.filter((skill) => trait.skillKeys.includes(skill.skillKey))
  const named = given.map((skill) => ({ skillKey: skill.skillKey, name: selectSkillTranslation(skill, locale)?.name }))
  const notes = traitSkillNotes(pickTranslation(trait.translations, locale)?.detail, named)
  // An enhanced version or a further cast carries its skill's place and name: the skill is listed once.
  const seen = new Set<string>()
  const shown = given.filter((skill, index) => {
    const key = `${skillLabel(skill)}\u0000${named[index]?.name ?? skill.skillKey}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return (
    <li className="min-w-0 space-y-1.5 py-2.5">
      <p className="text-sm leading-5 font-semibold" title={info.shortVi === info.vi ? undefined : info.shortVi}>
        {info.vi}
      </p>
      {shown.length > 0 && (
        <ul aria-label="Chiêu cho đặc điểm" className="flex flex-wrap gap-1.5">
          {shown.map((skill) => {
            const name = selectSkillTranslation(skill, locale)?.name || skillLabel(skill)
            const note = notes.skills.find((entry) => entry.skillKey === skill.skillKey)?.note
            const content = (
              <>
                <SkillArtwork skill={skill} heroId={heroId} className="size-5" />
                <span className="font-medium text-foreground">
                  {skillLabel(skill)}
                  <span className="sr-only"> · {name}</span>
                </span>
                {note && <span className="min-w-0 truncate">{note}</span>}
              </>
            )
            const chip =
              "inline-flex max-w-full min-h-7 items-center gap-1.5 rounded-md bg-muted/50 py-0.5 pr-2 pl-0.5 text-xs text-muted-foreground"
            return (
              <li key={skill.skillKey} className="min-w-0 max-w-full">
                {onOpenSkill ? (
                  <button
                    type="button"
                    title={`Xem ${name}`}
                    className={`${chip} outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring`}
                    onClick={() => onOpenSkill(skill.skillKey)}
                  >
                    {content}
                  </button>
                ) : (
                  <span title={name} className={chip}>
                    {content}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {notes.rest && <p className="type-meta">{notes.rest}</p>}
    </li>
  )
}
