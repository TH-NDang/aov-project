import { useState } from "react"
import { Pencil, Trash2, Upload } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem, DropdownMenuSeparator } from "@aov/ui/components/dropdown-menu"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { confirmAction } from "@/components/confirm-dialog"
import { EntryPage } from "@/components/entry-page"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { CollectionFormSheet } from "./collection-form-sheet"
import { useDeleteCollection, useSourceCollection, useSourceFiles } from "./files-api"
import { CATEGORY_HINTS, CATEGORY_LABELS, formatCount, formatStorage } from "./files-format"
import { SourceFileGrid } from "./source-file-grid"
import { SourceUploadDialog } from "./source-upload-dialog"
import "./collection-page.css"

/** One collection: what it is, and its files as pictures. */
export function CollectionPage({
  collectionId,
  writable,
  onOpenFile,
  onDeleted,
  onBack,
}: {
  collectionId: string
  writable: boolean
  onOpenFile: (id: string) => void
  onDeleted: () => void
  onBack: () => void
}) {
  const collection = useSourceCollection(collectionId)
  const deletion = useDeleteCollection()
  const [query, setQuery] = useState("")
  const [sheet, setSheet] = useState<"upload" | "edit" | null>(null)
  const files = useSourceFiles(collectionId, query)
  const rows = files.data?.pages.flatMap((page) => page.items) ?? []

  if (collection.isLoadingError)
    return (
      <ErrorState
        className="m-auto p-6"
        message="Không đọc được bộ tệp này; có thể bộ đã bị xóa."
        onRetry={() => void collection.refetch()}
      />
    )
  if (!collection.data) return <LoadingState className="m-auto" />
  const current = collection.data
  const close = () => setSheet(null)

  const remove = async () => {
    const accepted = await confirmAction({
      title: `Xóa bộ "${current.label}"?`,
      description: `${formatCount(current.fileCount)} tệp sẽ rời khỏi danh mục. Tệp nào không còn chỗ nào dùng thì nằm lại trong kho cho tới khi bạn dọn ở "Tệp không còn dùng".`,
      confirmLabel: "Xóa bộ",
    })
    if (accepted) deletion.mutate(current, { onSuccess: onDeleted })
  }

  return (
    <EntryPage
      name={current.label}
      onBack={onBack}
      actions={
        writable && (
          <>
            <Button type="button" size="sm" onClick={() => setSheet("upload")}>
              <Upload /> Tải tệp lên
            </Button>
            <PageActionsMenu label="Sửa hoặc xóa bộ tệp">
              <DropdownMenuItem onSelect={() => setSheet("edit")}>
                <Pencil /> Sửa thông tin
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" disabled={deletion.isPending} onSelect={() => void remove()}>
                <Trash2 /> {deletion.isPending ? "Đang xóa…" : "Xóa bộ"}
              </DropdownMenuItem>
            </PageActionsMenu>
          </>
        )
      }
    >
      <div className="clp-lead">
        <div className="clp-facts">
          <MetaFacts
            look="chips"
            facts={[
              { key: "kind", value: CATEGORY_LABELS[current.category] },
              !!current.capturedOn && { key: "captured", value: `Chụp ${formatCalendarDate(current.capturedOn)}` },
              { key: "files", value: `${formatCount(current.fileCount)} tệp` },
              { key: "size", value: formatStorage(current.totalBytes) },
            ]}
          />
          <p className="type-meta">{current.note ?? CATEGORY_HINTS[current.category]}</p>
        </div>
        <SearchField
          className="clp-search"
          value={query}
          onChange={setQuery}
          placeholder="Tìm theo tên tệp"
          label="Tìm tệp trong bộ"
        />
      </div>
      {files.isLoadingError ? (
        <ErrorState className="p-6" error={files.error} onRetry={() => void files.refetch()} />
      ) : files.isPending ? (
        <LoadingState className="p-6" />
      ) : rows.length ? (
        <SourceFileGrid files={rows} onOpen={onOpenFile} />
      ) : (
        <EmptyState className="p-6">{query ? "Không có tệp nào khớp." : "Bộ chưa có tệp nào."}</EmptyState>
      )}
      <InfiniteScroll query={files} label="Đang tải thêm tệp" />

      <SourceUploadDialog open={sheet === "upload"} collection={current} onClose={close} />
      <CollectionFormSheet open={sheet === "edit"} collection={current} onClose={close} onSaved={close} />
    </EntryPage>
  )
}
