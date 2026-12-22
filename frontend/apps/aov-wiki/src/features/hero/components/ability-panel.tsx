import { useState } from "react"
import { skillCooldownRange, skillCooldownRanks, skillFormName } from "@aov/ui/lib/skill-kit"
import { skillSlot } from "@aov/ui/lib/skill-rank-values"
import { FeedbackDialog } from "../../../components/feedback-dialog"
import { SkillIcon } from "../../../components/hero-skill-icon"
import { WikiTip } from "../../../components/wiki-tip"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { takesReduction } from "../../../lib/cooldown-reduction"
import { localizedFormName, localizedSkillCost, localizedStateName } from "../model/hero-skill-labels"
import {
  entryFace,
  formKeyOf,
  heroForms,
  kitEntries,
  levelTable,
  showsUpgrades,
  type KitEntry,
} from "@aov/ui/lib/skill-variants"
import type { Handbook } from "./hero-handbook"
import { SkillFormBar } from "./skill-form-bar"
import { SkillCooldown } from "./skill-cooldown"
import { SkillRankTable } from "./skill-rank-table"
import { skillLabel } from "./skill-slot-label"
import { SkillStateToggle } from "@aov/ui/components/skill-kit"
import { SkillSummary, hasSkillSummary } from "./skill-summary"
import { SkillTraitTags } from "./skill-trait-tags"
import { SkillUpgradeCard } from "./skill-upgrade-card"
import { VariantKindMark, kindValue, useVariantKindName } from "./skill-variant-kind"
import { useHeroTraits } from "./use-hero-traits"
import "./ability-panel.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const sourceOf = (skill: PublicSkill) =>
  skill.effects?.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata ?? undefined

/** A skill's one cooldown as its source lists it, for a skill without a cooldown at each rank. */
function listedCooldown(skill: PublicSkill): number | null {
  const value = sourceOf(skill)?.cooldown?.value
  return value != null && value !== "" && Number.isFinite(Number(value)) ? Number(value) : null
}

/**
 * One ability written out: its cooldown and cost, its traits, its text and its numbers, with its enhanced version or
 * further cast beside it. On a wide page the card stands under the chosen tab, which already shows the picture, the
 * slot and the name, so it says none of them again; a phone's tabs have no names, so the card opens with the name.
 */
function AbilityReading({
  hero,
  handbook,
  entry,
  shown,
  active,
  named,
}: {
  hero: HeroDetail
  handbook: Handbook
  entry?: KitEntry<PublicSkill>
  shown: PublicSkill
  active: PublicSkill
  /** The whole kit written out has no tabs above it, so every ability carries its picture, slot and name. */
  named: boolean
}) {
  const { locale, text, skills, rich, profile } = handbook
  // A state only swaps the picture; it starts from the normal one.
  const [state, setState] = useState<number | null>(null)
  const traits = useHeroTraits(hero)
  const source = sourceOf(shown)
  const table = levelTable(shown)
  const stateIcons = shown.stateIcons ?? []
  const cooldownRanks = skillCooldownRanks(shown)
  const oneCooldown = listedCooldown(shown)
  // A skill of the kit with a cooldown in numbers lets the reader try cooldown reduction on it; a passive does not.
  const reducible =
    takesReduction(shown.kind, skillSlot(shown)) &&
    (cooldownRanks ?? (oneCooldown == null ? [] : [oneCooldown])).some((value) => value > 0)
  const cooldownRange = skillCooldownRange(shown)
  // The cooldown from the first to the last rank says more than the first rank alone.
  const listedCooldownText = cooldownRange
    ? `${text("Hồi chiêu", "Cooldown")}: ${cooldownRange}`
    : source?.cooldown?.display && localizedSkillCost(source.cooldown.display, locale)
  const chip = (value: unknown) => (typeof value === "string" && value.trim() ? <span>{rich(value)}</span> : null)
  const formName =
    entry && entry.skills.length > 1
      ? localizedFormName(
          skillFormName(shown, (n) => text(`Biến thể ${n}`, `Form ${n}`)),
          locale,
        )
      : ""
  const others = entry && showsUpgrades(entry) ? entry.skills.slice(1) : []
  // The picture is worth repeating when a state swaps it.
  const pictured = named || stateIcons.length > 0
  return (
    <article
      className="wiki-skill-read"
      data-named={named || undefined}
      data-pictured={pictured || undefined}
      aria-label={shown.name ?? skillLabel(shown, locale)}
    >
      {pictured && (
        <span className="wiki-skill-title-icon">
          <SkillIcon
            hero={hero}
            skill={shown}
            locale={locale}
            stateAssetId={state === null ? null : stateIcons[state]?.assetId}
          />
        </span>
      )}
      <div className="wiki-skill-pair">
        <div className="wiki-skill-base">
          <FeedbackDialog
            place="corner"
            target={[profile?.name ?? hero.code, skillLabel(shown, locale), shown.name]}
            identity={`${hero.code}/${shown.skillKey}`}
            revision={hero.revisionId}
            fields={[
              { label: text("Mô tả chiêu", "Ability description"), value: shown.description ?? "" },
              ...(hasSkillSummary(shown.summary)
                ? [{ label: text("Tóm tắt chiêu", "Ability summary"), value: shown.summary }]
                : []),
              { label: text("Tên kỹ năng", "Ability name"), value: shown.name ?? "" },
              ...table.rows.map((row) => ({ label: row.label, value: row.values.join(" / ") })),
            ]}
          />
          <h3>
            {named && <small>{skillLabel(shown, locale)}</small>}
            {shown.name}
          </h3>
          <div className="wiki-skill-facts">
            {formName && <MetaFacts look="chips" facts={[{ key: "form", value: formName }]} />}
            <div className="wiki-skill-meta">
              {chip(source?.tags)}
              {reducible ? (
                <SkillCooldown
                  key={shown.skillKey}
                  ranks={cooldownRanks}
                  cooldown={oneCooldown}
                  listed={listedCooldownText ? rich(listedCooldownText) : null}
                />
              ) : (
                chip(listedCooldownText)
              )}
              {chip(source?.energyCost?.display && localizedSkillCost(source.energyCost.display, locale))}
            </div>
            <SkillTraitTags heroId={hero.id} skill={shown} kit={skills} traits={traits} />
          </div>
          <SkillStateToggle
            states={stateIcons.map((icon) => localizedStateName(icon.label, locale))}
            value={state}
            onChange={setState}
            normalLabel={text("Thường", "Normal")}
            label={text("Trạng thái của chiêu", "Ability state")}
            unnamed={text("Chưa đặt tên", "Unnamed")}
          />
          <SkillSummary summary={shown.summary} locale={locale} render={rich} labelDescription={!!shown.description} />
          {shown.description ? (
            <div className="wiki-skill-prose">{rich(shown.description)}</div>
          ) : (
            <p>{text("Chưa có mô tả được công bố.", "No description has been published.")}</p>
          )}
          <SkillRankTable table={table} rich={rich} />
        </div>
        {others.length > 0 && (
          <div className="wiki-skill-upgrades">
            {others.map((skill) => (
              <SkillUpgradeCard
                key={skill.skillKey}
                hero={hero}
                base={shown}
                skill={skill}
                kind={entry!.kind}
                kit={skills}
                traits={traits}
                focused={skill.skillKey === active.skillKey}
                rich={rich}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  )
}

/**
 * The hero's forms, the kit and the chosen ability. Forms switch the whole kit at once, as in the game; an enhanced
 * version or a further cast is not switched to but shown as a card under the ability it varies, so both stay in view.
 * Read whole, the tabs give way to every ability of the form written out one under another.
 */
export function AbilityPanel({ hero, handbook, whole }: { hero: HeroDetail; handbook: Handbook; whole: boolean }) {
  const { locale, text, skills, active, version, selectSkill, rich } = handbook
  const kindName = useVariantKindName()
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
  if (!active)
    return (
      <p>
        {text("Chưa có kỹ năng được công bố tại phiên bản này.", "No abilities have been published for this version.")}
      </p>
    )
  const shown = entry && showsUpgrades(entry) ? entry.skills[0]! : active
  const read = whole ? entries.map(written) : [shown]
  const inView = new Set(
    (whole ? entries : entries.filter((candidate) => candidate === entry)).flatMap((candidate) =>
      showsUpgrades(candidate) ? candidate.skills : [written(candidate)],
    ),
  )
  return (
    <>
      <SkillFormBar hero={hero} forms={forms} value={form} onChange={chooseForm} rich={rich} />
      {whole ? (
        <div className="wiki-skill-whole">
          {entries.map((candidate) => (
            <AbilityReading
              key={written(candidate).skillKey}
              hero={hero}
              handbook={handbook}
              entry={candidate}
              shown={written(candidate)}
              active={active}
              named
            />
          ))}
        </div>
      ) : (
        <>
          <div
            className="wiki-skill-options"
            data-many={entries.length >= 5 ? "" : undefined}
            role="group"
            aria-labelledby="wiki-kit-title"
          >
            {entries.map((candidate) => {
              const chosen = candidate === entry
              const skill = face(candidate)
              const changed = candidate.skills.some((member) => version.changedSkills.has(member.skillKey))
              const extra = showsUpgrades(candidate) ? candidate.skills[1] : undefined
              return (
                <button
                  type="button"
                  key={candidate.key}
                  aria-label={[
                    skillLabel(skill, locale),
                    skill.name || "",
                    extra && kindName(candidate.kind),
                    changed && text("có thay đổi", "changed"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  aria-pressed={chosen}
                  onClick={() => selectSkill(skill.skillKey)}
                >
                  <span className="wiki-skill-option-art">
                    <SkillIcon hero={hero} skill={skill} locale={locale} className="wiki-skill-option-icon" />
                    {extra && (
                      <span
                        className="wiki-skill-option-extra"
                        data-kind={kindValue(candidate.kind)}
                        aria-hidden="true"
                      >
                        <VariantKindMark kind={candidate.kind} />
                      </span>
                    )}
                  </span>
                  <span>
                    <small>{skillLabel(skill, locale)}</small>
                    <strong>{skill.name || text("Chưa rõ tên", "Unnamed ability")}</strong>
                  </span>
                  {changed && (
                    <WikiTip title={text("Đổi ở bản đang xem", "Changed in this version")}>
                      <i className="wiki-skill-changed" aria-hidden="true" />
                    </WikiTip>
                  )}
                </button>
              )
            })}
          </div>
          <AbilityReading
            key={shown.skillKey}
            hero={hero}
            handbook={handbook}
            entry={entry}
            shown={shown}
            active={active}
            named={false}
          />
        </>
      )}
      {/* The other abilities stay in the page like closed tabs, so a reader of the markup finds the whole kit and not
          only the abilities on screen. */}
      <div hidden>
        {skills
          .filter((skill) => !read.includes(skill) && !inView.has(skill) && skill.description)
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
