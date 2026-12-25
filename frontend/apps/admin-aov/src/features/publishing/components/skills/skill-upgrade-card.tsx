import { SkillText } from "@aov/ui/components/skill-text"
import { markChangedWords } from "@aov/ui/lib/rich-text-diff"
import type { SkillVariantKind } from "@aov/ui/lib/skill-kit"
import {
  variantChangeText,
  variantDifferences,
  variantSameText,
  type VariantChange,
  type VariantSame,
} from "@aov/ui/lib/skill-variants"
import { cn } from "@aov/ui/lib/utils"
import type { Skill, Trait } from "@/lib/hero-types"
import { AdminEntityText } from "../../../terminology/catalog"
import { translatedText, sectionTextFields, type TranslationTarget } from "../../model/hero-translation-model"
import { skillVariantLabel } from "../../model/skills/hero-skills"
import { SkillSourceDetails } from "../import/hero-source-details"
import { HeroTranslationNotice } from "../workspace/hero-translation-notice"
import { SkillArtwork } from "./skill-artwork"
import { SkillSummaryText } from "./skill-summary-field"
import { SkillTraitTags } from "./skill-trait-tags"
import { VariantCondition, VariantKindTag, variantKindColor, variantKindName } from "./skill-variant-kind"
import { MetaFacts } from "@aov/ui/components/meta-facts"

/** Admin reads in Vietnamese, rank rows as written. */
const wording = { say: (vi: string) => vi }

/**
 * An enhanced version or a further cast of a skill, attached to the skill it varies as on the Wiki: what unlocks it,
 * what it changes in numbers, its own text with the words that differ marked, and its table with the cells that
 * differ marked.
 */
export function SkillUpgradeCard({
  base,
  skill,
  kind,
  guessed,
  kit,
  traits,
  locale,
  heroId,
  focused,
  onTranslate,
}: {
  base: Skill
  skill: Skill
  kind: SkillVariantKind | null
  /** The kind is read from the names because no editor set it. */
  guessed: boolean
  kit: readonly Skill[]
  traits?: readonly Trait[]
  locale: string
  heroId?: string
  /** The variant the editor came to, such as from a link to it. */
  focused: boolean
  onTranslate?: (target: TranslationTarget) => void
}) {
  const text = translatedText(skill.translations, locale, sectionTextFields.SKILLS)
  const baseText = translatedText(base.translations, locale, sectionTextFields.SKILLS)
  // Without a name of its own, a variant is told apart by its number in the slot.
  const form = skill.formKey?.trim() || skillVariantLabel(skill, kit) || ""
  const formPart = form.toLocaleLowerCase("vi") !== variantKindName(kind).toLocaleLowerCase("vi") ? form : ""
  const namePart = text?.name && text.name !== baseText?.name ? text.name : ""
  const title = [formPart, namePart].filter(Boolean)
  const description = text?.description ?? ""
  const marked = description && baseText?.description ? markChangedWords(description, baseText.description) : null
  return (
    <section
      data-review-skill={skill.skillKey}
      data-kind={kind ?? "OTHER"}
      aria-label={[variantKindName(kind), ...title].join(" · ")}
      style={variantKindColor(kind)}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-xl border bg-[linear-gradient(180deg,color-mix(in_srgb,var(--skill-kind)_10%,transparent),transparent_8rem)] p-4",
        focused && "border-[color-mix(in_srgb,var(--skill-kind)_55%,transparent)] ring-2 ring-(--skill-kind)/20",
      )}
    >
      <header className="flex items-center gap-3">
        <SkillArtwork skill={skill} heroId={heroId} className="size-10" preview />
        <div className="grid min-w-0 flex-1 justify-items-start gap-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <VariantKindTag kind={kind} guessed={guessed} />
            {formPart && <MetaFacts look="chips" facts={[{ key: "form", value: formPart }]} />}
          </span>
          {namePart && <strong className="text-sm leading-5 font-semibold break-words">{namePart}</strong>}
        </div>
        <HeroTranslationNotice
          rows={skill.translations}
          locale={locale}
          fields={sectionTextFields.SKILLS}
          section="SKILLS"
          entryKey={skill.skillKey}
          onTranslate={onTranslate}
        />
      </header>
      {text?.condition && (
        <VariantCondition kind={kind} lead="Dùng được khi">
          <AdminEntityText text={text.condition} />
        </VariantCondition>
      )}
      <VariantChanges {...variantDifferences(base, skill)} />
      <SkillTraitTags skill={skill} kit={kit} traits={traits} locale={locale} />
      {text?.summary && <SkillSummaryText text={text.summary} />}
      {description ? (
        <SkillText
          className="type-body break-words leading-6 [overflow-wrap:anywhere] [&_mark]:rounded-sm [&_mark]:bg-(--aov-accent-soft) [&_mark]:px-0.5 [&_mark]:text-inherit [&_mark]:shadow-[inset_0_-2px_0_var(--aov-accent)]"
          text={marked ?? description}
          kind={skill.kind}
          rich={(value) => <AdminEntityText text={value} marks={!!marked} />}
        />
      ) : (
        <p className="rounded-lg bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
          Chưa có mô tả kỹ năng bằng {text?.locale ?? locale}.
        </p>
      )}
      <SkillSourceDetails skill={skill} base={base} locale={locale} collapseSources showBadges={false} />
    </section>
  )
}

/** What the variant changes in numbers, as short chips, then what it keeps. */
function VariantChanges({ changes, same }: { changes: VariantChange[]; same: VariantSame[] }) {
  if (!changes.length && !same.length) return null
  return (
    <ul aria-label="So với chiêu gốc" className="flex flex-wrap gap-1.5 text-xs">
      {changes.map((change, index) => (
        <li
          key={index}
          data-changed
          className="rounded-md bg-(--aov-accent-soft) px-2 py-1 font-semibold text-(--aov-accent-strong)"
        >
          {variantChangeText(change, wording)}
        </li>
      ))}
      {same.length > 0 && (
        <li className="rounded-md bg-muted px-2 py-1 text-muted-foreground">{variantSameText(same, wording)}</li>
      )}
    </ul>
  )
}
