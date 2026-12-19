import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import type { PostCounts, PostShelf } from "@aov/community-contracts/post-subjects"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { Page, PageHeader } from "@/components/page-header"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { AccessGate } from "@/features/esports/pages/esports-shell"
import { useSearchParam } from "@/hooks/use-search-param"
import { useDebounced } from "../directory/directory-api"
import { postDeskApi, postDeskError, postDeskKeys } from "../api/post-desk-api"
import { PostDeskRow } from "./post-desk-row"
import { usePostNames } from "./use-post-names"

const SHELVES: { shelf: PostShelf; label: string; count: keyof PostCounts; empty: string }[] = [
  { shelf: "ALL", label: "Tất cả", count: "all", empty: "Chưa có bài nào." },
  { shelf: "UNTAGGED", label: "Chưa gắn", count: "untagged", empty: "Bài nào cũng đã gắn với ít nhất một mục." },
  { shelf: "HIDDEN", label: "Đã ẩn", count: "hidden", empty: "Không có bài nào bị ẩn." },
]

/**
 * Admin's post desk (ADR-058): every post of pages and members, newest first. Staff tag what each post is about, so it
 * shows on the pages of those heroes, teams, players and tournaments, and hide a post or put it back on show.
 */
export function PostDesk() {
  return (
    <AccessGate>
      {(access) => <Desk actorKey={access.actorKey} canWrite={access.canWrite} canPublish={access.canPublish} />}
    </AccessGate>
  )
}

function Desk({ actorKey, canWrite, canPublish }: { actorKey: string; canWrite: boolean; canPublish: boolean }) {
  const [shelfParam, setShelf] = useSearchParam("shelf", "ALL")
  const shelf = SHELVES.find((entry) => entry.shelf === shelfParam) ?? SHELVES[0]!
  const [typed, setTyped] = useSearchParam("q")
  const query = useDebounced(typed.trim())
  const names = usePostNames()
  const counts = useQuery({ queryKey: postDeskKeys.counts(actorKey, query), queryFn: () => postDeskApi.counts(query) })
  const list = useInfiniteQuery({
    queryKey: postDeskKeys.list(actorKey, shelf.shelf, query),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => postDeskApi.list(shelf.shelf, query, pageParam),
    getNextPageParam: nextPageOf,
  })
  const rows = list.data?.pages.flatMap((slice) => slice.items) ?? []
  return (
    <Page className="max-w-[1200px] gap-4">
      <PageHeader
        title="Bài viết"
        description="Gắn bài với tướng, đội, tuyển thủ, giải để trang của họ hiện bài."
        search={
          <SearchField
            placement="header"
            label="Tìm bài"
            placeholder="Tìm tiêu đề, nội dung, người đăng…"
            value={typed}
            onChange={setTyped}
            shortcut
          />
        }
      />
      <FilterTabs label="Lọc bài">
        {SHELVES.map((entry) => (
          <FilterTab
            key={entry.shelf}
            active={entry.shelf === shelf.shelf}
            count={counts.data?.[entry.count]}
            onClick={() => setShelf(entry.shelf)}
          >
            {entry.label}
          </FilterTab>
        ))}
      </FilterTabs>
      {names.failed && (
        <ErrorState
          message="Chưa tải đủ danh sách tên. Thẻ chưa tải hiện là “Mục không còn trên trang”."
          onRetry={names.retry}
        />
      )}
      {list.isPending ? (
        <LoadingState>Đang tải bài…</LoadingState>
      ) : list.isLoadingError ? (
        <ErrorState message={postDeskError(list.error)} onRetry={() => void list.refetch()} />
      ) : !rows.length ? (
        <EmptyState>{query ? "Không có bài nào khớp." : shelf.empty}</EmptyState>
      ) : (
        <ul aria-label="Danh sách bài" className="divide-y overflow-hidden admin-panel">
          {rows.map((item) => (
            <PostDeskRow
              key={item.post.id}
              item={item}
              names={names}
              actorKey={actorKey}
              canWrite={canWrite}
              canPublish={canPublish}
            />
          ))}
        </ul>
      )}
      <InfiniteScroll query={list} label="Đang tải thêm bài" />
    </Page>
  )
}
