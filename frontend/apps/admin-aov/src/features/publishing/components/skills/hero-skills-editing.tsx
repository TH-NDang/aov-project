import type { ReactNode, Ref } from "react"
import { ArrowLeftRight, Pencil } from "lucide-react"
import type { KitEntry } from "@aov/ui/lib/skill-variants"
import { cn } from "@aov/ui/lib/utils"
import type { Skill, Trait } from "@/lib/hero-types"
import { selectSkillTranslation, skillLabel, skillVariantLabel, slotKind } from "../../model/skills/hero-skills"
import type { TranslationTarget } from "../../model/hero-translation-model"
import { SkillArtwork, SkillArtworkStack } from "./skill-artwork"
import { SkillDetail } from "./skill-detail"
import { VariantKindMark, variantKindName } from "./skill-variant-kind"
import { MetaCount } from "@aov/ui/components/meta-facts"

const variantText = (skill: Skill, skills: readonly Skill[]) => skill.formKey || skillVariantLabel(skill, skills)

/**
 * The editor's list of skills beside the skill being edited: every variant of a slot is its own record, so a slot with
 * variants keeps its stack and the switch between them.
 */
export function SkillEditorRail({
  entries,
  skills,
  current,
  locale,
  heroId,
  panelId,
  locked,
  onChoose,
  railRef,
  selectedRef,
}: {
  entries: KitEntry<Skill>[]
  skills: readonly Skill[]
  current: Skill
  locale: string
  heroId?: string
  panelId: string
  locked: boolean
  onChoose: (skillKey: string) => void
  railRef?: Ref<HTMLDivElement>
  selectedRef?: Ref<HTMLButtonElement>
}) {
  const manySkills = entries.length > 6
  return (
    <div
      ref={railRef}
      role="group"
      aria-label="Chọn kỹ năng"
      className={cn(
        "flex min-w-0 content-start gap-2 @min-[760px]/skills:flex-col",
        manySkills
          ? "flex-nowrap overflow-x-auto overflow-y-hidden overscroll-x-contain pb-2 @min-[760px]/skills:max-h-[min(70dvh,42rem)] @min-[760px]/skills:overflow-x-hidden @min-[760px]/skills:overflow-y-auto @min-[760px]/skills:overscroll-y-contain @min-[760px]/skills:pr-1"
          : "flex-wrap",
      )}
    >
      {entries.map((entry) => {
        const active = entry.skills.some((skill) => skill.skillKey === current.skillKey)
        const skill = active ? current : entry.skills[0]!
        const name = selectSkillTranslation(skill, locale)?.name || skillLabel(skill)
        const variant = variantText(skill, skills)
        const multiple = entry.skills.length > 1
        return (
          <button
            key={entry.key}
            ref={active ? selectedRef : undefined}
            type="button"
            aria-pressed={active}
            aria-controls={panelId}
            disabled={locked}
            aria-label={`${skillLabel(skill)} · ${name}${multiple ? ` · ${entry.skills.length} biến thể` : variant ? ` · ${variant}` : ""}`}
            className={cn(
              "flex min-w-0 flex-col items-center gap-2 rounded-xl border p-2.5 text-center transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring @min-[760px]/skills:basis-auto @min-[760px]/skills:flex-none @min-[760px]/skills:flex-row @min-[760px]/skills:p-3 @min-[760px]/skills:text-left",
              manySkills ? "w-28 shrink-0 flex-none @min-[760px]/skills:w-full" : "basis-24 flex-1",
              active ? "border-primary/40 bg-primary/8" : "border-transparent bg-muted/25",
            )}
            onClick={() => onChoose(skill.skillKey)}
          >
            <span className="relative shrink-0">
              {multiple ? (
                <SkillArtworkStack skills={entry.skills} heroId={heroId} selectedSkillKey={skill.skillKey} />
              ) : (
                <SkillArtwork skill={skill} heroId={heroId} className="size-11" />
              )}
              {multiple && <VariantKindMark kind={entry.kind} className="absolute -bottom-1 -left-1.5" />}
            </span>
            <span className="min-w-0 space-y-1">
              <span className="type-meta block">{skillLabel(skill)}</span>
              <span className={cn("block line-clamp-2 text-xs leading-5", active && "font-semibold")}>{name}</span>
              {variant && <span className="block truncate text-xs text-muted-foreground">{variant}</span>}
              {multiple && (
                <span className="flex items-center justify-center gap-1 text-xs text-muted-foreground @min-[760px]/skills:justify-start">
                  <ArrowLeftRight className="size-3" />
                  {variantKindName(entry.kind)}
                  <MetaCount value={entry.skills.length} />
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Every variant of every skill one under another while one of them is being edited; the others offer to be edited
 * next.
 */
export function FlatSkillEditing({
  entries,
  skills,
  traits,
  current,
  locale,
  heroId,
  locked,
  activeEditor,
  onChoose,
  onTranslate,
}: {
  entries: KitEntry<Skill>[]
  skills: readonly Skill[]
  traits?: readonly Trait[]
  current: Skill
  locale: string
  heroId?: string
  locked: boolean
  activeEditor: ReactNode
  onChoose: (skillKey: string) => void
  onTranslate?: (target: TranslationTarget) => void
}) {
  return (
    <div role="region" aria-label="Tất cả kỹ năng" className="divide-y">
      {entries.map((entry, entryIndex) => (
        <section
          key={entryIndex}
          aria-label={
            entry.skills.length > 1
              ? `Nhóm ${skillLabel(entry.skills[0]!)} · ${entry.skills.length} biến thể`
              : `Kỹ năng ${selectSkillTranslation(entry.skills[0]!, locale)?.name || skillLabel(entry.skills[0]!)}`
          }
          className="min-w-0 py-5 first:pt-0 last:pb-0"
        >
          <div className="divide-y">
            {entry.skills.map((skill, variantIndex) => (
              <article
                data-review-skill={skill.skillKey}
                key={variantIndex}
                aria-label={`${selectSkillTranslation(skill, locale)?.name || skillLabel(skill)}${variantText(skill, skills) ? ` · ${variantText(skill, skills)}` : ""}`}
                className="flex flex-col gap-5 py-5 first:pt-0 last:pb-0"
              >
                <SkillDetail
                  editor={skill === current ? activeEditor : undefined}
                  onTranslate={onTranslate}
                  skill={skill}
                  kit={skills}
                  traits={traits}
                  locale={locale}
                  heroId={heroId}
                  variant={entry.skills.length > 1 ? variantText(skill, skills) : undefined}
                  kind={slotKind(skill, skills)?.kind ?? null}
                />
                {skill !== current && (
                  <button
                    type="button"
                    disabled={locked}
                    className="inline-flex items-center gap-2 text-sm font-medium"
                    onClick={() => onChoose(skill.skillKey)}
                  >
                    <Pencil className="size-4" /> Chỉnh sửa chiêu này
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
