import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { useCallback, useState, type ReactNode } from "react"
import { Link } from "react-router"
import { SkillIcon } from "../../components/hero-skill-icon"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { HeroDetail } from "../../lib/hero-api"
import { localizedFormName } from "../../lib/hero-skill-labels"
import { newHeroKit } from "../../lib/new-hero-kit"
import { changeSkillLabel } from "../../lib/wiki-change-format"
import { NewHero, NewHeroTraits } from "./new-hero"
import "./new-hero-glance.css"

/** The names of a hero's forms while there is room for them, and how many there are past two. */
function useFormNames() {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return (names: readonly string[]) => {
    if (names.length > 2) return text(`${names.length} dạng`, `${names.length} forms`)
    const [first, second] = names.map((name) => localizedFormName(name, locale))
    return (
      <>
        {first}
        <WikiIcon name="swap" size={16} />
        {second}
      </>
    )
  }
}

/**
 * A hero a patch brings in, on a phone: what it is and the pictures of its kit on the card, the pictures of two forms
 * one behind the other. A press opens the whole of it in a drawer, at the skill that was pressed.
 */
export function NewHeroGlance({
  hero,
  name,
  page,
  pathOf,
  children,
}: {
  hero: HeroDetail
  name: string
  page?: string
  pathOf?: (skillKey: string) => string
  /** What the card leaves for the drawer to say first, as the developers' reason. */
  children?: ReactNode
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const formNames = useFormNames()
  const { forms, slots } = newHeroKit(hero.content.skills?.skills ?? [])
  const [open, setOpen] = useState(false)
  const [start, setStart] = useState<string | null>(null)
  const show = (slot: string | null) => {
    setStart(slot)
    setOpen(true)
  }
  const arrive = useCallback(
    (sheet: HTMLDivElement | null) => {
      const slot = start && sheet?.querySelector(`[data-kit-slot="${CSS.escape(start)}"]`)
      if (!sheet || !slot) return
      const bar = sheet.querySelector(".wiki-new-hero-bar")?.getBoundingClientRect().height ?? 0
      sheet.scrollTop += slot.getBoundingClientRect().top - sheet.getBoundingClientRect().top - bar
    },
    [start],
  )
  return (
    <div className="wiki-new-hero-glance">
      <NewHeroTraits hero={hero} brief />
      <div className="wiki-new-hero-peek">
        <ul>
          {slots.map(({ key, faces }) => {
            const label = changeSkillLabel(faces[0]!.skillKey, locale)
            const names = faces.map((skill) => skill.name).join(", ")
            return (
              <li key={key}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={label ? `${label}: ${names}` : names}
                  onClick={() => show(key)}
                >
                  <span className="wiki-new-hero-coins">
                    {faces.slice(0, 2).map((skill) => (
                      <span key={skill.skillKey}>
                        <SkillIcon hero={hero} skill={skill} locale={locale} />
                      </span>
                    ))}
                  </span>
                  <small>{label}</small>
                </button>
              </li>
            )
          })}
        </ul>
        <button type="button" className="wiki-new-hero-all" aria-haspopup="dialog" onClick={() => show(null)}>
          <span>{forms.length > 0 ? formNames(forms.map((form) => form.name)) : text("Bộ chiêu", "Abilities")}</span>
          <b>
            {text("Xem đầy đủ", "See all")}
            <WikiIcon name="chevronRight" size={16} />
          </b>
        </button>
      </div>
      <PublicDrawer open={open} onOpenChange={setOpen}>
        <PublicDrawerContent className="wiki-new-hero-drawer" title={name} aria-describedby={undefined}>
          <div ref={arrive} className="wiki-new-hero-sheet">
            {children}
            <NewHero hero={hero} pathOf={pathOf} />
          </div>
          {page && (
            <Link className="wiki-new-hero-way" to={page}>
              {text("Trang tướng", "Hero page")}
              <WikiIcon name="arrow" size={16} />
            </Link>
          )}
        </PublicDrawerContent>
      </PublicDrawer>
    </div>
  )
}
