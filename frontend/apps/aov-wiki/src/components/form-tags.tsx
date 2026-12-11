import type { FormLabel } from "../lib/hero-form-labels"
import { HERO_ROLES } from "../lib/hero-classifications"
import { HeroGlyph } from "./hero-glyph"
import { WikiImage } from "./wiki-image"
import "./form-tags.css"

/**
 * The forms of a hero a list speaks of (ADR-024), as small tags after the hero's name: each with the form's own head
 * picture, as the game tells its forms apart, and its label (Marksman, Mage…). A form without a picture yet shows its
 * class mark. Where the picture before the name is already the form's own, `pictures` is off. A hero without forms
 * gets none.
 */
export function FormTags({
  forms,
  pictures = true,
  className = "",
}: {
  forms: readonly FormLabel[]
  pictures?: boolean
  className?: string
}) {
  if (!forms.length) return null
  return (
    <span className={`wiki-form-tags ${className}`}>
      {forms.map((form) => {
        const face = pictures ? form.image : undefined
        const glyph = HERO_ROLES.find((option) => option.value === form.role)?.glyph
        return (
          <span key={form.formKey} className={face ? "wiki-form-tag wiki-form-tag--face" : "wiki-form-tag"}>
            {face ? (
              <span className="wiki-form-tag-face" aria-hidden="true">
                <WikiImage frameWidth={64} src={face} alt="" />
              </span>
            ) : (
              glyph && <HeroGlyph name={glyph} />
            )}
            {form.label}
          </span>
        )
      })}
    </span>
  )
}
