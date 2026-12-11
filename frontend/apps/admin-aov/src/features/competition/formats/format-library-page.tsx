import { useState } from "react"
import { Link, useSearchParams } from "react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { formatStageOf, type FormatTemplate } from "@aov/community-contracts"
import { ChevronLeft, CopyPlus, LayoutTemplate, Pencil, Plus, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { Skeleton } from "@aov/ui/components/skeleton"
import { cn } from "@aov/ui/lib/utils"
import { confirmAction } from "@/components/confirm-dialog"
import { PageHeader } from "@/components/page-header"
import { useRecords } from "@/features/esports/data/use-esports-data"
import { AccessGate, EsportsPage, type Access } from "@/features/esports/pages/esports-shell"
import { dateLabel } from "@/lib/schedule-date"
import { formatError, formatTemplateApi, formatTemplateKeys } from "../format-template-api"
import { STANDING_NAMES, standingOfUse } from "../model/format-templates"
import { STAGE_TEMPLATES, STAGE_TEMPLATE_LABELS, templateStages } from "../model/stage-templates"
import { Chip, Notice, Panel, type Tone } from "../workspace/parts"
import { FormatEditorSheet, type FormatDraft } from "./format-editor-sheet"
import { FormatFlow, FormatSequence } from "./format-flow"
import { MetaCount } from "@aov/ui/components/meta-facts"

const STANDING_TONES: Record<ReturnType<typeof standingOfUse>, Tone> = { same: "ok", differs: "warn", changed: "info" }

/**
 * The shared formats (spec 04, shared formats): a format is written once and many seasons use it. A tournament copies
 * its rules and remembers it; changing a format here never rewrites a tournament.
 */
export function FormatLibraryPage() {
  return <AccessGate>{(access) => <FormatLibrary access={access} />}</AccessGate>
}

function FormatLibrary({ access }: { access: Access }) {
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState<FormatDraft | null>(null)
  const templates = useQuery({ queryKey: formatTemplateKeys.list(access.actorKey), queryFn: formatTemplateApi.list })
  const tournaments = useRecords("tournaments")
  const list = templates.data ?? []
  const picked = params.get("format")
  const format = list.find((entry) => entry.id === picked) ?? (picked ? undefined : list[0])
  const nameOf = (id: string) => tournaments.data?.find((row) => row.id === id)?.content.name ?? "Giải không còn"
  const open = (id: string | null) => setParams(id ? { format: id } : {}, { replace: !id })
  const start = (template: (typeof STAGE_TEMPLATES)[number]) =>
    setDraft({ name: STAGE_TEMPLATE_LABELS[template], stages: templateStages(template, "").map(formatStageOf) })

  return (
    <EsportsPage>
      <PageHeader
        title="Thể thức"
        description="Lưu một lần, nhiều giải dùng lại. Sửa mẫu không đổi giải đã chép."
        actions={
          access.canWrite && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button">
                  <Plus aria-hidden /> Thể thức mới
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {STAGE_TEMPLATES.map((template) => (
                  <DropdownMenuItem key={template} onSelect={() => start(template)}>
                    <LayoutTemplate aria-hidden /> {STAGE_TEMPLATE_LABELS[template]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />
      {templates.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : templates.isError ? (
        <Notice tone="warn">{formatError(templates.error)}</Notice>
      ) : !list.length ? (
        <Notice>Chưa có thể thức. Tạo mới ở đây, hoặc mở một giải và bấm "Lưu thành mẫu" ở tab Thiết lập.</Notice>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <ul className={cn("grid gap-2", picked && "max-lg:hidden")} aria-label="Các thể thức">
            {list.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  aria-current={entry.id === format?.id ? "true" : undefined}
                  className={cn(
                    "grid w-full gap-1.5 rounded-lg border bg-card p-3 text-left hover:border-primary/60",
                    entry.id === format?.id && "border-primary bg-(--aov-accent-soft)",
                  )}
                  onClick={() => open(entry.id)}
                >
                  <span className="flex items-center gap-2">
                    <span className="type-label min-w-0 flex-1 truncate">{entry.name}</span>
                    <Chip>{entry.uses.length} giải</Chip>
                  </span>
                  <FormatSequence stages={entry.stages} />
                  {entry.uses.length > 0 && (
                    <span className="type-meta truncate">
                      {entry.uses.map((use) => nameOf(use.tournamentId)).join(", ")}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <div className={cn("grid min-w-0 gap-2", !picked && "max-lg:hidden")}>
            <Button type="button" variant="ghost" className="justify-self-start lg:hidden" onClick={() => open(null)}>
              <ChevronLeft aria-hidden /> Tất cả thể thức
            </Button>
            {format ? (
              <FormatDetail
                access={access}
                format={format}
                nameOf={nameOf}
                onEdit={setDraft}
                onRemoved={() => open(null)}
              />
            ) : (
              <Notice tone="warn">Thể thức này đã bị bỏ.</Notice>
            )}
          </div>
        </div>
      )}
      {draft && (
        <FormatEditorSheet
          actorKey={access.actorKey}
          draft={draft}
          onSaved={(saved) => open(saved.id)}
          onClose={() => setDraft(null)}
        />
      )}
    </EsportsPage>
  )
}

function FormatDetail({
  access,
  format,
  nameOf,
  onEdit,
  onRemoved,
}: {
  access: Access
  format: FormatTemplate
  nameOf: (tournamentId: string) => string
  onEdit: (draft: FormatDraft) => void
  onRemoved: () => void
}) {
  const client = useQueryClient()
  const remove = useMutation({
    mutationFn: () => formatTemplateApi.remove(format.id),
    meta: { successMessage: "Đã bỏ thể thức." },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: formatTemplateKeys.list(access.actorKey) })
      onRemoved()
    },
  })
  const confirmRemove = async () => {
    const confirmed = await confirmAction({
      title: `Bỏ thể thức ${format.name}?`,
      description: format.uses.length
        ? `${format.uses.length} giải đang dùng vẫn giữ luật đã chép và tên mẫu.`
        : "Chưa giải nào dùng thể thức này.",
      confirmLabel: "Bỏ thể thức",
    })
    if (confirmed) remove.mutate()
  }

  return (
    <Panel
      title={format.name}
      meta={`Sửa ${dateLabel(format.updatedAt)}${format.editedByName ? ` bởi ${format.editedByName}` : ""}`}
      action={
        access.canWrite && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" className="text-destructive" onClick={() => void confirmRemove()}>
              <Trash2 aria-hidden /> Bỏ
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onEdit({ name: `${format.name} (bản sao)`, note: format.note, stages: format.stages })}
            >
              <CopyPlus aria-hidden /> Nhân đôi
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onEdit({ template: format, name: format.name, note: format.note, stages: format.stages })}
            >
              <Pencil aria-hidden /> Sửa
            </Button>
          </div>
        )
      }
    >
      <div className="grid gap-4 p-4">
        {format.note && <p className="type-body">{format.note}</p>}
        <FormatFlow stages={format.stages} />
        <section className="grid gap-2" aria-label="Dùng ở">
          <h3 className="type-label text-muted-foreground">
            Dùng ở
            <MetaCount value={format.uses.length} />
          </h3>
          {format.uses.length ? (
            <ul className="divide-y rounded-lg border">
              {format.uses.map((use) => {
                const standing = standingOfUse(use, format)
                return (
                  <li key={use.tournamentId} className="flex min-h-11 flex-wrap items-center gap-2 px-3 py-2">
                    <Link
                      className="type-body min-w-0 flex-1 truncate hover:underline"
                      to={`/tournaments/${use.tournamentId}?step=format`}
                    >
                      {nameOf(use.tournamentId)}
                    </Link>
                    <Chip tone={STANDING_TONES[standing]}>{STANDING_NAMES[standing]}</Chip>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="type-meta">Chưa giải nào dùng. Mở một giải, tab Thiết lập, bấm "Chọn thể thức".</p>
          )}
        </section>
      </div>
    </Panel>
  )
}
