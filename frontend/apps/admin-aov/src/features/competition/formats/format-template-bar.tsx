import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { formatStageOf, stagesByFormat, type FormatTemplate } from "@aov/community-contracts"
import { BookmarkPlus, LayoutTemplate, RotateCcw, Unlink } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { confirmAction } from "@/components/confirm-dialog"
import { formatTemplateApi, formatTemplateKeys } from "../format-template-api"
import { STANDING_NAMES, formatStanding } from "../model/format-templates"
import { Chip, type Tone, type Workspace } from "../workspace/parts"
import { FormatEditorSheet, type FormatDraft } from "./format-editor-sheet"
import { FormatPickSheet } from "./format-pick-sheet"
import { MetaCount } from "@aov/ui/components/meta-facts"

const TONES: Record<keyof typeof STANDING_NAMES, Tone> = {
  same: "ok",
  differs: "warn",
  changed: "info",
  removed: "neutral",
}

/**
 * Which shared format the tournament follows and how it stands with it, under the stages: the same
 * rules, rules of its own, or a format changed since it was copied. Applying a format copies its rules and remembers
 * it; nothing changes until the draft is saved.
 */
export function FormatTemplateBar({ ws }: { ws: Workspace }) {
  const { plan } = ws
  const [picking, setPicking] = useState(false)
  const [draft, setDraft] = useState<FormatDraft | null>(null)
  const templates = useQuery({ queryKey: formatTemplateKeys.list(ws.access.actorKey), queryFn: formatTemplateApi.list })
  const standing = templates.data && formatStanding(plan, templates.data)
  const ref = plan.formatTemplate

  /** Copies the format's rules into the draft and remembers it, after saying what changes. */
  const apply = async (template: FormatTemplate, differences: string[] = []) => {
    const stages = stagesByFormat(template.stages, plan)
    if (!stages) return
    if (plan.stages.length) {
      const confirmed = await confirmAction({
        title: `Dùng thể thức ${template.name}?`,
        description: differences.length
          ? `${differences.join("; ")}. Hoàn tác được trước khi lưu.`
          : `${plan.stages.map((stage) => stage.name).join(", ")} → ${stages.map((stage) => stage.name).join(", ")}. Hoàn tác được trước khi lưu.`,
        confirmLabel: "Dùng thể thức",
      })
      if (!confirmed) return
    }
    ws.changeAll({ stages, formatTemplate: { id: template.id, version: template.version, name: template.name } })
    setPicking(false)
  }
  const keepsCount = (template: FormatTemplate) => !plan.matches.length || template.stages.length === plan.stages.length
  const saveAs = () => setDraft({ name: ws.entry.content.tournament.name, stages: plan.stages.map(formatStageOf) })

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t px-4 py-2.5">
      <LayoutTemplate className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      {ref ? (
        <span className="type-body flex min-w-0 flex-wrap items-center gap-2">
          Mẫu <b className="type-label">{ref.name}</b>
          {standing && <Chip tone={TONES[standing.kind]}>{STANDING_NAMES[standing.kind]}</Chip>}
        </span>
      ) : (
        <span className="type-body text-muted-foreground">Chưa theo thể thức mẫu</span>
      )}
      {standing && "differences" in standing && (
        <span className="type-meta min-w-0 basis-full sm:basis-auto">
          {standing.differences.slice(0, 2).join(", ")}
          {standing.differences.length > 2 && <MetaCount value={`+${standing.differences.length - 2}`} />}
        </span>
      )}
      <span className="flex-1" />
      {ws.canEdit && (
        <span className="flex flex-wrap gap-2">
          {standing && "differences" in standing && (
            <Button
              type="button"
              variant="outline"
              disabled={!keepsCount(standing.template)}
              title={keepsCount(standing.template) ? undefined : "Giải đã có trận nên cần mẫu cùng số giai đoạn"}
              onClick={() => void apply(standing.template, standing.differences)}
            >
              <RotateCcw aria-hidden /> {standing.kind === "changed" ? "Áp bản mới" : "Đưa về như mẫu"}
            </Button>
          )}
          {standing?.kind === "removed" && (
            <Button type="button" variant="ghost" onClick={() => ws.change("formatTemplate", null)}>
              <Unlink aria-hidden /> Bỏ nhớ mẫu
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => setPicking(true)}>
            <LayoutTemplate aria-hidden /> {ref ? "Đổi" : "Chọn thể thức"}
          </Button>
          {plan.stages.length > 0 && standing?.kind !== "same" && (
            <Button type="button" variant="ghost" size="sm" onClick={saveAs}>
              <BookmarkPlus aria-hidden /> Lưu thành mẫu
            </Button>
          )}
        </span>
      )}
      {picking && (
        <FormatPickSheet
          ws={ws}
          templates={templates.data ?? []}
          loading={templates.isPending}
          usable={keepsCount}
          onPick={(template) => void apply(template)}
          onClose={() => setPicking(false)}
        />
      )}
      {draft && (
        <FormatEditorSheet
          actorKey={ws.access.actorKey}
          draft={draft}
          onSaved={(saved) => ws.change("formatTemplate", { id: saved.id, version: saved.version, name: saved.name })}
          onClose={() => setDraft(null)}
        />
      )}
    </div>
  )
}
