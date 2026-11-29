import { useState } from "react"
import { formatStageOf, type FormatTemplate } from "@aov/community-contracts"
import { Check } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"
import { Skeleton } from "@aov/ui/components/skeleton"
import { cn } from "@aov/ui/lib/utils"
import { confirmAction } from "@/components/confirm-dialog"
import { STAGE_TEMPLATES, STAGE_TEMPLATE_LABELS, templateStages } from "../model/stage-templates"
import { Chip, Notice, type Workspace } from "../workspace/parts"
import { FormatSequence } from "./format-flow"

/**
 * Picks the shared format a tournament follows. A tournament with matches keeps its stages, so it can take only a
 * format with as many of them. A plain pattern sets the stages without remembering a format.
 */
export function FormatPickSheet({
  ws,
  templates,
  loading,
  usable,
  onPick,
  onClose,
}: {
  ws: Workspace
  templates: FormatTemplate[]
  loading: boolean
  usable: (template: FormatTemplate) => boolean
  onPick: (template: FormatTemplate) => void
  onClose: () => void
}) {
  const [chosen, setChosen] = useState(
    () => templates.find((entry) => entry.id === ws.plan.formatTemplate?.id && usable(entry))?.id ?? "",
  )
  const picked = templates.find((entry) => entry.id === chosen)
  const plan = ws.plan
  const pattern = async (template: (typeof STAGE_TEMPLATES)[number]) => {
    const stages = templateStages(template, plan.sourceUrl)
    if (plan.stages.length) {
      const confirmed = await confirmAction({
        title: "Thay các giai đoạn bằng khung này?",
        description: `${plan.stages.map((entry) => entry.name).join(", ")} → ${stages.map((entry) => entry.name).join(", ")}. Hoàn tác được trước khi lưu.`,
        confirmLabel: "Dùng khung",
      })
      if (!confirmed) return
    }
    ws.changeAll({ stages, formatTemplate: null })
    onClose()
  }

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b p-6 pr-12">
          <SheetTitle className="type-section-title">Chọn thể thức</SheetTitle>
          <SheetDescription className="type-meta">Giải chép luật của mẫu và nhớ mẫu đã chọn.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-6">
          {loading ? (
            <Skeleton className="h-40 rounded-lg" />
          ) : templates.length ? (
            <ul className="grid gap-2" role="radiogroup" aria-label="Thể thức dùng chung">
              {templates.map((entry) => {
                const allowed = usable(entry)
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={entry.id === chosen}
                      disabled={!allowed}
                      className={cn(
                        "grid w-full gap-1.5 rounded-lg border p-3 text-left enabled:hover:border-primary/60 disabled:opacity-60",
                        entry.id === chosen && "border-primary bg-(--aov-accent-soft)",
                      )}
                      onClick={() => setChosen(entry.id)}
                    >
                      <span className="flex items-center gap-2">
                        <span className="type-label min-w-0 flex-1 truncate">{entry.name}</span>
                        {entry.id === plan.formatTemplate?.id && <Chip tone="gold">Đang dùng</Chip>}
                        <Chip>{entry.uses.length} giải</Chip>
                      </span>
                      <FormatSequence stages={entry.stages} />
                      {!allowed && (
                        <span className="type-meta">Giải đã có trận nên cần mẫu {plan.stages.length} giai đoạn.</span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <Notice>Thư viện chưa có thể thức. Bấm "Lưu thành mẫu" để lưu thể thức của giải này.</Notice>
          )}
          {!plan.matches.length && (
            <section className="grid gap-2" aria-label="Khung dựng sẵn">
              <h3 className="type-label text-muted-foreground">Khung dựng sẵn, không nhớ mẫu</h3>
              <div className="grid gap-1">
                {STAGE_TEMPLATES.map((template) => (
                  <button
                    key={template}
                    type="button"
                    className="grid min-h-11 gap-0.5 rounded-md px-2 py-1.5 text-left hover:bg-muted"
                    onClick={() => void pattern(template)}
                  >
                    <span className="type-body">{STAGE_TEMPLATE_LABELS[template]}</span>
                    <FormatSequence stages={templateStages(template, "").map(formatStageOf)} />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t bg-background p-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="button" disabled={!picked} onClick={() => picked && onPick(picked)}>
            <Check aria-hidden /> {picked ? `Dùng ${picked.name}` : "Dùng mẫu"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
