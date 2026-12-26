import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { RichTextNodes } from "@aov/ui/components/rich-text-nodes"
import { SkillText } from "@aov/ui/components/skill-text"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { createEntityIndex, parseRichText } from "@aov/ui/lib/entity-rich-text"
import { heroRatingRows } from "@aov/ui/lib/hero-rating-scale"
import { useState, type CSSProperties } from "react"
import { Link } from "react-router"
import { HeroGlyph } from "../../components/hero-glyph"
import { SkillIcon } from "../../components/hero-skill-icon"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { HeroDetail, PublicSkill } from "../../lib/hero-api"
import { HERO_POSITIONS, HERO_ROLES, localizedHeroOptions } from "../../lib/hero-classifications"
import { localizedFormName } from "../../lib/hero-skill-labels"
import { kitCooldown, kitWords, newHeroKit, type KitForm } from "../../lib/new-hero-kit"
import { changeSkillLabel } from "../../lib/wiki-change-format"
import "./new-hero.css"

/** The kit is read as plain words: the hero's page is where the names in it open their cards. */
const NO_ENTITIES = createEntityIndex([], "vi-VN", "vi-VN")

function Words({ value }: { value: string }) {
  const { locale } = useWikiContext()
  return (
    <RichTextNodes
      nodes={parseRichText(value, NO_ENTITIES, { autoRecognize: false })}
      locale={locale}
      renderReference={(node) => node.label}
    />
  )
}

/** What kind of hero it is: its roles and lanes, then the four ratings of the game. */
function Traits({ hero }: { hero: HeroDetail }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const { profile, overviewRatings } = hero.content
  const traits = [
    ...localizedHeroOptions(HERO_ROLES, locale).filter(({ value }) => profile?.roles?.includes(value)),
    ...localizedHeroOptions(HERO_POSITIONS, locale).filter(({ value }) => profile?.positions?.includes(value)),
  ]
  const ratings = overviewRatings ? heroRatingRows(overviewRatings) : []
  return (
    <div className="wiki-new-hero-traits">
      {traits.length > 0 && (
        <ul>
          {traits.map(({ value, label, glyph }) => (
            <li key={`${glyph}-${value}`}>
              <HeroGlyph name={glyph} />
              {label}
            </li>
          ))}
        </ul>
      )}
      {ratings.some(({ value }) => value != null) && (
        <dl>
          {ratings.map(({ key, vi, en, icon, value, maximum }) => {
            const label = text(vi, en)
            const Icon = gameplayIcons[icon]
            return (
              value != null && (
                <WikiTip key={key} title={label} line={`${value.toLocaleString(locale)}/${maximum}`}>
                  <div>
                    <dt>
                      <Icon size={15} />
                      {label}
                    </dt>
                    <dd
                      role="meter"
                      aria-label={label}
                      aria-valuemin={0}
                      aria-valuemax={maximum}
                      aria-valuenow={value}
                      style={{ "--rating": value / maximum, "--steps": maximum } as CSSProperties}
                    />
                  </div>
                </WikiTip>
              )
            )
          })}
        </dl>
      )}
    </div>
  )
}

/** One skill: its picture, its slot when nothing beside it says so, its name, its cooldown and what it does. */
function Skill({
  hero,
  skill,
  label,
  pathOf,
}: {
  hero: HeroDetail
  skill: PublicSkill
  label?: string | null
  pathOf?: (skillKey: string) => string
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const cooldown = kitCooldown(skill)
  return (
    <div className="wiki-new-hero-skill">
      <span className="wiki-new-hero-icon">
        <SkillIcon hero={hero} skill={skill} locale={locale} />
      </span>
      <div className="wiki-new-hero-skill-head">
        {label && <small>{label}</small>}
        <h5>{pathOf ? <Link to={pathOf(skill.skillKey)}>{skill.name}</Link> : skill.name}</h5>
        {cooldown && (
          <span className="wiki-new-hero-cooldown">
            <WikiIcon name="clock" size={14} />
            <span className="sr-only">{text("Hồi chiêu", "Cooldown")}</span>
            {cooldown}
          </span>
        )}
      </div>
      <SkillText
        className="wiki-new-hero-words"
        text={kitWords(skill.description)}
        kind={skill.kind}
        rich={(value) => <Words value={value} />}
      />
    </div>
  )
}

/** How a hero gets into a form, under the form's name. */
function FormHead({ form }: { form: KitForm }) {
  const { locale } = useWikiContext()
  return (
    <div className="wiki-new-hero-form">
      <b>{localizedFormName(form.name, locale)}</b>
      {form.condition && <span>{kitWords(form.condition)}</span>}
    </div>
  )
}

/**
 * A hero a patch brings in, told on the spot: what kind of hero it is, how it is played and its whole kit going down a
 * line, slot by slot. Where the hero switches between two forms, a wide screen stands them on either side of the line,
 * so a slot reads across in both; a phone, and a hero of more forms, shows one form at a time.
 */
export function NewHero({ hero, pathOf }: { hero: HeroDetail; pathOf?: (skillKey: string) => string }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const { profile } = hero.content
  const { forms, slots } = newHeroKit(hero.content.skills?.skills ?? [])
  const [chosen, setChosen] = useState(0)
  const facing = wide && forms.length === 2
  return (
    <div className="wiki-new-hero">
      <Traits hero={hero} />
      {profile?.summary && (
        <p className="wiki-new-hero-play">
          <b>{text("Lối chơi", "Playstyle")}: </b>
          {kitWords(profile.summary)}
        </p>
      )}
      {facing && (
        <div className="wiki-new-hero-forms">
          {forms.map((form) => (
            <FormHead key={form.key} form={form} />
          ))}
        </div>
      )}
      {forms.length > 0 && !facing && (
        <>
          <div className="wiki-new-hero-switch" role="group" aria-label={text("Dạng của tướng", "Hero form")}>
            {forms.map((form, index) => (
              <button key={form.key} type="button" aria-pressed={index === chosen} onClick={() => setChosen(index)}>
                {localizedFormName(form.name, locale)}
              </button>
            ))}
          </div>
          {forms[chosen]?.condition && <p className="wiki-new-hero-enter">{kitWords(forms[chosen].condition)}</p>}
        </>
      )}
      <ol className="wiki-new-hero-kit" data-facing={facing || undefined}>
        {slots.map(({ key, faces, upgrades }) => {
          const label = changeSkillLabel(faces[0]!.skillKey, locale)
          const shown = facing ? faces : [faces[chosen] ?? faces[0]!]
          return (
            <li key={key} data-shared={(facing && faces.length === 1) || undefined}>
              {facing && <small className="wiki-new-hero-slot">{label}</small>}
              {shown.map((skill) => (
                <Skill
                  key={skill.skillKey}
                  hero={hero}
                  skill={skill}
                  label={facing ? undefined : label}
                  pathOf={pathOf}
                />
              ))}
              {upgrades.map((skill) => (
                <Skill
                  key={skill.skillKey}
                  hero={hero}
                  skill={skill}
                  label={skill.formKey && localizedFormName(skill.formKey, locale)}
                  pathOf={pathOf}
                />
              ))}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
