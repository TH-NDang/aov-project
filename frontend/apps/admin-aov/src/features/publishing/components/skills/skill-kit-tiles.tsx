import type { Ref } from "react"
import { showsUpgrades, type KitEntry } from "@aov/ui/lib/skill-variants"
import { cn } from "@aov/ui/lib/utils"
import type { Skill } from "@/lib/hero-types"
import { selectSkillTranslation, skillLabel } from "../../model/skills/hero-skills"
import { SkillArtwork } from "./skill-artwork"
import { VariantKindMark, variantKindName } from "./skill-variant-kind"

/**
 * The kit as a row of tiles, as on the Wiki: each skill's picture, its place and its name. A skill with an enhanced
 * version or a further cast carries that kind's mark on its picture; a skill with forms shows the form being read.
 * A phone shows each tile as the picture over its place, so the whole kit fits in one row.
 */
export function SkillKitTiles({
  entries,
  face,
  activeKey,
  locale,
  heroId,
  panelId,
  disabled,
  onChoose,
  railRef,
  selectedRef,
}: {
  entries: KitEntry<Skill>[]
  /** The skill a tile shows for its entry. */
  face: (entry: KitEntry<Skill>) => Skill
  activeKey: string | undefined
  locale: string
  heroId?: string
  panelId: string
  disabled?: boolean
  onChoose: (skillKey: string) => void
  railRef?: Ref<HTMLDivElement>
  selectedRef?: Ref<HTMLButtonElement>
}) {
  return (
    <div
      ref={railRef}
      role="group"
      aria-label="Chọn kỹ năng"
      className="grid min-w-0 flex-1 grid-cols-[repeat(auto-fit,minmax(3rem,1fr))] gap-1 @min-[640px]/skills:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] @min-[640px]/skills:gap-2"
    >
      {entries.map((entry) => {
        const active = entry.skills.some((skill) => skill.skillKey === activeKey)
        const skill = face(entry)
        const name = selectSkillTranslation(skill, locale)?.name || skillLabel(skill)
        const upgrades = showsUpgrades(entry)
        const form = entry.kind === "FORM" ? skill.formKey?.trim() : undefined
        return (
          <button
            key={entry.key}
            ref={active ? selectedRef : undefined}
            type="button"
            aria-pressed={active}
            aria-controls={panelId}
            disabled={disabled}
            title={name}
            aria-label={[skillLabel(skill), name, form, upgrades && variantKindName(entry.kind)]
              .filter(Boolean)
              .join(" · ")}
            className={cn(
              "flex min-w-0 flex-col items-center gap-1 rounded-xl border px-1 py-2 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring @min-[640px]/skills:flex-row @min-[640px]/skills:gap-2.5 @min-[640px]/skills:px-2.5 @min-[640px]/skills:text-left",
              active
                ? "border-primary/45 bg-primary/8 shadow-sm"
                : "border-transparent bg-muted/40 hover:bg-muted/70 disabled:hover:bg-muted/40",
            )}
            onClick={() => onChoose(skill.skillKey)}
          >
            <span className="relative shrink-0">
              <SkillArtwork skill={skill} heroId={heroId} className="size-10" />
              {upgrades && <VariantKindMark kind={entry.kind} className="absolute -right-1.5 -bottom-1" />}
            </span>
            <span className="min-w-0">
              <span className={cn("type-meta block truncate", active && "text-foreground")}>{skillLabel(skill)}</span>
              {/* A phone has room for the place only, as on the Wiki; the name is read out and shown below. */}
              <span
                className={cn(
                  "hidden text-sm leading-5 @min-[640px]/skills:line-clamp-2",
                  active ? "font-semibold" : "font-medium",
                )}
              >
                {name}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
