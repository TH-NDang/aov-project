import type { ReactNode } from "react"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { SkillIcon } from "../../../components/hero-skill-icon"
import { WikiIcon } from "../../../components/wiki-icon"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { localizedFormName } from "../model/hero-skill-labels"
import { formCondition, type HeroForm } from "@aov/ui/lib/skill-variants"
import { VariantCondition } from "./skill-variant-kind"
import "./skill-form-bar.css"

/**
 * The hero's forms as one switch above the kit, as in the game: choosing a form switches every ability that has one,
 * and the line under it says how the hero enters that form.
 */
export function SkillFormBar({
  hero,
  forms,
  value,
  onChange,
  rich,
}: {
  hero: HeroDetail
  forms: HeroForm<PublicSkill>[]
  value: string | null
  onChange: (form: string) => void
  rich: (value: string) => ReactNode
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  if (forms.length < 2) return null
  const chosen = forms.find((form) => form.key === value) ?? forms[0]!
  const condition = formCondition(chosen)
  return (
    <div className="wiki-skill-formbar">
      <div className="wiki-skill-formbar-plates" role="group" aria-label={text("Dạng của tướng", "Hero form")}>
        <span className="wiki-skill-formbar-mark" aria-hidden="true">
          <WikiIcon name="switch" size={16} weight="bold" />
          {text("Dạng", "Form")}
        </span>
        {forms.map((form) => (
          <button
            type="button"
            key={form.key}
            className="wiki-skill-formbar-plate"
            aria-pressed={form === chosen}
            onClick={() => onChange(form.key)}
          >
            <span className="wiki-skill-formbar-icon">
              <SkillIcon hero={hero} skill={form.skills[0]!} locale={locale} />
            </span>
            <span>{localizedFormName(form.name, locale)}</span>
          </button>
        ))}
      </div>
      {condition && (
        <VariantCondition kind="FORM" lead={text("Vào dạng", "Enter")}>
          {rich(condition)}
        </VariantCondition>
      )}
    </div>
  )
}
