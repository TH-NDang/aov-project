import { useState } from "react"
import { skillCooldownRange, skillCooldownRanks, skillFormName } from "@aov/ui/lib/skill-kit"
import { skillSlot } from "@aov/ui/lib/skill-rank-values"
import { FeedbackDialog } from "../../../components/feedback-dialog"
import { SkillIcon } from "../../../components/hero-skill-icon"
import { WikiTip } from "../../../components/wiki-tip"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { cooldownReading, isSettled, rankCount, rankKind, settledRank } from "../../../lib/skill-settings"
import { useSkillSettings } from "../../../lib/use-skill-settings"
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
import { SkillRankTable } from "./skill-rank-table"
import { SkillSettingsPanel } from "./skill-settings-panel"
import { skillLabel } from "./skill-slot-label"
import { SkillStateToggle } from "@aov/ui/components/skill-kit"
import { SkillSummary, hasSkillSummary } from "./skill-summary"
import { SkillTraitTags } from "./skill-trait-tags"
import { SkillUpgradeCard } from "./skill-upgrade-card"
import { VariantKindMark, kindValue, useVariantKindName } from "./skill-variant-kind"
import { useHeroTraits } from "./use-hero-traits"
import "./ability-panel.css"

const sourceOf = (skill: PublicSkill) =>
  skill.effects?.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata ?? undefined

/** A skill's one cooldown as its source lists it, for a skill without a cooldown at each rank. */
function listedCooldown(skill: PublicSkill): number | null {
  const value = sourceOf(skill)?.cooldown?.value
  return value != null && value !== "" && Number.isFinite(Number(value)) ? Number(value) : null
}

/**
 * What the kit gives the reader to set: the most ranks of its normal skills and of its ultimate, and whether one of
 * them has a cooldown. The passive takes no points and is left out.
 */
function kitSettings(skills: readonly PublicSkill[]) {
  let normalRanks = 0
  let ultimateRanks = 0
  let cooldown = false
  for (const skill of skills) {
    const kind = rankKind(skill.kind, skillSlot(skill))
    if (!kind) continue
    const ranks = rankCount(levelTable(skill).columns)
    if (kind === "ultimate") ultimateRanks = Math.max(ultimateRanks, ranks)
    else normalRanks = Math.max(normalRanks, ranks)
    const one = listedCooldown(skill)
    cooldown ||= (skillCooldownRanks(skill) ?? (one == null ? [] : [one])).some((value) => value > 0)
  }
  return { normalRanks, ultimateRanks, cooldown }
}

/**
 * The hero's forms, the kit and the chosen ability. Forms switch the whole kit at once, as in the game; an enhanced
 * version or a further cast is not switched to but shown as a card under the ability it varies, so both stay in view.
 */
export function AbilityPanel({ hero, handbook }: { hero: HeroDetail; handbook: Handbook }) {
  const { locale, text, skills, active, version, selectSkill, rich, profile } = handbook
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
  const upgrades = showsUpgrades(entry)
  const shown = upgrades ? entry!.skills[0]! : active
  // A state only swaps the picture; it starts from the normal one whenever another skill is shown.
  const [chosenState, setChosenState] = useState<{ skillKey: string; index: number | null }>({
    skillKey: "",
    index: null,
  })
  const state = chosenState.skillKey === shown?.skillKey ? chosenState.index : null
  const traits = useHeroTraits(hero)
  // The reader's ranks and cooldown reduction, one setting for the whole kit; with none set it reads as the game
  // lists it.
  const [settings, setSettings] = useSkillSettings()
  if (!active || !shown)
    return (
      <p>
        {text("Chưa có kỹ năng được công bố tại phiên bản này.", "No abilities have been published for this version.")}
      </p>
    )
  const kit = kitSettings(skills)
  const rankOf = (skill: PublicSkill) =>
    settledRank(settings, rankCount(levelTable(skill).columns), rankKind(skill.kind, skillSlot(skill)))
  const reductionOf = (skill: PublicSkill) => (rankKind(skill.kind, skillSlot(skill)) == null ? 0 : settings.reduction)
  const kind = rankKind(shown.kind, skillSlot(shown))
  const source = sourceOf(shown)
  const table = levelTable(shown)
  const stateIcons = shown.stateIcons ?? []
  const cooldownRanks = skillCooldownRanks(shown)
  const oneCooldown = listedCooldown(shown)
  const hasCooldown = kind != null && (cooldownRanks ?? (oneCooldown == null ? [] : [oneCooldown])).some((v) => v > 0)
  const settledCooldown =
    kind != null && hasCooldown && isSettled(settings)
      ? cooldownReading(cooldownRanks, oneCooldown, settings, kind)
      : null
  const cooldownRange = skillCooldownRange(shown)
  const formName = (skill: PublicSkill) =>
    localizedFormName(
      skillFormName(skill, (n) => text(`Biến thể ${n}`, `Form ${n}`)),
      locale,
    )
  const others = upgrades ? entry!.skills.slice(1) : []
  return (
    <>
      <SkillFormBar hero={hero} forms={forms} value={form} onChange={chooseForm} rich={rich} />
      <div className="wiki-skill-options" role="group" aria-labelledby="wiki-kit-title">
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
                  <span className="wiki-skill-option-extra" data-kind={kindValue(candidate.kind)} aria-hidden="true">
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
      <SkillSettingsPanel {...kit} reading={kind} settings={settings} onChange={setSettings} />
      <article className="wiki-skill-read" aria-label={shown.name ?? skillLabel(shown, locale)}>
        <header className="wiki-edit-heading">
          <div className="wiki-skill-title">
            <span className="wiki-skill-title-icon">
              <SkillIcon
                hero={hero}
                skill={shown}
                locale={locale}
                stateAssetId={state === null ? null : stateIcons[state]?.assetId}
              />
            </span>
            <div>
              <span>
                {skillLabel(shown, locale)}
                {entry && entry.skills.length > 1 && formName(shown) ? ` · ${formName(shown)}` : ""}
              </span>
              <h3>{shown.name}</h3>
            </div>
          </div>
          <FeedbackDialog
            target={`${profile?.name ?? hero.code} · ${skillLabel(shown, locale)} · ${shown.name ?? ""}`}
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
        </header>
        <div className="wiki-skill-pair">
          <div className="wiki-skill-base">
            <div className="wiki-skill-meta">
              {/* The cooldown from the first to the last rank says more than the first rank alone. */}
              {[
                source?.tags,
                settledCooldown
                  ? `${text("Hồi chiêu", "Cooldown")}: ${settledCooldown}`
                  : cooldownRange
                    ? `${text("Hồi chiêu", "Cooldown")}: ${cooldownRange}`
                    : source?.cooldown?.display && localizedSkillCost(source.cooldown.display, locale),
                source?.energyCost?.display && localizedSkillCost(source.energyCost.display, locale),
              ].map((value, i) =>
                typeof value === "string" && value.trim() ? <span key={i}>{rich(value)}</span> : null,
              )}
            </div>
            <SkillTraitTags heroId={hero.id} skill={shown} kit={skills} traits={traits} />
            <SkillStateToggle
              states={stateIcons.map((icon) => localizedStateName(icon.label, locale))}
              value={state}
              onChange={(index) => setChosenState({ skillKey: shown.skillKey, index })}
              normalLabel={text("Thường", "Normal")}
              label={text("Trạng thái của chiêu", "Ability state")}
              unnamed={text("Chưa đặt tên", "Unnamed")}
            />
            <SkillSummary
              key={`summary-${shown.skillKey}`}
              summary={shown.summary}
              locale={locale}
              render={rich}
              labelDescription={!!shown.description}
            />
            {shown.description ? (
              <div className="wiki-skill-prose" key={shown.skillKey}>
                {rich(shown.description)}
              </div>
            ) : (
              <p>{text("Chưa có mô tả được công bố.", "No description has been published.")}</p>
            )}
            <SkillRankTable
              table={table}
              chosenRank={rankOf(shown)}
              reduction={reductionOf(shown)}
              rich={rich}
              focus={shown.skillKey}
            />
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
                  chosenRank={rankOf(skill)}
                  reduction={reductionOf(skill)}
                  rich={rich}
                />
              ))}
            </div>
          )}
        </div>
      </article>
      {/* The other abilities stay in the page like closed tabs, so a reader of the markup finds the whole kit and not
          only the abilities on screen. */}
      <div hidden>
        {skills
          .filter((skill) => skill !== shown && !others.includes(skill) && skill.description)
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
