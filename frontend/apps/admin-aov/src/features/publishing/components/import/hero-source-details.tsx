import { skillCooldownRange } from "@aov/ui/lib/skill-kit"
import { useState, type ReactNode } from "react"
import { AlertTriangle, ChevronDown, Clock3, Droplets, ExternalLink, Pencil } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Badge } from "@aov/ui/components/badge"
import { AdminEntityText } from "../../../terminology/catalog"
import type { Skill } from "@/lib/hero-types"
import { heroReviewItems, sourceHttpUrl, sourceReviewNotes } from "../../model/import/hero-source-review"
import { hasRankFormula, skillSourceTable } from "@aov/ui/lib/skill-rank-values"
import { SkillTagsEditor, SkillTableEditor } from "../skills/skill-source-editor"
import { SkillLevelTable } from "../skills/skill-level-table"
import {
  COOLDOWN_COLOR,
  ENERGY_COLOR,
  SkillCostField,
  costNumber,
  costSeconds,
  type CostField,
  type CostStyle,
} from "../skills/skill-cost-fields"

type RecordValue = Record<string, unknown>
const record = (value: unknown): RecordValue | null =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as RecordValue) : null
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []
const text = (value: unknown): string => (typeof value === "string" ? value : "")

function snapshot(skill: Skill) {
  return skill.effects.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata ?? null
}

export function heroReviewNotes(skills: Skill[]): string[] {
  return [...new Set(heroReviewItems(skills).map((item) => item.note))]
}

/** What the skill costs, written on its source, unless its rank table already shows the cooldown formula. */
function skillCosts(skill: Skill) {
  const source = snapshot(skill)
  const cooldown = record(source?.cooldown)
  const energy = record(source?.energyCost)
  const rawCooldown =
    text(cooldown?.display) || (typeof cooldown?.seconds === "number" ? `Hồi chiêu: ${cooldown.seconds} giây` : "")
  return {
    cooldownText: skillSourceTable(skill).derived && hasRankFormula(rawCooldown) ? "" : rawCooldown,
    energyText: text(energy?.display) || (typeof energy?.value === "number" ? `Tiêu hao: ${energy.value}` : ""),
  }
}

/** A skill's cost and traits as loose badges, for a row of its own or beside the skill's name. */
export function SkillSourceBadges({ skill, showTags = true }: { skill: Skill; showTags?: boolean }) {
  const { cooldownText, energyText } = skillCosts(skill)
  // The level table gives the whole range ("10s → 8s"), which says more than the first rank alone.
  const cooldownRange = skillCooldownRange(skill)
  const tags = showTags ? strings(snapshot(skill)?.tags) : []
  return (
    <>
      {cooldownRange ? (
        <Badge variant="secondary" className="gap-1.5" title="Hồi chiêu từ cấp 1 tới cấp cao nhất">
          <Clock3 className="size-3" />
          {cooldownRange}
        </Badge>
      ) : (
        cooldownText && (
          <Badge variant="secondary" className="gap-1.5">
            <Clock3 className="size-3" />
            <AdminEntityText text={cooldownText} />
          </Badge>
        )
      )}
      {energyText && (
        <Badge variant="secondary" className="gap-1.5">
          <Droplets className="size-3" />
          <AdminEntityText text={energyText} />
        </Badge>
      )}
      {tags.map((tag, index) => (
        <Badge key={index} variant="outline">
          <AdminEntityText text={tag} />
        </Badge>
      ))}
    </>
  )
}

export function SkillSourceDetails({
  skill,
  collapseSources = false,
  locale = "vi-VN",
  onChange,
  showBadges = true,
  children,
  costStyles,
  onCostStyle,
  base,
}: {
  skill: Skill
  /** The skill this one varies; its table then marks the numbers that differ. */
  base?: Skill
  collapseSources?: boolean
  locale?: string
  onChange?: (effects: Skill["effects"]) => void
  /** Off when the page already shows the badges beside the skill's name. */
  showBadges?: boolean
  /** Goes between the rank table and where the data came from. */
  children?: ReactNode
  /** The hero's shared label and colour for each cost line, used where this skill has none yet. */
  costStyles?: Partial<Record<CostField, CostStyle>>
  /** Applies a label or colour to the line in every skill of the hero. */
  onCostStyle?: (field: CostField, style: CostStyle) => void
}) {
  const [tableOpen, setTableOpen] = useState(false)
  const source = snapshot(skill)
  function updateSource(change: RecordValue) {
    const index = skill.effects.findIndex((effect) => effect.effectType === "SOURCE_SNAPSHOT")
    const next = { effectType: "SOURCE_SNAPSHOT", metadata: { ...source, ...change } }
    onChange?.(
      index < 0
        ? [...skill.effects, next]
        : skill.effects.map((effect, i) => (i === index ? { ...effect, ...next } : effect)),
    )
  }
  if (!onChange && !source && !children) return null
  const { cooldownText, energyText } = skillCosts(skill)
  const { rows } = skillSourceTable(skill)
  const notes = sourceReviewNotes(source?.reviewFlags ?? source?.review_flags)
  const sourceImageUrl = sourceHttpUrl(source?.sourceImageUrl)
  const tags = strings(source?.tags)
  const provenance = (
    <>
      {notes.length > 0 && (
        <div className="space-y-2 rounded-lg border border-(--aov-warning)/25 bg-(--aov-warning-soft) p-3 text-xs leading-5 text-muted-foreground">
          {notes.map((note) => (
            <p key={note} className="flex gap-2">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-(--aov-warning)" />
              {note}
            </p>
          ))}
        </div>
      )}
      {sourceImageUrl && (
        <a
          href={sourceImageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          <ExternalLink className="size-3.5 shrink-0" />
          Xem ảnh chụp nguồn
        </a>
      )}
    </>
  )
  return (
    <div className="space-y-4 empty:hidden">
      {showBadges && !onChange && (cooldownText || energyText || tags.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <SkillSourceBadges skill={skill} />
        </div>
      )}
      {onChange && (
        <>
          <p className="type-meta">Đặc tính và thông số dùng chung cho các ngôn ngữ của chiêu.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <SkillCostField
              title="Hồi chiêu"
              display={text(record(source?.cooldown)?.display)}
              labels={["H.chiêu"]}
              defaultLabel={costStyles?.cooldown?.label || "H.chiêu"}
              color={costStyles?.cooldown?.color ?? COOLDOWN_COLOR}
              onStyleChange={onCostStyle && ((style) => onCostStyle("cooldown", style))}
              valuePlaceholder="10s"
              onChange={(display, cost) => {
                const seconds = cost ? costSeconds(cost.value) : null
                updateSource({
                  cooldown: display
                    ? {
                        ...record(source?.cooldown),
                        display,
                        ...(cost ? { label: cost.label || undefined, seconds: seconds ?? undefined } : {}),
                      }
                    : undefined,
                })
              }}
            />
            <SkillCostField
              title="Tiêu hao"
              display={text(record(source?.energyCost)?.display)}
              labels={["N.lượng", "Nội năng cần", "Hao máu", "Máu dùng"]}
              defaultLabel={costStyles?.energyCost?.label || "N.lượng"}
              color={costStyles?.energyCost?.color ?? ENERGY_COLOR}
              onStyleChange={onCostStyle && ((style) => onCostStyle("energyCost", style))}
              valuePlaceholder="40"
              onChange={(display, cost) => {
                const value = cost ? costNumber(cost.value) : null
                updateSource({
                  energyCost: display
                    ? {
                        ...record(source?.energyCost),
                        display,
                        ...(cost ? { label: cost.label || undefined, value: value ?? undefined } : {}),
                      }
                    : undefined,
                })
              }}
            />
          </div>
          <SkillTagsEditor tags={tags} locale={locale} onChange={(tags) => updateSource({ tags })} />
        </>
      )}
      {onChange && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="type-label">Thông số theo cấp chiêu</h4>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-expanded={tableOpen}
            onClick={() => setTableOpen(!tableOpen)}
          >
            <Pencil className="size-3.5" /> {tableOpen ? "Xem bảng" : rows.length ? "Sửa bảng" : "Thêm bảng"}
          </Button>
        </div>
      )}
      {tableOpen && onChange ? (
        <SkillTableEditor
          skill={skill}
          table={record(source?.levelTable) ?? {}}
          onChange={(levelTable) => updateSource({ levelTable })}
        />
      ) : (
        <SkillLevelTable skill={skill} base={base} locale={locale} />
      )}
      {children}
      {collapseSources && (notes.length > 0 || sourceImageUrl) ? (
        <details data-review-source className="group/source border-t pt-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-xs text-muted-foreground [&::-webkit-details-marker]:hidden">
            {notes.length > 0 ? (
              <AlertTriangle className="size-3.5 text-(--aov-warning)" />
            ) : (
              <ExternalLink className="size-3.5" />
            )}
            Nguồn & đối chiếu{notes.length > 0 ? ` (${notes.length} ghi chú)` : ""}
            <ChevronDown className="ml-auto size-3.5 transition-transform group-open/source:rotate-180" />
          </summary>
          <div className="mt-3 space-y-3">{provenance}</div>
        </details>
      ) : (
        provenance
      )}
    </div>
  )
}
