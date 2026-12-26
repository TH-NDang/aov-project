import type { ReactNode } from "react"
import type { SkillVariantKind } from "@aov/ui/lib/skill-kit"
import { SkillText } from "@aov/ui/components/skill-text"
import { markChangedWords } from "@aov/ui/lib/rich-text-diff"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { SkillIcon } from "../../../components/hero-skill-icon"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { localizedFormName, localizedRankLabel } from "../../../lib/hero-skill-labels"
import type { HeroTrait } from "../model/hero-trait-list"
import {
  levelTable,
  rowKey,
  variantChangeText,
  variantDifferences,
  variantSameText,
  type LevelTable,
  type VariantChange,
  type VariantSame,
} from "@aov/ui/lib/skill-variants"
import { SkillRankTable } from "./skill-rank-table"
import { SkillSummary } from "./skill-summary"
import { SkillTraitTags } from "./skill-trait-tags"
import { VariantCondition, VariantKindTag, kindValue, useVariantKindName } from "./skill-variant-kind"
import "./skill-upgrade-card.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

/** The rows that differ from the base skill's or are new to it; what stays the same is named in one line instead. */
function changedRows(table: LevelTable, base: LevelTable): LevelTable {
  const known = new Map(base.rows.map((row) => [rowKey(row.label), row.values]))
  return {
    columns: table.columns,
    rows: table.rows.filter((row) => {
      const old = known.get(rowKey(row.label))
      return !old || row.values.some((value, n) => String(value ?? "").trim() !== String(old[n] ?? "").trim())
    }),
  }
}

/**
 * An enhanced version or a further cast of a skill, read on from the skill it varies (beside it on a wide screen): what
 * unlocks it, what it changes in numbers, its own text with the words that differ highlighted, and the rows of its table
 * that differ.
 */
export function SkillUpgradeCard({
  hero,
  base,
  skill,
  kind,
  kit,
  traits,
  focused,
  rich,
}: {
  hero: HeroDetail
  base: PublicSkill
  skill: PublicSkill
  kind: SkillVariantKind | null
  kit: readonly PublicSkill[]
  traits: readonly HeroTrait[]
  /** The card the reader came to, such as from a change of this variant. */
  focused: boolean
  rich: (value: string, options?: { marks?: boolean }) => ReactNode
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const kindName = useVariantKindName()
  const form = skill.formKey?.trim() ? localizedFormName(skill.formKey.trim(), locale) : ""
  const formPart = form.toLocaleLowerCase() !== kindName(kind).toLocaleLowerCase() ? form : ""
  const namePart = skill.name && skill.name !== base.name ? skill.name : ""
  const title = [formPart, namePart].filter(Boolean)
  const description = skill.description ?? ""
  const marked = description && base.description ? markChangedWords(description, base.description) : null
  const { changes, same } = variantDifferences(base, skill)
  return (
    <section
      className="wiki-skill-upgrade"
      data-focused={focused || undefined}
      data-kind={kindValue(kind)}
      aria-label={[kindName(kind), ...title].join(" · ")}
    >
      <header className="wiki-skill-upgrade-head">
        <span className="wiki-skill-upgrade-icon">
          <SkillIcon hero={hero} skill={skill} locale={locale} />
        </span>
        <div>
          <span className="wiki-skill-upgrade-tags">
            <VariantKindTag kind={kind} />
            {/* With a name of its own, the form is a plate beside the kind and the name is the title. */}
            {namePart && formPart && <MetaFacts look="chips" facts={[{ key: "form", value: formPart }]} />}
          </span>
          {(namePart || formPart) && <strong>{namePart || formPart}</strong>}
        </div>
      </header>
      {skill.condition?.trim() && (
        <VariantCondition lead={text("Dùng được khi", "When")}>{rich(skill.condition.trim())}</VariantCondition>
      )}
      <Changes changes={changes} />
      <SkillTraitTags heroId={hero.id} skill={skill} kit={kit} traits={traits} />
      <SkillSummary summary={skill.summary} locale={locale} render={rich} />
      {description ? (
        <SkillText
          className="wiki-skill-prose wiki-skill-upgrade-text"
          text={marked ?? description}
          kind={skill.kind}
          rich={(value) => rich(value, { marks: !!marked })}
        />
      ) : (
        <p>{text("Chưa có mô tả được công bố.", "No description has been published.")}</p>
      )}
      <SkillRankTable table={changedRows(levelTable(skill), levelTable(base))} base={levelTable(base)} rich={rich} />
      <Kept same={same} />
    </section>
  )
}

function useWording() {
  const { locale } = useWikiContext()
  const say = useWikiText()
  return { say, rankLabel: (label: string) => localizedRankLabel(label, locale) }
}

/** What the variant changes in numbers, a short chip each. */
function Changes({ changes }: { changes: VariantChange[] }) {
  const wording = useWording()
  if (!changes.length) return null
  return (
    <ul className="wiki-skill-upgrade-diff" aria-label={wording.say("So với bản gốc", "Against the base ability")}>
      {changes.map((change, n) => (
        <li key={n}>{variantChangeText(change, wording)}</li>
      ))}
    </ul>
  )
}

/** What it keeps, in place of the rows that would only say the same again. */
function Kept({ same }: { same: VariantSame[] }) {
  const wording = useWording()
  return same.length ? <p className="wiki-skill-upgrade-same">{variantSameText(same, wording)}</p> : null
}
