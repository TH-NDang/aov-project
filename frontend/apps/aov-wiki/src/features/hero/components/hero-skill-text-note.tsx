import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { HeroDerivedSkillText, HeroLaterObservation } from "../../../lib/hero-api"
import { PatchName } from "../../../components/hero-patch-name"
import { derivedSkillTextLine } from "../../../lib/hero-skill-text"

/**
 * Says how the skill text relates to the patch being read (ADR-016, 2026-12-02 addendum): at an earlier patch its
 * numbers were worked back from the patch notes, and at a later one the text has not caught up with a patch's notes.
 * It reads as a line under the version picker, beside the note on a later observation.
 */
export function HeroSkillTextNote({
  derived,
  behind,
}: {
  derived?: HeroDerivedSkillText
  behind?: HeroLaterObservation
}) {
  const { options, shownPatch } = useWikiContext()
  const text = useWikiText()
  if (derived) {
    const line = derivedSkillTextLine(derived, text)
    return (
      line && (
        <p className="wiki-hero-scope-note" role="note">
          <WikiIcon name="updates" size={16} />
          <span>{line}</span>
        </p>
      )
    )
  }
  if (!behind) return null
  const patch = [shownPatch, ...(options?.patches ?? [])].find((row) => row?.id === behind.patchVariantId)
  return (
    <p className="wiki-hero-scope-note" role="note">
      <WikiIcon name="updates" size={16} />
      <span>
        {text("Mô tả kỹ năng chưa cập nhật theo bản ", "The ability text is not updated for ")}
        {patch ? <PatchName patch={patch} /> : behind.patchCode}
        {text("; số liệu có thể đã khác.", " yet; some numbers may differ.")}
      </span>
    </p>
  )
}
