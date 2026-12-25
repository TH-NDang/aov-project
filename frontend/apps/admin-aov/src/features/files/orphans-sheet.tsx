import { useRef, useState } from "react"
import { Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { LocalTime } from "@aov/ui/components/local-time"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"
import { confirmAction } from "@/components/confirm-dialog"
import { failedText } from "@/components/work-queue/write-each"
import { errorMessage } from "@/lib/api/errors"
import { useIsWide } from "@/hooks/use-media-query"
import { useDeleteOrphans, useSourceOrphans, type SourceOrphan } from "./files-api"
import { fileKind, formatCount, formatStorage } from "./files-format"
import { ErrorState } from "@/components/query-state"
import { MetaFacts } from "@aov/ui/components/meta-facts"

/**
 * Bytes that no collection places and no record uses. Removing a file never deletes bytes; this is the one place that
 * does, after a deliberate confirmation.
 */
export function OrphansSheet({ open, writable, onClose }: { open: boolean; writable: boolean; onClose: () => void }) {
  const wide = useIsWide()
  const orphans = useSourceOrphans(open)
  const deletion = useDeleteOrphans()
  const rows = orphans.data?.pages.flatMap((page) => page.items) ?? []
  const total = orphans.data?.pages[0]?.totalElements ?? 0
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const remove = async (gone: SourceOrphan[]) => {
    const size = formatStorage(gone.reduce((sum, { sizeBytes }) => sum + sizeBytes, 0))
    const one = gone.length === 1
    const accepted = await confirmAction({
      title: one ? "Xóa vĩnh viễn tệp này?" : `Xóa vĩnh viễn ${formatCount(gone.length)} tệp?`,
      description: `${one ? `${gone[0]!.firstPath} (${size})` : `Các tệp này (${size})`} sẽ bị xóa khỏi kho và không khôi phục được. Không bộ nào và không chỗ nào còn dùng.`,
      confirmLabel: "Xóa vĩnh viễn",
    })
    if (!accepted) return
    setError(null)
    deletion.mutate(
      gone.map(({ sha256 }) => sha256),
      {
        onSuccess: ({ failed }) => failed && setError(failedText(failed, errorMessage)),
        onError: (cause) => setError(errorMessage(cause)),
      },
    )
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side={wide ? "right" : "bottom"}
        className={wide ? "w-[min(520px,94vw)] sm:max-w-none" : "max-h-[90dvh] rounded-t-2xl"}
      >
        <SheetHeader>
          <SheetTitle>Tệp không còn dùng</SheetTitle>
          <SheetDescription>
            {orphans.isPending
              ? "Đang tải…"
              : total === 0
                ? "Không có tệp nào thừa."
                : `${formatCount(total)} tệp không thuộc bộ nào và không chỗ nào dùng.`}
          </SheetDescription>
        </SheetHeader>
        <div ref={scrollRef} className="grid min-h-0 flex-1 content-start gap-2 overflow-y-auto px-4 pb-6">
          {error && (
            <p role="alert" className="type-body text-destructive">
              {error}
            </p>
          )}
          {orphans.isLoadingError && (
            <ErrorState message="Không đọc được danh sách tệp không còn dùng." onRetry={() => void orphans.refetch()} />
          )}
          {writable && rows.length > 1 && (
            <Button
              variant="outline"
              className="justify-self-start"
              disabled={deletion.isPending}
              onClick={() => void remove(rows)}
            >
              <Trash2 />
              {rows.length === total ? `Xóa cả ${formatCount(total)} tệp` : `Xóa ${formatCount(rows.length)} tệp đầu`}
            </Button>
          )}
          <ul className="grid gap-2">
            {rows.map((orphan) => (
              <li key={orphan.sha256} className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-lg border p-3">
                <span className="grid min-w-0 gap-0.5">
                  <span className="truncate type-body">{orphan.firstPath}</span>
                  <span className="type-meta">
                    <MetaFacts
                      look="chips"
                      facts={[
                        { key: "kind", value: fileKind(orphan.contentType) },
                        { key: "size", value: formatStorage(orphan.sizeBytes) },
                        {
                          key: "at",
                          value: (
                            <>
                              Lưu <LocalTime value={orphan.createdAt} />
                            </>
                          ),
                        },
                        orphan.state === "DELETING" && { key: "state", value: "Đang xóa dở", tone: "warn" },
                      ]}
                    />
                  </span>
                </span>
                {writable && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={deletion.isPending}
                    onClick={() => void remove([orphan])}
                  >
                    <Trash2 />
                    {orphan.state === "DELETING" ? "Xóa tiếp" : "Xóa"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <InfiniteScroll query={orphans} label="Đang tải thêm tệp" rootRef={scrollRef} enabled={open} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
