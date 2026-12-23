import { useState } from "react"
import { CircleCheck, FileUp, Info, PencilLine, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem, DropdownMenuSeparator } from "@aov/ui/components/dropdown-menu"
import { LocalTime } from "@aov/ui/components/local-time"
import { marketName } from "@aov/ui/lib/locale-text"
import { useSession } from "@/app/auth/auth-gate"
import { confirmAction } from "@/components/confirm-dialog"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { ToolSheet } from "@/components/tool-sheet"
import { captureDay } from "@/lib/capture-day"
import { ImportDialog } from "./import-dialog"
import type { RankingDetail, RankingSummary } from "./ranking-api"
import { namesOf, openNumbers } from "./ranking-model"
import { useSnapshotActions } from "./use-ranking"

/** The way of a snapshot to the Wiki, and what is done to it now and then. */
export function SnapshotTools({
  snapshots,
  detail,
  unsaved,
  onOpenNumbers,
  onSelect,
}: {
  snapshots: readonly RankingSummary[]
  /** None before there is a snapshot to read. */
  detail: RankingDetail | null
  unsaved: boolean
  /** Shows the numbers nobody has settled. */
  onOpenNumbers?: () => void
  onSelect: (id: string | null) => void
}) {
  const canWrite = useSession().actor?.capabilities.includes("hero:write") ?? false
  const actions = useSnapshotActions()
  const [shown, setShown] = useState<"import" | "about" | null>(null)
  const open = detail ? openNumbers(detail).count : 0

  const publish = async (snapshot: RankingDetail) => {
    const { heroes, count } = openNumbers(snapshot)
    const accepted = await confirmAction({
      title: `Đưa số liệu ${captureDay(snapshot.capturedAt, snapshot.sourceTimeZone)} lên Wiki?`,
      description: count
        ? `${count} số của ${namesOf(heroes)} để trống. Nhập sau vẫn được.`
        : `${snapshot.heroCount} tướng ở ${marketName(snapshot.regionCode, "vi-VN")}.`,
      confirmLabel: "Đưa lên Wiki",
      tone: "publish",
    })
    if (accepted) actions.confirm.mutate(snapshot, { onSuccess: () => toast.success("Số liệu đã lên Wiki") })
  }
  const remove = async (snapshot: RankingDetail) => {
    const accepted = await confirmAction({
      title: `Xóa số liệu ${captureDay(snapshot.capturedAt, snapshot.sourceTimeZone)}?`,
      description: snapshot.confirmedAt
        ? "Wiki cũng không còn số liệu ngày này. Ảnh gốc trong Tệp nguồn vẫn còn."
        : "Ảnh gốc trong Tệp nguồn vẫn còn.",
      confirmLabel: "Xóa số liệu",
    })
    if (accepted) actions.remove.mutate(snapshot, { onSuccess: () => onSelect(null) })
  }

  return (
    <>
      {detail &&
        (detail.confirmedAt ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 type-label text-muted-foreground">
            <CircleCheck aria-hidden className="size-4" /> Đang trên Wiki
          </span>
        ) : (
          <Button
            type="button"
            disabled={!canWrite || unsaved || actions.confirm.isPending}
            title={unsaved ? "Lưu các số đã gõ trước" : undefined}
            onClick={() => void publish(detail)}
          >
            Đưa lên Wiki
          </Button>
        ))}
      <PageActionsMenu label="Thao tác với số liệu">
        <DropdownMenuItem disabled={!canWrite} onSelect={() => setShown("import")}>
          <FileUp /> Nhập số liệu
        </DropdownMenuItem>
        {detail && (
          <>
            {!!detail.confirmedAt && open > 0 && (
              <DropdownMenuItem onSelect={onOpenNumbers}>
                <PencilLine /> Nhập {open} số còn trống
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setShown("about")}>
              <Info /> Về số liệu này
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={!canWrite} onSelect={() => void remove(detail)}>
              <Trash2 /> Xóa số liệu
            </DropdownMenuItem>
          </>
        )}
      </PageActionsMenu>
      {detail && (
        <ToolSheet title="Về số liệu này" open={shown === "about"} onClose={() => setShown(null)}>
          <About snapshot={detail} />
        </ToolSheet>
      )}
      {shown === "import" && (
        <ImportDialog
          open
          snapshots={snapshots}
          onOpenChange={(next) => setShown(next ? "import" : null)}
          onImported={onSelect}
        />
      )}
    </>
  )
}

function About({ snapshot }: { snapshot: RankingDetail }) {
  const facts = [
    {
      label: "Cập nhật",
      value: (
        <LocalTime
          value={snapshot.capturedAt}
          sourceTimeZone={snapshot.sourceTimeZone}
          format={{ day: "2-digit", month: "2-digit", year: "numeric" }}
        />
      ),
    },
    { label: "Kỳ thống kê", value: snapshot.periodLabel ?? "Chưa ghi" },
    { label: "Chế độ", value: snapshot.modeLabel },
    { label: "Khu vực", value: marketName(snapshot.regionCode, "vi-VN") },
    { label: "Số tướng", value: snapshot.heroCount },
    { label: "Ảnh gốc", value: snapshot.images.length ? `${snapshot.images.length} ảnh` : "Không kèm" },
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
      {snapshot.sourceNote && <p className="border-t pt-3 type-meta">{snapshot.sourceNote}</p>}
    </>
  )
}
