import { showsUpgrades, type KitEntry } from "@aov/ui/lib/skill-variants"
import { cn } from "@aov/ui/lib/utils"
import type { Skill, Trait } from "@/lib/hero-types"
import { skillVariantLabel, slotKind } from "../../model/skills/hero-skills"
import type { TranslationTarget } from "../../model/hero-translation-model"
import { SkillDetail } from "./skill-detail"
import { SkillUpgradeCard } from "./skill-upgrade-card"

/**
 * One entry of the kit as the Wiki shows it. A form is read in the form chosen above the kit; an enhanced version or a
 * further cast is not switched to but attached to the skill it varies as a card, so both stay in view and the card
 * says what differs. On a wide panel the cards stand beside the skill.
 */
export function SkillEntryView({
  entry,
  shown,
  activeKey,
  kit,
  traits,
  locale,
  heroId,
  onTranslate,
}: {
  entry: KitEntry<Skill>
  /** The skill the entry shows: its variant in the chosen form, otherwise its first. */
  shown: Skill
  activeKey?: string
  kit: readonly Skill[]
  traits?: readonly Trait[]
  locale: string
  heroId?: string
  onTranslate?: (target: TranslationTarget) => void
}) {
  const upgrades = showsUpgrades(entry)
  const base = upgrades ? entry.skills[0]! : shown
  const others = upgrades ? entry.skills.slice(1) : []
  const guessed = slotKind(base, kit)?.set === false
  const variant = entry.skills.length > 1 ? base.formKey?.trim() || skillVariantLabel(base, kit) : undefined
  return (
    <div
      className={cn(
        "grid min-w-0 gap-5",
        others.length > 0 && "@min-[1100px]/skills:grid-cols-2 @min-[1100px]/skills:items-start",
      )}
    >
      <div className="flex min-w-0 flex-col gap-4" data-review-skill={base.skillKey}>
        <SkillDetail
          skill={base}
          kit={kit}
          traits={traits}
          locale={locale}
          heroId={heroId}
          variant={variant}
          kind={entry.kind}
          showCondition={entry.kind !== "FORM"}
          onTranslate={onTranslate}
        />
      </div>
      {others.length > 0 && (
        <div className="min-w-0 space-y-4">
          {others.map((skill) => (
            <SkillUpgradeCard
              key={skill.skillKey}
              base={base}
              skill={skill}
              kind={entry.kind}
              guessed={guessed}
              kit={kit}
              traits={traits}
              locale={locale}
              heroId={heroId}
              focused={skill.skillKey === activeKey}
              onTranslate={onTranslate}
            />
          ))}
        </div>
      )}
    </div>
  )
}
