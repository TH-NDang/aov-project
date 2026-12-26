import { useRef, useState } from "react"
import { useContentTop } from "@aov/ui/hooks/use-content-top"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { entryFace, formKeyOf, heroForms, kitEntries, showsUpgrades, type KitEntry } from "@aov/ui/lib/skill-variants"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { AbilityReading } from "./ability-reading"
import { SwipePanes } from "../../../components/swipe-panes"
import { AbilityTabs } from "./ability-tabs"
import type { Handbook } from "./hero-handbook"
import { SkillFormBar } from "./skill-form-bar"
import { skillLabel } from "./skill-slot-label"
import "./ability-panel.css"

/**
 * The hero's forms, the kit and the chosen ability. Forms switch the whole kit at once, as in the game; an enhanced
 * version or a further cast is not switched to but shown as a card under the ability it varies, so both stay in view.
 * Read whole, the tabs give way to every ability of the form written out one under another.
 */
export function AbilityPanel({ hero, handbook, whole }: { hero: HeroDetail; handbook: Handbook; whole: boolean }) {
  const { locale, text, skills, active, version, selectSkill, rich } = handbook
  const compact = usePageLayout() === "compact"
  const kit = useRef<HTMLDivElement>(null)
  const marker = useRef<HTMLElement>(null)
  const entries = kitEntries(skills)
  const forms = heroForms(entries)
  const entry = entries.find((candidate) => candidate.skills.some((skill) => skill.skillKey === active?.skillKey))
  // The form on screen: the chosen ability's own when it is a form, otherwise the reader's last choice.
  const [formChoice, setFormChoice] = useState<string | null>(null)
  const ownForm = entry?.kind === "FORM" && active ? formKeyOf(active) : null
  const form = ownForm ?? (forms.some((known) => known.key === formChoice) ? formChoice : (forms[0]?.key ?? null))
  const chooseForm = (key: string) => {
    setFormChoice(key)
    if (entry?.kind === "FORM") selectSkill(entryFace(entry, key).skillKey)
  }
  const face = (candidate: KitEntry<PublicSkill>) =>
    candidate === entry && candidate.kind === "FORM" && active ? active : entryFace(candidate, form)
  // An enhanced version or a recast is read beside the ability it varies, which is the one written out.
  const written = (candidate: KitEntry<PublicSkill>) =>
    showsUpgrades(candidate) ? candidate.skills[0]! : face(candidate)
  // A reader who went on to another ability from the middle of a long one starts it at its top.
  useContentTop(kit, entry?.key)
  if (!active)
    return (
      <p>
        {text("Chưa có kỹ năng được công bố tại phiên bản này.", "No abilities have been published for this version.")}
      </p>
    )
  const inView = new Set(
    (whole || compact ? entries : entries.filter((candidate) => candidate === entry)).flatMap((candidate) =>
      showsUpgrades(candidate) ? candidate.skills : [written(candidate)],
    ),
  )
  const readings = entries.map((candidate) => (
    <AbilityReading
      key={written(candidate).skillKey}
      hero={hero}
      handbook={handbook}
      entry={candidate}
      shown={written(candidate)}
      active={active}
      named={whole}
    />
  ))
  const chosen = Math.max(entry ? entries.indexOf(entry) : 0, 0)
  const swipes = compact && !whole
  return (
    <>
      <SkillFormBar hero={hero} forms={forms} value={form} onChange={chooseForm} rich={rich} />
      <div className="wiki-kit" ref={kit} data-whole={whole || undefined}>
        {!whole && (
          <AbilityTabs
            hero={hero}
            tabs={entries.map((candidate) => ({
              key: candidate.key,
              skill: face(candidate),
              extra: showsUpgrades(candidate) ? candidate.kind : null,
              changed: candidate.skills.some((member) => version.changedSkills.has(member.skillKey)),
            }))}
            chosen={chosen}
            marker={swipes ? marker : undefined}
            onChoose={(at) => selectSkill(face(entries[at]!).skillKey)}
          />
        )}
        {whole ? (
          readings
        ) : swipes ? (
          <SwipePanes
            chosen={chosen}
            marker={marker}
            onChoose={(at) => selectSkill(face(entries[at]!).skillKey)}
            panes={readings}
          />
        ) : (
          readings[chosen]
        )}
      </div>
      {/* On a wide page the other abilities stay in the page like closed tabs, so a reader of the markup finds the whole
          kit and not only the ability on screen. */}
      <div hidden>
        {skills
          .filter((skill) => !inView.has(skill) && skill.description)
          .map((skill) => (
            <section key={skill.skillKey}>
              <h3>{skill.name || skillLabel(skill, locale)}</h3>
              <div>{rich(skill.description ?? "")}</div>
            </section>
          ))}
      </div>
    </>
  )
}
