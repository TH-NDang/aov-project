import type { SkillTextLine, SkillTextPatch, SkillTextPlace, SkillTextStatus } from "@/lib/skill-text"

export const SKILL_TEXT_STATUS: Record<SkillTextStatus, string> = {
  APPLIED: "Đã thay",
  UNCHANGED: "Chữ không đổi",
  NOT_FOUND: "Không thấy số cũ",
  AMBIGUOUS: "Số cũ ở nhiều chỗ",
  NOT_READ: "Không đọc được số",
  NO_SKILL: "Không có chiêu này",
}

export const SKILL_TEXT_PLACES: Record<SkillTextPlace, string> = {
  DESCRIPTION: "mô tả",
  LEVEL_TABLE: "bảng cấp",
  COOLDOWN: "hồi chiêu",
  ENERGY_COST: "năng lượng",
}

/** A line the rewrite could not place, which an editor writes by hand. */
export const needsHand = (line: SkillTextLine) => line.status !== "APPLIED" && line.status !== "UNCHANGED"

/** How many numbers were written, and how many lines and reworks are left for an editor. */
export function tallySkillText(patches: readonly SkillTextPatch[]) {
  const lines = patches.flatMap((patch) => patch.lines)
  return {
    written: lines.filter((line) => line.status === "APPLIED").length,
    byHand: lines.filter(needsHand).length + patches.reduce((count, patch) => count + patch.mechanics.length, 0),
  }
}

/**
 * The part of the report a draft at `patchVariantId` covers: every patch up to and including it, or nothing when the
 * report does not reach that patch.
 */
export function patchesUpTo(patches: readonly SkillTextPatch[], patchVariantId: string | null): SkillTextPatch[] {
  const end = patches.findIndex((patch) => patch.patchVariantId === patchVariantId)
  return end < 0 ? [] : patches.slice(0, end + 1)
}
