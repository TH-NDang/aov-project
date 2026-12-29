import { useState, type ReactNode } from "react"
import { SkillText } from "@aov/ui/components/skill-text"
import type { SkillVariantKind } from "@aov/ui/lib/skill-kit"
import type { Skill, Trait } from "@/lib/hero-types"
import { AdminEntityText } from "../../../terminology/catalog"
import { skillLabel } from "../../model/skills/hero-skills"
import { translatedText, sectionTextFields, type TranslationTarget } from "../../model/hero-translation-model"
import { SkillSourceBadges, SkillSourceDetails } from "../import/hero-source-details"
import { HeroTranslationNotice } from "../workspace/hero-translation-notice"
import { SkillArtwork } from "./skill-artwork"
import { conditionLabel } from "./skill-condition-field"
import { SkillStateSwitch, ownStateOf, skillInState, stateIconsOf } from "./skill-state-icons"
import { SkillSummaryText } from "./skill-summary-field"
import { SkillTraitTags } from "./skill-trait-tags"
import { VariantCondition } from "./skill-variant-kind"

/**
 * One skill as readers see it on the Wiki, in the order the Wiki shows it: its place in the kit and its name, the cost
 * and the game's tags, the traits it gives, then the summary, the text and the numbers at each rank. `variant` names
 * the variant beside its place, such as a form or the base version. With `editor` the editor stands in for all of it.
 */
export function SkillDetail({
  skill,
  kit,
  traits,
  locale,
  heroId,
  variant,
  kind = null,
  showCondition = true,
  states,
  editor,
  onTranslate,
}: {
  skill: Skill
  /** Every skill of the hero, to read the trait notes that name them. */
  kit: readonly Skill[]
  traits?: readonly Trait[]
  locale: string
  heroId?: string
  variant?: string
  /** The kind of the slot's variants, which names the condition line. */
  kind?: SkillVariantKind | null
  /** Off where the line is shown elsewhere, such as a form's under the form bar. */
  showCondition?: boolean
  states?: ReactNode
  editor?: ReactNode
  onTranslate?: (target: TranslationTarget) => void
}) {
  const text = translatedText(skill.translations, locale, sectionTextFields.SKILLS)
  // A state only swaps the picture; the text below stays the skill's own.
  const [state, setState] = useState<number | null>(null)
  const icons = stateIconsOf(skill)
  const stateTexts = icons[state ?? ownStateOf(icons)]?.translations ?? []
  const stateText = stateTexts.find((row) => row.locale === locale) ?? stateTexts.find((row) => row.locale === "vi-VN")
  if (editor)
    return (
      <>
        {states}
        {editor}
      </>
    )
  const name = text?.name || skillLabel(skill)
  return (
    <>
      <header className="flex flex-wrap items-start gap-3">
        <SkillArtwork skill={skillInState(skill, state)} heroId={heroId} className="size-12" preview />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="type-meta">
            {skillLabel(skill)}
            {variant && ` (${variant})`}
          </p>
          <h4 className="type-section-title break-words">{name}</h4>
        </div>
        <HeroTranslationNotice
          rows={skill.translations}
          locale={locale}
          fields={sectionTextFields.SKILLS}
          section="SKILLS"
          entryKey={skill.skillKey}
          onTranslate={onTranslate}
        />
        {/* The form switch sits with the name it changes; on a narrow panel it takes its own line. */}
        {states && <div className="basis-full">{states}</div>}
      </header>
      <div className="flex flex-wrap items-center gap-1.5 text-xs empty:hidden">
        <SkillSourceBadges skill={skill} />
      </div>
      <SkillTraitTags skill={skill} kit={kit} traits={traits} locale={locale} />
      <SkillStateSwitch skill={skill} state={state} onState={setState} />
      {stateText?.condition && (
        <p className="type-meta">
          Khi nào đổi: <AdminEntityText text={stateText.condition} />
        </p>
      )}
      {stateText?.effect && <p className="type-body whitespace-pre-line">{stateText.effect}</p>}
      {showCondition && text?.condition && (
        <VariantCondition kind={kind} lead={conditionLabel(kind)}>
          <AdminEntityText text={text.condition} />
        </VariantCondition>
      )}
      {text?.summary && <SkillSummaryText text={text.summary} />}
      {text?.description ? (
        <div className="space-y-1">
          {/* Named only beside a summary, to tell the two texts apart. */}
          {text.summary && <p className="type-label text-muted-foreground">Mô tả đầy đủ</p>}
          <SkillText
            className="type-body break-words leading-6 [overflow-wrap:anywhere]"
            text={text.description}
            kind={skill.kind}
            rich={(value) => <AdminEntityText text={value} />}
          />
        </div>
      ) : (
        <p className="rounded-lg bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
          Chưa có mô tả kỹ năng{text ? ` bằng ${text.locale}` : ` bằng ${locale}`}.
        </p>
      )}
      <SkillSourceDetails skill={skill} locale={locale} collapseSources showBadges={false} />
    </>
  )
}
