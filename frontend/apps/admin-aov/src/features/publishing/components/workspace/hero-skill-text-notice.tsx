import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, FilePlus2, PencilLine, ScrollText } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { cn } from "@aov/ui/lib/utils"
import { formatPatchValue } from "@aov/ui/lib/patch-value"
import { backendRequest } from "@/app/auth/session"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import type { Revision, Skill } from "@/lib/hero-types"
import { skillLabel } from "../../model/skills/hero-skills"
import { patchLabel } from "../catalog/timeline-model"
import { SKILL_FIELD_LABELS, skillFieldLabel } from "../../model/skills/skill-field-labels"
import {
  SKILL_TEXT_PLACES,
  SKILL_TEXT_STATUS,
  needsHand,
  patchesUpTo,
  tallySkillText,
} from "../../model/skills/skill-text-catch-up"
import type { SkillTextLine, SkillTextPatch } from "@/lib/skill-text"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const api = createPublishingApi(backendRequest)

/**
 * The revision whose report the notice reads: a published one is compared with the patches after it, and a game-patch
 * draft shows what bringing its source forward to the draft's patch wrote, and what is left to write by hand.
 */
function reportSource(revision: Revision) {
  if (revision.state === "PUBLISHED" && revision.effectiveFromPatchVariantId) return revision.id
  if (
    revision.state === "DRAFT" &&
    revision.cause === "GAME_PATCH" &&
    revision.sourceRevisionId &&
    revision.effectiveFromPatchVariantId
  )
    return revision.sourceRevisionId
  return null
}

/**
 * Says when a hero's skill text misses the numbers recorded for later patches, and opens a draft with them written
 * (ADR-016, 2026-12-02 addendum). On that draft it lists what was written and what an editor still writes by hand.
 */
export function HeroSkillTextNotice({
  revision,
  skills,
  busy,
  onDraft,
  openDraftNo,
  onOpenDraft,
}: {
  revision: Revision
  skills: readonly Skill[]
  busy?: boolean
  /** Offered to an editor while the ruleset holds no draft. */
  onDraft?: (patchVariantId: string) => void
  /** Offered instead when the ruleset already holds a draft. */
  openDraftNo?: number
  onOpenDraft?: () => void
}) {
  const source = reportSource(revision)
  const report = useQuery({
    queryKey: publishingKeys.skillText(revision.heroId, source),
    queryFn: () => api.skillText(revision.heroId, source!),
    enabled: !!source,
    retry: false,
  })
  if (!report.data) return null
  const drafted = revision.state === "DRAFT"
  const patches = drafted
    ? patchesUpTo(report.data.patches, revision.effectiveFromPatchVariantId)
    : report.data.newest
      ? report.data.patches
      : []
  const latest = patches.at(-1)
  if (!latest) return null
  const { written, byHand } = tallySkillText(patches)

  const facts = drafted
    ? [
        written ? `Đã thay ${written} số` : "Chưa thay số nào",
        byHand ? `Còn ${byHand} chỗ viết tay` : "Không còn chỗ viết tay",
      ]
    : [
        patches.length > 1 ? `${patches.length} bản cập nhật` : null,
        written ? `${written} số tự thay được` : null,
        byHand ? `${byHand} chỗ cần viết tay` : null,
      ].filter(Boolean)

  return (
    <section
      aria-label={drafted ? "Số liệu kỹ năng của bản nháp" : "Mô tả chiêu chưa theo bản mới"}
      className={cn(
        "overflow-hidden rounded-xl border",
        drafted ? "border-(--aov-info)/30 bg-(--aov-info-soft)" : "border-(--aov-warning)/30 bg-(--aov-warning-soft)",
      )}
    >
      {/* The action sits under the text on a phone and beside it on a wider screen. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:p-4 [&>button]:col-start-2 [&>button]:justify-self-start sm:[&>button]:col-start-3 sm:[&>button]:row-start-1">
        <ScrollText
          aria-hidden
          className={cn("mt-0.5 size-4 shrink-0", drafted ? "text-(--aov-info)" : "text-(--aov-warning)")}
        />
        <div className="min-w-0">
          <h2 className="type-label">
            {drafted
              ? `Nháp theo bản ${patchLabel(latest.patchCode)}`
              : `Mô tả chiêu chưa theo bản ${patchLabel(latest.patchCode)}`}
          </h2>
          <p className="type-meta mt-0.5">
            <MetaFacts facts={facts.map((value, at) => ({ key: `${at}`, value }))} />
          </p>
        </div>
        {!drafted && onDraft && (
          <Button size="sm" disabled={busy} onClick={() => onDraft(latest.patchVariantId)}>
            <FilePlus2 className="size-4" />
            <span>
              Tạo nháp<span className="hidden sm:inline"> theo bản {patchLabel(latest.patchCode)}</span>
            </span>
          </Button>
        )}
        {!drafted && !onDraft && openDraftNo !== undefined && onOpenDraft && (
          <Button size="sm" variant="outline" disabled={busy} onClick={onOpenDraft}>
            Mở nháp #{openDraftNo}
          </Button>
        )}
      </div>
      <details className="group border-t border-current/10 bg-background/60" open={drafted && byHand > 0}>
        <summary className="type-meta cursor-pointer list-none px-3 py-2 sm:px-4">
          <span className="group-open:hidden">Xem từng dòng</span>
          <span className="hidden group-open:inline">Thu gọn</span>
        </summary>
        <div className="space-y-3 px-3 pb-3 sm:px-4">
          {patches.map((patch) => (
            <PatchLines key={patch.patchVariantId} patch={patch} skills={skills} titled={patches.length > 1} />
          ))}
        </div>
      </details>
    </section>
  )
}

function PatchLines({ patch, skills, titled }: { patch: SkillTextPatch; skills: readonly Skill[]; titled: boolean }) {
  return (
    <div className="space-y-1.5">
      {titled && <h3 className="type-meta">Bản {patchLabel(patch.patchCode)}</h3>}
      <ul className="divide-y rounded-lg border bg-background">
        {patch.lines.map((line) => (
          <NumberLine key={line.changeId} line={line} skills={skills} />
        ))}
        {patch.mechanics.map((mechanic) => (
          <li key={mechanic.changeId} className="grid gap-1 p-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="type-label">{mechanic.mechanicKey || "Cơ chế"}</span>
              <HandChip>Viết tay</HandChip>
            </div>
            {mechanic.description && <p className="type-meta leading-5">{mechanic.description}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function NumberLine({ line, skills }: { line: SkillTextLine; skills: readonly Skill[] }) {
  const skill = skills.find((item) => item.skillKey === line.skillKey)
  const written = line.status === "APPLIED"
  return (
    <li className="grid gap-1 p-2.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="type-label">
          {skill ? skillLabel(skill) : line.skillKey}: {fieldLabel(line.fieldKey)}
        </span>
        {needsHand(line) ? (
          <HandChip>{SKILL_TEXT_STATUS[line.status]}</HandChip>
        ) : (
          <span
            className={cn(
              "type-meta rounded-full px-1.5",
              written ? "bg-(--aov-success-soft) text-(--aov-success)" : "bg-muted",
            )}
          >
            {SKILL_TEXT_STATUS[line.status]}
            {written && line.places.length > 0 && ` ${line.places.map((place) => SKILL_TEXT_PLACES[place]).join(", ")}`}
          </span>
        )}
      </div>
      <p className="type-meta flex flex-wrap items-center gap-1 leading-5 break-words">
        <span>{formatPatchValue(line.oldValue ?? "—")}</span>
        <ArrowRight aria-label="thành" className="size-3 shrink-0" />
        <span className="text-foreground">{formatPatchValue(line.newValue ?? "—")}</span>
      </p>
    </li>
  )
}

/** An editor reads the code of a field the labels do not name yet, rather than a vague "other". */
function fieldLabel(key: string) {
  const field = key.split(".").at(-1) ?? key
  return Object.hasOwn(SKILL_FIELD_LABELS, field) ? skillFieldLabel(key) : key
}

function HandChip({ children }: { children: ReactNode }) {
  return (
    <span className="type-meta inline-flex items-center gap-1 rounded-full bg-(--aov-warning-soft) px-1.5 text-(--aov-warning)">
      <PencilLine aria-hidden className="size-3" />
      {children}
    </span>
  )
}
