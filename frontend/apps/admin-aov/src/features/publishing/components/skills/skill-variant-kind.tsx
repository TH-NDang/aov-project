import type { CSSProperties, ReactNode } from "react"
import { ArrowLeftRight, ChevronsUp, LockOpen, RotateCcw, Sparkles, type LucideIcon } from "lucide-react"
import type { SkillVariantKind } from "@aov/ui/lib/skill-kit"
import { cn } from "@aov/ui/lib/utils"
import { variantKindLabels } from "../../model/skills/hero-skills"

/**
 * How each kind of variant looks, in the colours the Wiki gives them: forms blue, enhanced versions amber, recasts
 * green. A slot with variants but no kind reads as a plain variant in the accent colour.
 */
const KINDS: Record<SkillVariantKind | "OTHER", { icon: LucideIcon; color: string; name: string }> = {
  FORM: { icon: ArrowLeftRight, color: "var(--aov-info)", name: variantKindLabels.FORM },
  ENHANCED: { icon: ChevronsUp, color: "var(--aov-warning)", name: variantKindLabels.ENHANCED },
  RECAST: { icon: RotateCcw, color: "var(--aov-success)", name: variantKindLabels.RECAST },
  OTHER: { icon: Sparkles, color: "var(--aov-accent)", name: "Biến thể" },
}

const kindOf = (kind: SkillVariantKind | null) => KINDS[kind ?? "OTHER"]

/** The kind's colour as `--skill-kind`, for the element and everything inside it. */
export const variantKindColor = (kind: SkillVariantKind | null) =>
  ({ "--skill-kind": kindOf(kind).color }) as CSSProperties

/** The name of a kind of variant, as the editor reads it. */
export const variantKindName = (kind: SkillVariantKind | null) => kindOf(kind).name

/**
 * A tag naming how a variant comes about. `guessed` says the kind is read from the variants' names because no editor
 * set it yet, so the editor knows to confirm it in the skill's settings.
 */
export function VariantKindTag({ kind, guessed = false }: { kind: SkillVariantKind | null; guessed?: boolean }) {
  const { icon: Icon, name } = kindOf(kind)
  return (
    <span
      data-kind={kind ?? "OTHER"}
      style={variantKindColor(kind)}
      title={guessed ? "Chưa chọn loại, Wiki đoán từ tên biến thể" : undefined}
      className="type-label inline-flex w-fit items-center gap-1 rounded-md bg-[color-mix(in_srgb,var(--skill-kind)_14%,transparent)] px-2 py-0.5 tracking-wide text-(--skill-kind) uppercase"
    >
      <Icon aria-hidden className="size-3.5" />
      {name}
      {guessed && <span className="font-normal normal-case opacity-80">· tự đoán</span>}
    </span>
  )
}

/** The kind's own mark in a small round badge, for the corner of a skill's picture. */
export function VariantKindMark({ kind, className }: { kind: SkillVariantKind | null; className?: string }) {
  const { icon: Icon } = kindOf(kind)
  return (
    <span
      aria-hidden
      style={variantKindColor(kind)}
      className={cn(
        "grid size-5 place-items-center rounded-full bg-card text-(--skill-kind) shadow-sm ring-1 ring-(--skill-kind)/50",
        className,
      )}
    >
      <Icon className="size-3" />
    </span>
  )
}

/** One line on what unlocks a variant or a form, as an editor wrote it. */
export function VariantCondition({
  kind,
  lead,
  children,
  className,
}: {
  kind: SkillVariantKind | null
  lead: string
  children: ReactNode
  className?: string
}) {
  return (
    <p
      data-kind={kind ?? "OTHER"}
      style={variantKindColor(kind)}
      className={cn(
        "type-body flex items-start gap-2 rounded-lg bg-[color-mix(in_srgb,var(--skill-kind)_8%,var(--card))] px-3 py-2 break-words text-muted-foreground [overflow-wrap:anywhere]",
        className,
      )}
    >
      <LockOpen aria-hidden className="mt-0.5 size-4 shrink-0 text-(--skill-kind)" />
      <span className="min-w-0">
        <b className="font-semibold text-foreground">{lead}:</b> {children}
      </span>
    </p>
  )
}
