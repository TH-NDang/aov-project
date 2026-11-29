import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  formatStageOf,
  stageOfFormat,
  type CompetitionStage,
  type FormatStage,
  type FormatTemplate,
} from "@aov/community-contracts"
import { ArrowLeft, ArrowRight, Plus, Save, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"
import { Textarea } from "@aov/ui/components/textarea"
import { cn } from "@aov/ui/lib/utils"
import { Field } from "@/features/community/components/profile-form-primitives"
import { formatError, formatTemplateApi, formatTemplateKeys } from "../format-template-api"
import { freeStageCode, movedStage, templateStages } from "../model/stage-templates"
import { StageFields } from "../workspace/plan-fields"

/** What the editor opens with: a format to change, or the name and stages a new one starts from. */
export type FormatDraft = { template?: FormatTemplate; name: string; note?: string | null; stages: FormatStage[] }

/**
 * Writes a shared format: its name, a short note and the rules of each stage. Tournaments that copied it keep their
 * own rules; the library and their format step then say the format changed.
 */
export function FormatEditorSheet({
  actorKey,
  draft,
  onSaved,
  onClose,
}: {
  actorKey: string
  draft: FormatDraft
  onSaved?: (saved: FormatTemplate) => void
  onClose: () => void
}) {
  const client = useQueryClient()
  const [name, setName] = useState(draft.name)
  const [note, setNote] = useState(draft.note ?? "")
  const [stages, setStages] = useState<CompetitionStage[]>(() => draft.stages.map((rules) => stageOfFormat(rules)))
  const [selected, setSelected] = useState(0)
  const stage = stages[selected] ?? stages[0]
  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), note: note.trim() || null, stages: stages.map(formatStageOf) }
      return draft.template
        ? formatTemplateApi.update(draft.template.id, { ...body, version: draft.template.version })
        : formatTemplateApi.create(body)
    },
    meta: { silent: true, successMessage: draft.template ? "Đã lưu thể thức." : "Đã tạo thể thức." },
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: formatTemplateKeys.list(actorKey) })
      onSaved?.(saved)
      onClose()
    },
  })
  const plan = { stages, matches: [] }
  const add = () => {
    const code = freeStageCode(plan)
    setStages([...stages, { ...templateStages("KNOCKOUT", "")[0]!, code, name: "Giai đoạn mới" }])
    setSelected(stages.length)
  }
  const remove = () => {
    setStages(stages.filter((_, index) => index !== selected))
    setSelected(Math.max(0, selected - 1))
  }
  const move = (offset: -1 | 1) => {
    if (!stage) return
    setStages(movedStage(stages, stage.code, offset))
    setSelected(Math.min(stages.length - 1, Math.max(0, selected + offset)))
  }
  const codes = new Set(stages.map((row) => row.code))
  const ready = name.trim().length > 0 && stages.length > 0 && codes.size === stages.length

  return (
    <Sheet open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-3xl">
        <SheetHeader className="border-b p-6 pr-12">
          <SheetTitle className="type-section-title">{draft.template ? "Sửa thể thức" : "Thể thức mới"}</SheetTitle>
          <SheetDescription className="type-meta">
            Chỉ giữ luật. Đội, ngày, patch và nguồn thuộc từng giải.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Tên" value={name} maxLength={200} onChange={(event) => setName(event.target.value)} />
            <label className="grid gap-2">
              <span className="type-label">Ghi chú</span>
              <Textarea rows={1} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Giai đoạn">
            {stages.map((row, index) => (
              <button
                key={`${row.code}-${index}`}
                type="button"
                role="tab"
                aria-selected={index === selected}
                className={cn(
                  "type-label h-9 rounded-md border px-3",
                  index === selected ? "border-primary bg-(--aov-accent-soft) text-primary" : "hover:bg-muted",
                )}
                onClick={() => setSelected(index)}
              >
                {index + 1}. {row.name}
              </button>
            ))}
            <Button type="button" variant="outline" onClick={add}>
              <Plus aria-hidden /> Giai đoạn
            </Button>
          </div>
          {stage && (
            <div className="space-y-4 rounded-lg border p-4">
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="ghost" disabled={selected === 0} onClick={() => move(-1)}>
                  <ArrowLeft aria-hidden /> Lên trước
                </Button>
                <Button type="button" variant="ghost" disabled={selected >= stages.length - 1} onClick={() => move(1)}>
                  <ArrowRight aria-hidden /> Ra sau
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive"
                  disabled={stages.length < 2}
                  onClick={remove}
                >
                  <Trash2 aria-hidden /> Bỏ
                </Button>
              </div>
              <StageFields
                stage={stage}
                region="VN"
                disabled={false}
                scope="format"
                onChange={(value) => setStages(stages.map((row, index) => (index === selected ? value : row)))}
              />
            </div>
          )}
          {save.error && (
            <p className="type-body text-destructive" role="alert">
              {formatError(save.error)}
            </p>
          )}
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t bg-background p-4">
          <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
            Hủy
          </Button>
          <Button type="button" disabled={!ready || save.isPending} onClick={() => save.mutate()}>
            <Save aria-hidden /> {save.isPending ? "Đang lưu…" : "Lưu thể thức"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
