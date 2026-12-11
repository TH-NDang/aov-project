import type { FormLabel } from "../lib/hero-form-labels"
import { HERO_ROLES } from "../lib/hero-classifications"
import { HeroGlyph } from "./hero-glyph"
import "./form-tags.css"

/**
 * The forms of a hero a list speaks of (ADR-024), as small tags after the hero's name: each with its class mark, as the
 * game marks the form switch, and its label (Marksman, Mage…). A hero without forms gets none.
 */
export function FormTags({ forms, className = "" }: { forms: readonly FormLabel[]; className?: string }) {
  if (!forms.length) return null
  return (
    <span className={`wiki-form-tags ${className}`}>
      {forms.map((form) => {
        const glyph = HERO_ROLES.find((option) => option.value === form.role)?.glyph
        return (
          <span key={form.formKey} className="wiki-form-tag">
            {glyph && <HeroGlyph name={glyph} />}
            {form.label}
          </span>
        )
      })}
    </span>
  )
}
