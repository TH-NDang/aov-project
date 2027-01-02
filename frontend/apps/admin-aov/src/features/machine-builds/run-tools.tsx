import { useRef, useState } from "react"
import { FileUp, Info, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem, DropdownMenuSeparator } from "@aov/ui/components/dropdown-menu"
import { LocalTime } from "@aov/ui/components/local-time"
import { builtVersion } from "@aov/ui/lib/machine-build"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { useSession } from "@/app/auth/auth-gate"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { ToolSheet } from "@/components/tool-sheet"
import { captureDay } from "@/lib/capture-day"
import type { MachineRun } from "./machine-builds-api"
import type { MachineBuildRow } from "./machine-builds-model"
import { useApproveBuilds, useDeleteRun, useImportRun } from "./use-machine-builds"

/** Which run is read, letting its listed builds through together, and what is done to a run now and then. */
export function RunTools({
  runs,
  run,
  rows,
  onSelect,
}: {
  runs: readonly MachineRun[]
  run: MachineRun | undefined
  /** The builds as the list is narrowed. */
  rows: readonly MachineBuildRow[]
  onSelect: (id: string | undefined) => void
}) {
  const zone = useUserTimeZone()
  const capabilities = useSession().actor?.capabilities ?? []
  const canWrite = capabilities.includes("hero:write")
  const file = useRef<HTMLInputElement>(null)
  const [about, setAbout] = useState(false)
  const importRun = useImportRun()
  const remove = useDeleteRun()
  const nameOf = (entry: MachineRun) => `Bản ${builtVersion(entry.patchCode)}, tạo ${captureDay(entry.madeAt, zone)}`

  const read = async (chosen: File) => {
    let body: unknown
    try {
      body = JSON.parse(await chosen.text())
    } catch {
      return toast.error(`${chosen.name} không phải tệp JSON đọc được.`)
    }
    importRun.mutate(body, {
      onSuccess: (detail) => {
        toast.success(`Đã nhập ${detail.builds.length} build, tất cả đang chờ duyệt`)
        onSelect(detail.run.id)
      },
    })
  }
  const drop = async (chosen: MachineRun) => {
    const accepted = await confirmAction({
      title: "Xóa lần tạo này?",
      description: chosen.approved
        ? `Mọi build và ghi chú sẽ mất, và ${chosen.approved} build đã duyệt rời Wiki.`
        : "Mọi build và ghi chú của lần tạo sẽ mất.",
      confirmLabel: "Xóa lần tạo",
    })
    if (accepted) remove.mutate(chosen, { onSuccess: () => onSelect(undefined) })
  }
  return (
    <>
      {run &&
        (runs.length > 1 ? (
          <NativeSelect
            aria-label="Lần tạo"
            className="max-w-64 shrink"
            value={run.id}
            onChange={(event) => onSelect(event.target.value)}
          >
            {runs.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {nameOf(entry)}
              </option>
            ))}
          </NativeSelect>
        ) : (
          <span className="type-meta shrink-0 max-[899.98px]:hidden">{nameOf(run)}</span>
        ))}
      {run && capabilities.includes("hero:publish") && <ApproveListed run={run} rows={rows} />}
      <PageActionsMenu label="Thao tác với lần tạo">
        <DropdownMenuItem disabled={!canWrite || importRun.isPending} onSelect={() => file.current?.click()}>
          <FileUp /> Nhập tệp build máy tạo
        </DropdownMenuItem>
        {run && (
          <>
            <DropdownMenuItem onSelect={() => setAbout(true)}>
              <Info /> Về lần tạo này
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={!canWrite} onSelect={() => void drop(run)}>
              <Trash2 /> Xóa lần tạo
            </DropdownMenuItem>
          </>
        )}
      </PageActionsMenu>
      <input
        ref={file}
        type="file"
        hidden
        accept=".json,application/json"
        aria-label="Tệp build máy tạo"
        onChange={(event) => {
          const [chosen] = event.target.files ?? []
          if (chosen) void read(chosen)
          event.target.value = ""
        }}
      />
      {run && (
        <ToolSheet title="Về lần tạo này" open={about} onClose={() => setAbout(false)}>
          <AboutRun run={run} />
        </ToolSheet>
      )}
    </>
  )
}

/** Lets through every waiting build the list shows, so a filter chooses which ones go together. */
function ApproveListed({ run, rows }: { run: MachineRun; rows: readonly MachineBuildRow[] }) {
  const approve = useApproveBuilds(run.id)
  const waiting = rows.flatMap(({ build }) => (build.status === "WAITING" ? [build] : []))
  if (waiting.length < 2) return null
  const ask = async () => {
    const accepted = await confirmAction({
      title: `Duyệt ${waiting.length} build đang hiện trong danh sách?`,
      description: `Chúng lên trang tướng của Wiki ngay, cho người xem bản ${builtVersion(run.patchCode)}.`,
      confirmLabel: `Duyệt ${waiting.length} build`,
    })
    if (accepted)
      approve.mutate(waiting, { onSuccess: ({ builds }) => toast.success(`Đã duyệt ${builds.length} build`) })
  }
  return (
    <Button
      type="button"
      variant="outline"
      className="shrink-0"
      disabled={approve.isPending}
      onClick={() => void ask()}
    >
      Duyệt {waiting.length} build
    </Button>
  )
}

function AboutRun({ run }: { run: MachineRun }) {
  const facts = [
    { label: "Bản game", value: builtVersion(run.patchCode) },
    { label: "Tạo lúc", value: <LocalTime value={run.madeAt} /> },
    {
      label: "Việc duyệt",
      value: `${run.waiting} chờ duyệt, ${run.approved} đã duyệt, ${run.rejected} đã bỏ`,
    },
  ]
  return (
    <>
      <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-y-2.5 pt-3">
        {facts.map(({ label, value }) => (
          <div key={label} className="contents">
            <dt className="type-label text-muted-foreground">{label}</dt>
            <dd className="type-body">{value}</dd>
          </div>
        ))}
      </dl>
      {run.note && <p className="border-t pt-3 type-body">{run.note}</p>}
    </>
  )
}
