import { useEffect, useState } from "react"
import { Eraser, FolderPlus } from "lucide-react"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useSession } from "@/app/auth/auth-gate"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { SplitPage, useSplit } from "@/components/split-page"
import { useUrlSearch } from "@/features/tournaments/components/use-url-search"
import { useListSteps } from "@/hooks/use-list-steps"
import { CollectionFormSheet } from "./collection-form-sheet"
import { CollectionList } from "./collection-list"
import { CollectionPage } from "./collection-page"
import { useSourceCollections } from "./files-api"
import { OrphansSheet } from "./orphans-sheet"
import { SourceFileSheet } from "./source-file-sheet"
import "./source-files-page.css"

function withChanges(params: URLSearchParams, changes: Record<string, string>) {
  const next = new URLSearchParams(params)
  for (const [key, value] of Object.entries(changes))
    if (value) next.set(key, value)
    else next.delete(key)
  return next
}

/**
 * Private source files (ADR-030 section 12): capture runs and import data, a collection beside its files. Pictures are
 * shown through short-lived presigned links; nothing here is public.
 */
export function SourceFilesPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const from = useLocation().state as { fromList?: boolean } | null
  const writable = !!useSession().actor?.capabilities.includes("media:write")
  const { root, split, fits } = useSplit()
  const { search, setSearch, settled } = useUrlSearch()
  const [creating, setCreating] = useState(false)
  const collections = useSourceCollections(settled)
  const rows = collections.data?.pages.flatMap((page) => page.items) ?? []

  const asked = params.get("collection") ?? ""
  const { list, step } = useListSteps<HTMLUListElement>(split)
  const update = (changes: Record<string, string>) =>
    setParams((now) => withChanges(now, changes), { replace: true, preventScrollReset: true })

  // Beside the list there is always a collection to read: the first one, until another is chosen.
  const first = rows[0]?.id
  useEffect(() => {
    if (asked || !first || !fits()) return
    setParams((now) => withChanges(now, { collection: first }), { replace: true })
  }, [asked, first, fits, setParams])

  return (
    <SplitPage
      root={root}
      split={split}
      title="Ảnh và tệp"
      within="/files/sources"
      actions={
        writable && (
          <PageActionsMenu label="Tạo bộ tệp và dọn tệp">
            <DropdownMenuItem onSelect={() => setCreating(true)}>
              <FolderPlus /> Tạo bộ tệp
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => update({ orphans: "1" })}>
              <Eraser /> Tệp không còn dùng
            </DropdownMenuItem>
          </PageActionsMenu>
        )
      }
      listLabel="Các bộ tệp"
      list={
        <>
          <div className="sfp-lead">
            <SearchField
              shortcut
              label="Tìm bộ tệp"
              placeholder="Tìm bộ tệp"
              value={search}
              onChange={setSearch}
              onKeyDown={(event) => event.key === "ArrowDown" && step(event)}
            />
          </div>
          {collections.isLoadingError ? (
            <ErrorState className="p-6" error={collections.error} onRetry={() => void collections.refetch()} />
          ) : collections.isPending ? (
            <LoadingState className="p-6" />
          ) : rows.length ? (
            <CollectionList
              collections={rows}
              open={asked}
              beside={split}
              linkOf={(id) => withChanges(params, { collection: id, file: "" }).toString()}
              list={list}
              onStep={step}
            />
          ) : (
            <EmptyState className="p-6">
              {settled ? "Không có bộ tệp nào khớp." : "Chưa có bộ tệp nào. Tạo bộ mới ở nút ba chấm phía trên."}
            </EmptyState>
          )}
          <InfiniteScroll query={collections} label="Đang tải thêm bộ tệp" />
        </>
      }
      open={!!asked}
    >
      {asked && (
        // Another collection opens at its top, not at the place the one before was scrolled to.
        <CollectionPage
          key={asked}
          collectionId={asked}
          writable={writable}
          onOpenFile={(file) => update({ file })}
          onDeleted={() => update({ collection: "", file: "" })}
          onBack={() => (from?.fromList ? void navigate(-1) : update({ collection: "", file: "" }))}
        />
      )}
      <SourceFileSheet fileId={params.get("file")} writable={writable} onClose={() => update({ file: "" })} />
      <OrphansSheet open={params.get("orphans") === "1"} writable={writable} onClose={() => update({ orphans: "" })} />
      <CollectionFormSheet
        open={creating}
        collection={null}
        onClose={() => setCreating(false)}
        onSaved={(saved) => {
          setCreating(false)
          setSearch("")
          update({ collection: saved.id, q: "" })
        }}
      />
    </SplitPage>
  )
}
