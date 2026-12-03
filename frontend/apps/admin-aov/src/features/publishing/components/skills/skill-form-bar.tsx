import { ArrowLeftRight } from "lucide-react"
import type { HeroForm } from "@aov/ui/lib/skill-variants"
import { cn } from "@aov/ui/lib/utils"
import type { Skill } from "@/lib/hero-types"
import { AdminEntityText } from "../../../terminology/catalog"
import { translatedText, sectionTextFields } from "../../model/hero-translation-model"
import { SkillArtwork } from "./skill-artwork"
import { VariantCondition, variantKindColor } from "./skill-variant-kind"

/** How to enter a form, in the language being read: the first line an editor wrote on one of its variants. */
export function formConditionText(form: HeroForm<Skill>, locale: string) {
  return (
    form.skills
      .map((skill) => translatedText(skill.translations, locale, sectionTextFields.SKILLS)?.condition?.trim())
      .find(Boolean) ?? null
  )
}

/**
 * The hero's forms as one switch above the kit, as on the Wiki and in the game: choosing a form switches every skill
 * that has one, and the line under it says how the hero enters that form. A phone gives each form an equal share of
 * the row and shows the names only.
 */
export function SkillFormBar({
  forms,
  value,
  onChange,
  heroId,
  locale,
  guessed = false,
  disabled = false,
}: {
  forms: HeroForm<Skill>[]
  value: string | null
  onChange: (form: string) => void
  heroId?: string
  locale: string
  /** The variants are read as forms from their names because no editor set their kind. */
  guessed?: boolean
  disabled?: boolean
}) {
  if (forms.length < 2) return null
  const chosen = forms.find((form) => form.key === value) ?? forms[0]!
  const condition = formConditionText(chosen, locale)
  return (
    <div className="min-w-0 space-y-2" style={variantKindColor("FORM")}>
      <div
        role="group"
        aria-label="Dạng của tướng"
        className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted/50 p-1.5 @min-[640px]/skills:flex @min-[640px]/skills:flex-wrap @min-[640px]/skills:items-center"
      >
        <span
          aria-hidden
          className="type-label hidden items-center gap-1 px-1.5 tracking-wide text-(--skill-kind) uppercase @min-[640px]/skills:inline-flex"
        >
          <ArrowLeftRight className="size-3.5" />
          Dạng
        </span>
        {forms.map((form) => {
          const active = form === chosen
          return (
            <button
              key={form.key}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              className={cn(
                "inline-flex min-h-9 min-w-0 items-center justify-center gap-2 rounded-lg px-2 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 @min-[640px]/skills:justify-start @min-[640px]/skills:pr-3 @min-[640px]/skills:pl-1.5",
                active
                  ? "bg-background font-semibold text-foreground shadow-sm ring-1 ring-(--skill-kind)/35"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
              )}
              onClick={() => onChange(form.key)}
            >
              {/* A phone gives the row to the names. */}
              <span aria-hidden className="hidden shrink-0 @min-[640px]/skills:inline-flex">
                <SkillArtwork skill={form.skills[0]!} heroId={heroId} className="size-6" />
              </span>
              <span className="truncate">{form.name}</span>
            </button>
          )
        })}
        {guessed && (
          <span
            className="type-meta ml-auto hidden px-1.5 @min-[640px]/skills:inline"
            title="Chưa chọn loại, Wiki đoán từ tên biến thể"
          >
            tự đoán
          </span>
        )}
      </div>
      {condition && (
        <VariantCondition kind="FORM" lead="Vào dạng">
          <AdminEntityText text={condition} />
        </VariantCondition>
      )}
    </div>
  )
}
