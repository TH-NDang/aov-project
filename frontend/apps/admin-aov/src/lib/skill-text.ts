import type { Revision } from "@/lib/hero-types"

/** What writing one recorded number into the skills did (ADR-016, 2026-12-02 addendum). */
export type SkillTextStatus = "APPLIED" | "UNCHANGED" | "NOT_FOUND" | "AMBIGUOUS" | "NOT_READ" | "NO_SKILL"
export type SkillTextPlace = "DESCRIPTION" | "LEVEL_TABLE" | "COOLDOWN" | "ENERGY_COST"

export interface SkillTextLine {
  changeId: string
  changeSetId: string
  skillKey: string
  fieldKey: string
  oldValue: string | null
  newValue: string | null
  status: SkillTextStatus
  places: SkillTextPlace[]
  locales: string[]
}

/** A change told in words, such as a rework, that no number rewrite covers. */
export interface SkillTextMechanic {
  changeId: string
  changeSetId: string
  mechanicKey: string | null
  description: string | null
}

export interface SkillTextPatch {
  patchVariantId: string
  patchCode: string
  lines: SkillTextLine[]
  mechanics: SkillTextMechanic[]
}

/** The later patches whose recorded changes alter a published revision's skill text, oldest first. */
export interface SkillTextView {
  revisionId: string
  patchVariantId: string
  patchCode: string
  /** Readers of the newest patch see this revision, so a draft can bring it forward. */
  newest: boolean
  patches: SkillTextPatch[]
}

export interface SkillTextDraft {
  revision: Revision
  patches: SkillTextPatch[]
}
