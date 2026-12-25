import { useState, type ReactNode } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { Braces } from "lucide-react"
import { useNavigate, useSearchParams } from "react-router"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { useSession } from "@/app/auth/auth-gate"
import { EntryPage } from "@/components/entry-page"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { PageTabs } from "@/components/page-tabs"
import { ErrorState, LoadingState } from "@/components/query-state"
import { ApiError } from "@/lib/api/errors"
import { CanEdit } from "./auto-chess/master-detail"
import type { Versioned } from "./game-mode-api"
import { JsonDialog } from "./json-dialog"
import { RevisionBar } from "./revision-bar"
import type { RevisionDraft } from "./use-revision-draft"
import "./revision-page.css"

/** One part of a guide or a map: its key in the address, its name and how many entries it holds. */
export type RevisionPart<K extends string> = readonly [key: K, name: string, count?: number]

const at = (part: string) => `?part=${part}`

/** The part being read, which the address names; the first one until it does. */
export function usePart<K extends string>(keys: readonly K[]) {
  const asked = useSearchParams()[0].get("part")
  return keys.find((key) => key === asked) ?? keys[0]
}

/** Repeats a request that failed on its way, but not one the server answers with nothing being there. */
export const retryUnlessAbsent = (count: number, error: Error) =>
  !(error instanceof ApiError && error.status === 404) && count < 1

/** The guide or the map of a mode once it is read; where the mode has none yet, the ways to start one. */
export function RevisionGate<V>({
  title,
  modeId,
  query,
  start,
  children,
}: {
  title: string
  modeId: string
  query: UseQueryResult<V>
  start: ReactNode
  children: (current: V) => ReactNode
}) {
  const navigate = useNavigate()
  if (query.data) return children(query.data)
  const absent = query.error instanceof ApiError && query.error.status === 404
  return (
    <EntryPage name={title} back="Về chế độ" onBack={() => void navigate(`/game-modes/${modeId}`)}>
      {absent ? (
        start
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <LoadingState>Đang mở…</LoadingState>
      )}
    </EntryPage>
  )
}

/** The guide or the map of a mode: one part at a time, saved and published as a whole. */
export function RevisionPage<C, K extends string>({
  title,
  modeId,
  parts,
  part,
  partOf,
  current,
  draft,
  label,
  file,
  readJson,
  children,
}: {
  title: string
  modeId: string
  parts: readonly RevisionPart<K>[]
  part: K
  /** The part a missing field is filled in at. */
  partOf: (path: string) => K
  current: Versioned<C>
  draft: RevisionDraft<C>
  /** Names a missing field by its path. */
  label: (path: string) => string
  /** What the content is called as a file. */
  file: string
  readJson: (text: string) => C
  children: ReactNode
}) {
  const navigate = useNavigate()
  const capabilities = useSession().actor?.capabilities ?? []
  const canWrite = capabilities.includes("gamemode:write")
  const [json, setJson] = useState(false)
  const fix = (path: string) => {
    const index = path.match(/\[(\d+)]/)?.[1]
    void navigate(at(partOf(path)), { state: { entry: index && Number(index) } })
  }
  return (
    <>
      <EntryPage
        name={title}
        back="Về chế độ"
        onBack={() => void navigate(`/game-modes/${modeId}`)}
        tabs={
          <PageTabs
            title="Các phần"
            tabs={parts.map(([key, name]) => ({ to: at(key), title: name }))}
            active={{ to: at(part) }}
            counts={Object.fromEntries(parts.map(([key, , count]) => [at(key), count]))}
          />
        }
        actions={
          <PageActionsMenu label="Thao tác khác">
            <DropdownMenuItem onSelect={() => setJson(true)}>
              <Braces /> {canWrite ? "Xem và sửa bằng JSON" : "Xem JSON"}
            </DropdownMenuItem>
          </PageActionsMenu>
        }
        bar={
          canWrite && (
            <RevisionBar
              current={current}
              draft={draft}
              canPublish={capabilities.includes("gamemode:publish")}
              label={label}
              onFix={fix}
            />
          )
        }
      >
        <CanEdit value={canWrite && !draft.busy}>{children}</CanEdit>
      </EntryPage>
      {json && (
        <JsonDialog
          content={draft.content}
          file={file}
          read={readJson}
          onApply={canWrite && !draft.busy ? draft.change : undefined}
          onClose={() => setJson(false)}
        />
      )}
    </>
  )
}
