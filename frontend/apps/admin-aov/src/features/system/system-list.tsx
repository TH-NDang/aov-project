import type { KeyboardEvent, ReactNode } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"
import { HardDrive } from "lucide-react"
import { Link, useLocation } from "react-router"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { useSession } from "@/app/auth/auth-gate"
import { languageName } from "@/components/language-sheet"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { useStorageSummary } from "@/features/files/files-api"
import { formatCount, formatStorage, LEVEL_COLORS, LEVEL_LABELS } from "@/features/files/files-format"
import { useUrlSearch } from "@/features/tournaments/components/use-url-search"
import { UserAvatar } from "@/features/users/user-avatar"
import { listProfiles, profileError, userKeys } from "@/features/users/user-api"
import { useListSteps } from "@/hooks/use-list-steps"
import { Meter } from "./meter"
import { worstLevel } from "./storage-figures"
import { STORAGE_PATH, userPath } from "./system-paths"
import "./system-list.css"

/** So few names are found faster by looking than by typing. */
const SEARCHED_FROM = 10

/** The storage on top, with how full it is, then everyone who has a profile. */
export function SystemList({ current, beside }: { current?: string; beside: boolean }) {
  const { actor } = useSession()
  const { list, step } = useListSteps<HTMLDivElement>(beside)
  const place = { current, beside }
  const readsStorage = !!actor?.capabilities.includes("catalog:read")
  const readsUsers = !!actor?.capabilities.includes("user:read")
  return (
    <div ref={list} className="sys-list" onKeyDown={step}>
      {readsStorage && <StorageRow {...place} />}
      {readsUsers && <Users {...place} onStep={step} />}
      {!readsStorage && !readsUsers && <EmptyState className="sys-state">Bạn chưa có quyền xem phần này.</EmptyState>}
    </div>
  )
}

interface RowPlace {
  current?: string
  /** What is opened stands next to the list. */
  beside: boolean
}

function Row({ to, current, beside, children }: RowPlace & { to: string; children: ReactNode }) {
  const { search } = useLocation()
  return (
    <Link
      to={{ pathname: to, search }}
      replace={beside}
      state={{ fromList: !beside }}
      data-entry={to}
      aria-current={to === current ? "page" : undefined}
      className="sys-row"
    >
      {children}
    </Link>
  )
}

function StorageRow(place: RowPlace) {
  const { data } = useStorageSummary()
  const level = data && worstLevel(data)
  return (
    <Row to={STORAGE_PATH} {...place}>
      <span className="sys-mark">
        <HardDrive aria-hidden className="size-5" />
      </span>
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="type-label">Dung lượng</span>
        {data && level && (
          <>
            <Meter share={data.storage.share} level={data.storage.level} label="Dung lượng đã dùng" />
            <span className="type-meta" style={level === "OK" ? undefined : { color: LEVEL_COLORS[level].ink }}>
              {level === "OK"
                ? `${formatStorage(data.storage.bytes)} / ${formatStorage(data.freeTier.storageBytes)}`
                : LEVEL_LABELS[level]}
            </span>
          </>
        )}
      </span>
    </Row>
  )
}

function Users({ onStep, ...place }: RowPlace & { onStep: (event: KeyboardEvent) => void }) {
  const { actor } = useSession()
  const { search, setSearch, settled } = useUrlSearch()
  const term = settled.trim()
  const users = useInfiniteQuery({
    queryKey: userKeys.list(actor?.issuer, actor?.subject, term),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => listProfiles(term, pageParam, signal),
    getNextPageParam: nextPageOf,
  })
  const profiles = users.data?.pages.flatMap((page) => page.items) ?? []
  const total = users.data?.pages[0]?.totalElements
  return (
    <section aria-label="Người dùng">
      <h2 className="sys-kind type-meta">
        Người dùng {total !== undefined && <span className="tabular-nums">{formatCount(total)}</span>}
      </h2>
      {(!!search || (total ?? 0) > SEARCHED_FROM) && (
        <div className="sys-search">
          <SearchField
            shortcut
            label="Tìm người dùng theo tên"
            placeholder="Tìm theo tên"
            maxLength={80}
            value={search}
            onChange={setSearch}
            onKeyDown={(event) => event.key === "ArrowDown" && onStep(event)}
          />
        </div>
      )}
      {users.isPending ? (
        <LoadingState className="sys-state" />
      ) : users.isLoadingError ? (
        <ErrorState className="sys-state" message={profileError(users.error)} onRetry={() => void users.refetch()} />
      ) : (
        !profiles.length && (
          <EmptyState className="sys-state">
            {term ? "Không có tên nào khớp." : "Người dùng có ở đây sau lần đầu lưu hồ sơ."}
          </EmptyState>
        )
      )}
      <ul>
        {profiles.map(({ id, displayName, avatarUrl, locale }) => (
          <li key={id}>
            <Row to={userPath(id!)} {...place}>
              <UserAvatar name={displayName} url={avatarUrl} className="size-9" />
              <span className="grid min-w-0">
                <span className="type-label truncate">{displayName}</span>
                <span className="type-meta truncate">{languageName(locale)}</span>
              </span>
            </Row>
          </li>
        ))}
      </ul>
      <InfiniteScroll query={users} enabled={search.trim() === term} label="Đang tải thêm người dùng" />
    </section>
  )
}
