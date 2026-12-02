import { useState, type ReactNode } from "react"
import type { SkillVariantKind } from "@aov/ui/lib/skill-kit"
import { markChangedWords } from "@aov/ui/lib/rich-text-diff"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { GameFrame } from "../../../components/game-frame"
import { SkillIcon } from "../../../components/hero-skill-icon"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { localizedFormName, localizedRankLabel } from "../model/hero-skill-labels"
import type { HeroTrait } from "../model/hero-trait-list"
import { levelTable, variantDifferences, type VariantChange, type VariantSame } from "@aov/ui/lib/skill-variants"
import { SkillRankTable } from "./skill-rank-table"
import { SkillSummary } from "./skill-summary"
import { SkillTraitTags } from "./skill-trait-tags"
import { VariantCondition, VariantKindTag, kindValue, useVariantKindName } from "./skill-variant-kind"
import "./skill-upgrade-card.css"

const plain = (value: string) => value.replace(/<[^<>]*>/g, "").trim()
/** Past this length a phone shows the first lines of a variant's text and a button for the rest. */
const LONG_TEXT = 220

/**
 * An enhanced version or a further cast of a skill, under the skill it varies (beside it on a wide screen): what unlocks
 * it, what it changes in numbers, its own text with the words that differ highlighted, and its table with the cells that
 * differ marked.
 */
export function SkillUpgradeCard({
  hero,
  base,
  skill,
  kind,
  kit,
  traits,
  focused,
  chosenRank,
  reduction,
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
  chosenRank: number | null
  reduction: number
  rich: (value: string, options?: { marks?: boolean }) => ReactNode
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const kindName = useVariantKindName()
  const compact = usePageLayout() === "compact"
  const [open, setOpen] = useState(false)
  const form = skill.formKey?.trim() ? localizedFormName(skill.formKey.trim(), locale) : ""
  const title = [
    form.toLocaleLowerCase() !== kindName(kind).toLocaleLowerCase() && form,
    skill.name && skill.name !== base.name && skill.name,
  ].filter(Boolean)
  const description = skill.description ?? ""
  const marked = description && base.description ? markChangedWords(description, base.description) : null
  const clamped = compact && description.length > LONG_TEXT
  return (
    <GameFrame
      as="section"
      plain
      selected={focused}
      className="wiki-skill-upgrade"
      data-kind={kindValue(kind)}
      aria-label={[kindName(kind), ...title].join(" · ")}
    >
      <header className="wiki-skill-upgrade-head">
        <span className="wiki-skill-upgrade-icon">
          <SkillIcon hero={hero} skill={skill} locale={locale} />
        </span>
        <div>
          <VariantKindTag kind={kind} />
          {title.length > 0 && <strong>{title.join(" · ")}</strong>}
        </div>
      </header>
      {skill.condition?.trim() && (
        <VariantCondition kind={kind} lead={text("Dùng được khi", "When")}>
          {rich(skill.condition.trim())}
        </VariantCondition>
      )}
      <Differences {...variantDifferences(base, skill)} />
      <SkillTraitTags heroId={hero.id} skill={skill} kit={kit} traits={traits} />
      <SkillSummary summary={skill.summary} locale={locale} render={rich} />
      {description ? (
        <>
          <div className="wiki-skill-prose wiki-skill-upgrade-text" data-clamped={(clamped && !open) || undefined}>
            {marked ? rich(marked, { marks: true }) : rich(description)}
          </div>
          {clamped && (
            <button
              type="button"
              className="wiki-skill-upgrade-more"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? text("Thu gọn", "Show less") : text("Xem đủ", "Show all")}
            </button>
          )}
        </>
      ) : (
        <p>{text("Chưa có mô tả được công bố.", "No description has been published.")}</p>
      )}
      <SkillRankTable
        table={levelTable(skill)}
        base={levelTable(base)}
        chosenRank={chosenRank}
        reduction={reduction}
        rich={rich}
        focus={skill.skillKey}
      />
    </GameFrame>
  )
}

/** What the variant changes in numbers, as short chips, then what it keeps. */
function Differences({ changes, same }: { changes: VariantChange[]; same: VariantSame[] }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  if (!changes.length && !same.length) return null
  const label = (entry: VariantChange | VariantSame) => {
    if ("label" in entry) return localizedRankLabel(plain(entry.label), locale)
    return entry.type === "cooldown" ? text("Hồi chiêu", "Cooldown") : text("Năng lượng", "Cost")
  }
  const chip = (change: VariantChange) => {
    if ("from" in change) return `${label(change)} ${plain(change.from)} → ${plain(change.to)}`
    return `${change.type === "added" ? text("Thêm", "Added") : text("Bỏ", "Removed")}: ${label(change)}`
  }
  return (
    <ul className="wiki-skill-upgrade-diff" aria-label={text("So với bản gốc", "Against the base ability")}>
      {changes.map((change, n) => (
        <li key={n} data-changed>
          {chip(change)}
        </li>
      ))}
      {same.length > 0 && (
        <li>
          {text("Giống", "Same")}: {same.map(label).join(", ")}
        </li>
      )}
    </ul>
  )
}
