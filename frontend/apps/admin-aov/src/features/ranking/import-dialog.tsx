import { marketName } from "@aov/ui/lib/locale-text"
import { CaptureImportDialog } from "@/components/capture-import-dialog"
import { fetchCaptureSet, type RankingSummary } from "./ranking-api"
import { useCaptureSets, useSnapshotActions } from "./use-ranking"

/** Brings in a ranking snapshot read from the screenshots of the in-game statistics. */
export function ImportDialog({
  open,
  snapshots,
  onOpenChange,
  onImported,
}: {
  open: boolean
  snapshots: readonly RankingSummary[]
  onOpenChange: (open: boolean) => void
  onImported: (id: string) => void
}) {
  const sets = useCaptureSets()
  const { importSet } = useSnapshotActions()
  return (
    <CaptureImportDialog
      open={open}
      title="Nhập số liệu Meta tướng"
      description="Bộ ảnh đã đọc nằm trong Ảnh và tệp › Tệp nguồn. Số còn trống là những số không có trên ảnh hoặc đọc chưa chắc."
      emptyText="Chưa có bộ ảnh Meta tướng nào trong Tệp nguồn."
      sets={sets}
      importedCodes={snapshots.map((snapshot) => snapshot.code)}
      describe={(set) => ({
        name: `${set.modeLabel}, ${marketName(set.regionCode, "vi-VN")}`,
        counts: `${set.heroes} tướng, ${set.images} ảnh, ${set.needsReview} số còn trống`,
      })}
      importSet={async (capturedOn) => importSet.mutateAsync(await fetchCaptureSet(capturedOn))}
      onOpenChange={onOpenChange}
      onImported={onImported}
    />
  )
}
