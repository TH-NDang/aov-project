import type { ReactNode } from "react"
import { SKILL_VARIANT_KIND_NAMES, type SkillVariantKind } from "@aov/ui/lib/skill-kit"
import { useWikiText } from "../../../context/wiki-context"
import { WikiIcon, type WikiIconName } from "../../../components/wiki-icon"
import "./skill-variant-kind.css"

const KINDS: Record<SkillVariantKind | "OTHER", { vi: string; en: string; icon: WikiIconName }> = {
  FORM: { ...SKILL_VARIANT_KIND_NAMES.FORM, icon: "switch" },
  ENHANCED: { ...SKILL_VARIANT_KIND_NAMES.ENHANCED, icon: "stronger" },
  RECAST: { ...SKILL_VARIANT_KIND_NAMES.RECAST, icon: "reset" },
  OTHER: { vi: "Biến thể", en: "Variant", icon: "spark" },
}

/** The data value a variant's kind is styled by; a slot with variants but no kind reads as a plain variant. */
export const kindValue = (kind: SkillVariantKind | null) => kind ?? "OTHER"

/** The name of a kind of variant, as the reader sees it. */
export function useVariantKindName() {
  const text = useWikiText()
  return (kind: SkillVariantKind | null) => {
    const entry = KINDS[kindValue(kind)]
    return text(entry.vi, entry.en)
  }
}

/** A tag naming how a variant comes about: Form, Enhanced, Recast. */
export function VariantKindTag({ kind }: { kind: SkillVariantKind | null }) {
  const name = useVariantKindName()
  return (
    <span className="wiki-variant-kind" data-kind={kindValue(kind)}>
      <WikiIcon name={KINDS[kindValue(kind)].icon} size={14} weight="bold" />
      {name(kind)}
    </span>
  )
}

/** The kind's own mark, for a small place such as a corner of a skill's picture. */
export function VariantKindMark({ kind }: { kind: SkillVariantKind | null }) {
  return <WikiIcon name={KINDS[kindValue(kind)].icon} size={12} weight="bold" />
}

/** One line on what unlocks a variant or a form, as an editor wrote it; nothing when none is written. */
export function VariantCondition({
  kind,
  lead,
  children,
}: {
  kind: SkillVariantKind | null
  lead: string
  children: ReactNode
}) {
  return (
    <p className="wiki-variant-condition" data-kind={kindValue(kind)}>
      <WikiIcon name="unlock" size={16} />
      <span>
        <b>{lead}:</b> {children}
      </span>
    </p>
  )
}
