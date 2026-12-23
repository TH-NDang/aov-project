import { useState } from "react"
import { CircleCheck, FileUp, ImagePlus, Info, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem, DropdownMenuSeparator } from "@aov/ui/components/dropdown-menu"
import { LocalTime } from "@aov/ui/components/local-time"
import { marketName } from "@aov/ui/lib/locale-text"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { useSession } from "@/app/auth/auth-gate"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { ToolSheet } from "@/components/tool-sheet"
import { captureDay } from "@/lib/capture-day"
import type { CaptureDetail, CaptureSummary } from "./builds-api"
import { nextHeroToReview } from "./builds-model"
import { ImportDialog } from "./import-dialog"
import type { BuildPictures } from "./use-build-pictures"
import { useCaptureActions } from "./use-builds"

const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

/** Captures by their day, with only the source or the server that tells some of them apart. */
function captureNames(captures: CaptureSummary[], zone: string) {
  const differ = (of: (capture: CaptureSummary) => string) => new Set(captures.map(of)).size > 1
  const sources = differ((capture) => capture.sourceLabel)
  const regions = differ((capture) => capture.regionCode)
  return (capture: CaptureSummary) =>
    [
      `Chụp ${captureDay(capture.capturedAt, zone)}`,
      sources && capture.sourceLabel,
      regions && marketName(capture.regionCode, "vi-VN"),
    ]
      .filter(Boolean)
      .join(", ")
}

/** Which capture is read, its way to the Wiki, and what is done to it now and then. */
export function CaptureTools({
  captures,
  selected,
  detail,
  pictures,
  onSelect,
  onHero,
}: {
  captures: CaptureSummary[]
  selected: CaptureSummary | null
  detail: CaptureDetail | undefined
  /** None until the capture has loaded. */
  pictures: BuildPictures | null
  onSelect: (id: string | null) => void
  onHero: (heroId: string) => void
}) {
  const zone = useUserTimeZone()
  const capabilities = useSession().actor?.capabilities ?? []
  const canWrite = capabilities.includes("hero:write")
  const canPublish = capabilities.includes("hero:publish")
  const actions = useCaptureActions()
  const [open, setOpen] = useState<"import" | "about" | null>(null)
  const nameOf = captureNames(captures, zone)

  const publish = async (capture: CaptureSummary) => {
    const accepted = await confirmAction({
      title: "Đưa lần chụp này lên Wiki?",
      description: `${capture.buildCount} bộ của ${capture.heroCount} tướng sẽ hiện ở trang tướng, thay cho lần chụp trước.`,
      confirmLabel: "Đưa lên Wiki",
    })
    if (accepted) actions.confirm.mutate(capture, { onSuccess: () => toast.success("Build đề cử đã lên Wiki") })
  }
  const remove = async (capture: CaptureSummary) => {
    const accepted = await confirmAction({
      title: "Xóa lần chụp này?",
      description: "Mọi bộ và ghi chú của lần chụp sẽ mất. Ảnh gốc trong Tệp nguồn vẫn còn.",
      confirmLabel: "Xóa lần chụp",
    })
    if (accepted) actions.remove.mutate(capture, { onSuccess: () => onSelect(null) })
  }
  const review = () => {
    const next = detail && nextHeroToReview(detail, null)
    if (next) onHero(next.heroId)
  }
  return (
    <>
      {selected && (
        <>
          {captures.length > 1 ? (
            <NativeSelect
              aria-label="Lần chụp"
              className="max-w-64 shrink"
              value={selected.id}
              onChange={(event) => onSelect(event.target.value)}
            >
              {captures.map((capture) => (
                <option key={capture.id} value={capture.id}>
                  {nameOf(capture)}
                </option>
              ))}
            </NativeSelect>
          ) : (
            <span className="type-meta shrink-0">{nameOf(selected)}</span>
          )}
          {selected.confirmedAt ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 type-label text-muted-foreground">
              <CircleCheck aria-hidden className="size-4" /> Đang trên Wiki
            </span>
          ) : selected.needsReviewCount ? (
            // A phone has the list with its own filter for these right below.
            <Button
              type="button"
              variant="outline"
              className="max-[899.98px]:hidden"
              disabled={!detail}
              onClick={review}
            >
              Duyệt {selected.needsReviewCount} bộ
            </Button>
          ) : (
            <Button
              type="button"
              disabled={!canPublish || actions.confirm.isPending}
              title={canPublish ? undefined : "Cần quyền xuất bản tướng"}
              onClick={() => void publish(selected)}
            >
              Đưa lên Wiki
            </Button>
          )}
        </>
      )}
      <PageActionsMenu label="Thao tác với lần chụp">
        <DropdownMenuItem disabled={!canWrite} onSelect={() => setOpen("import")}>
          <FileUp /> Nhập lần chụp
        </DropdownMenuItem>
        {selected && (
          <>
            <DropdownMenuItem disabled={!canWrite || !pictures || pictures.busy} onSelect={() => pictures?.pick()}>
              <ImagePlus /> Thêm ảnh gốc
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!detail} onSelect={() => setOpen("about")}>
              <Info /> Về lần chụp này
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={!canWrite} onSelect={() => void remove(selected)}>
              <Trash2 /> Xóa lần chụp
            </DropdownMenuItem>
          </>
        )}
      </PageActionsMenu>
      {detail && (
        <ToolSheet title="Về lần chụp này" open={open === "about"} onClose={() => setOpen(null)}>
          <AboutCapture capture={detail} />
        </ToolSheet>
      )}
      {open === "import" && (
        <ImportDialog
          open
          captures={captures}
          onOpenChange={(next) => setOpen(next ? "import" : null)}
          onImported={onSelect}
        />
      )}
    </>
  )
}

function AboutCapture({ capture }: { capture: CaptureDetail }) {
  const facts = [
    { label: "Chụp lúc", value: <LocalTime value={capture.capturedAt} sourceTimeZone={capture.sourceTimeZone} /> },
    { label: "Nguồn", value: capture.sourceLabel },
    { label: "Máy chủ", value: marketName(capture.regionCode, "vi-VN") },
    {
      label: "Patch",
      value: capture.patchCode ? (
        <LocalTime value={capture.patchCode} format={DAY} fallback={capture.patchCode} />
      ) : (
        "Chưa biết"
      ),
    },
    { label: "Số lượng", value: `${capture.heroCount} tướng, ${capture.buildCount} bộ` },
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
      {capture.sourceNote && <p className="border-t pt-3 type-meta">{capture.sourceNote}</p>}
    </>
  )
}
