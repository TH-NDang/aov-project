import { Link } from "react-router"
import { HeroGlyph } from "../../components/hero-glyph"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { HERO_ROLES } from "../../lib/hero-classifications"
import type { FormSwitchEntry } from "../../lib/hero-form-index"
import { useJump } from "./use-patch-place"
import "./patch-form-switch.css"

/**
 * The forms of a hero in a patch's notes (ADR-024), side by side under a form's card so readers can go from one form to
 * another: each with its own picture and label, the card's own form marked. A form this patch also changed opens its
 * card on the page; any other opens its place on the hero's page.
 */
export function PatchFormSwitch({
  forms,
  current,
  cards,
}: {
  forms: readonly FormSwitchEntry[]
  /** The form the card is about; none on the card of the part every form shares. */
  current?: string
  /** The card of each form this patch changed, by the form's id. */
  cards: ReadonlyMap<string, string>
}) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const jump = useJump()
  if (!forms.length || (forms.length === 1 && forms[0]?.id === current)) return null
  return (
    <nav className="wiki-patch-forms" aria-label={text("Các dạng", "Forms")}>
      {forms.map((form) => {
        const glyph = HERO_ROLES.find((option) => option.value === form.role)?.glyph
        const body = (
          <>
            <span className="wiki-patch-forms-face" aria-hidden="true">
              {form.image ? <WikiImage frameWidth={64} src={form.image} alt="" /> : glyph && <HeroGlyph name={glyph} />}
            </span>
            {form.label}
          </>
        )
        const card = cards.get(form.id)
        if (form.id === current)
          return (
            <span key={form.id} className="wiki-patch-forms-item" aria-current="true">
              {body}
            </span>
          )
        return card ? (
          <a key={form.id} className="wiki-patch-forms-item" href={`#${card}`} onClick={(event) => jump(event, card)}>
            {body}
          </a>
        ) : (
          <Link key={form.id} className="wiki-patch-forms-item" to={href(form.path)}>
            {body}
          </Link>
        )
      })}
    </nav>
  )
}
