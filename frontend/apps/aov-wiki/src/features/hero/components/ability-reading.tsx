import { useState } from "react"
import { SkillStateToggle } from "@aov/ui/components/skill-kit"
import { SkillText } from "@aov/ui/components/skill-text"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { skillCooldownRange, skillCooldownRanks, skillFormName } from "@aov/ui/lib/skill-kit"
import { skillSlot } from "@aov/ui/lib/skill-rank-values"
import { levelTable, showsUpgrades, type KitEntry } from "@aov/ui/lib/skill-variants"
import { FeedbackDialog } from "../../../components/feedback-dialog"
import { SkillIcon } from "../../../components/hero-skill-icon"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { takesReduction } from "../../../lib/cooldown-reduction"
import { labelledFact, localizedFormName, localizedSkillCost, localizedStateName } from "../../../lib/hero-skill-labels"
import type { Handbook } from "./hero-handbook"
import { SkillCooldown } from "./skill-cooldown"
import { SkillRankTable } from "./skill-rank-table"
import { skillLabel } from "./skill-slot-label"
import { SkillSummary, hasSkillSummary } from "./skill-summary"
import { SkillTraitTags } from "./skill-trait-tags"
import { SkillUpgradeCard } from "./skill-upgrade-card"
import { useHeroTraits } from "./use-hero-traits"
import "./ability-reading.css"

const sourceOf = (skill: PublicSkill) =>
  skill.effects?.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata ?? undefined

/** A skill's one cooldown as its source lists it, for a skill without a cooldown at each rank. */
function listedCooldown(skill: PublicSkill): number | null {
  const value = sourceOf(skill)?.cooldown?.value
  return value != null && value !== "" && Number.isFinite(Number(value)) ? Number(value) : null
}

/**
 * One ability written out: its cooldown and cost, its traits, its text and its numbers, with its enhanced version or
 * further cast beside it. On a wide page it stands under the chosen tab, which already shows the picture, the slot and
 * the name, so it says none of them again; a phone's tabs have no names, so it opens with the name.
 */
export function AbilityReading({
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
  const listed = listedCooldownText ? labelledFact(listedCooldownText, locale)?.value : null
  const fact = (value: unknown) => {
    if (typeof value !== "string" || !value.trim()) return null
    const pair = labelledFact(value, locale)
    return pair ? (
      <span className="wiki-skill-fact">
        <small>{pair.label}</small> {pair.value}
      </span>
    ) : (
      <span className="wiki-skill-fact">{rich(value)}</span>
    )
  }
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
            <div className="wiki-skill-meta">
              {formName && <MetaFacts look="chips" facts={[{ key: "form", value: formName }]} />}
              {reducible ? (
                <SkillCooldown
                  key={shown.skillKey}
                  ranks={cooldownRanks}
                  cooldown={oneCooldown}
                  listed={listed ?? null}
                />
              ) : (
                fact(listedCooldownText)
              )}
              {fact(source?.energyCost?.display && localizedSkillCost(source.energyCost.display, locale))}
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
            <SkillText className="wiki-skill-prose" text={shown.description} kind={shown.kind} rich={rich} />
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
