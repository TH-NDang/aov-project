import { useEffect } from "react"
import { Ban, CircleCheck } from "lucide-react"
import { useSearchParams } from "react-router"
import { HeroLine } from "@/components/hero-line"
import { ListScopes } from "@/components/list-scopes"
import { NativeSelect } from "@/components/native-select"
import { EmptyState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { useListSteps } from "@/hooks/use-list-steps"
import type { MachineRun, ReviewStatus } from "./machine-builds-api"
import { CHANGE_LABELS, STATUS_LABELS, wayOf, type ChangeFilter, type MachineBuildRow } from "./machine-builds-model"
import "./machine-build-list.css"

const DECIDED = { APPROVED: CircleCheck, REJECTED: Ban }

/** The builds of a run by hero, found by name, by what was decided and by how far they are from the version before. */
export function MachineBuildList({
  run,
  rows,
  search,
  onSearch,
  status,
  onStatus,
  change,
  onChange,
  current,
  beside,
}: {
  run: MachineRun
  rows: readonly MachineBuildRow[]
  search: string
  onSearch: (search: string) => void
  status: ReviewStatus | undefined
  onStatus: (status: ReviewStatus | undefined) => void
  change: ChangeFilter | undefined
  onChange: (change: ChangeFilter | undefined) => void
  current?: string
  /** The build stands next to the list, so moving along the list opens each one in passing. */
  beside: boolean
}) {
  const [params] = useSearchParams()
  const { list, step, linkOf } = useListSteps<HTMLUListElement>(beside && !!current)
  useEffect(() => {
    if (current) linkOf(current)?.scrollIntoView?.({ block: "nearest" })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `linkOf` only reads the list as it stands.
  }, [current])

  const scopes = [
    { key: "ALL" as const, label: "Tất cả" },
    { key: "WAITING" as const, label: STATUS_LABELS.WAITING, count: run.waiting || undefined },
    { key: "APPROVED" as const, label: STATUS_LABELS.APPROVED, count: run.approved || undefined },
    { key: "REJECTED" as const, label: STATUS_LABELS.REJECTED, count: run.rejected || undefined },
  ]
  const addressOf = (id: string) => {
    const next = new URLSearchParams(params)
    next.set("build", id)
    return next.toString()
  }
  return (
    <>
      <div className="mbl-lead">
        <SearchField
          label="Tìm tướng"
          placeholder="Tìm tướng"
          shortcut
          value={search}
          onChange={onSearch}
          onKeyDown={(event) => event.key === "ArrowDown" && step(event)}
        />
        <NativeSelect
          aria-label="So với bản trước"
          value={change ?? ""}
          onChange={(event) => onChange((event.target.value || undefined) as ChangeFilter | undefined)}
        >
          <option value="">Mọi build</option>
          {Object.entries(CHANGE_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </NativeSelect>
        <div className="mbl-scopes">
          <ListScopes
            label="Việc duyệt"
            scopes={scopes}
            value={status ?? "ALL"}
            onChange={(next) => onStatus(next === "ALL" ? undefined : next)}
          />
        </div>
      </div>
      {!rows.length && (
        <EmptyState className="p-6">
          {status === "WAITING" && !search && !change ? "Không còn build nào chờ duyệt" : "Không có build nào"}
        </EmptyState>
      )}
      <ul ref={list} className="mbl-rows" onKeyDown={step}>
        {rows.map(({ build, name, faceUrl }) => {
          const Mark = build.status !== "WAITING" && DECIDED[build.status]
          return (
            <li key={build.id}>
              <HeroLine
                to={{ search: addressOf(build.id) }}
                replace={beside}
                state={{ fromList: !beside }}
                data-entry={build.id}
                current={build.id === current}
                faceUrl={faceUrl}
                name={name}
                note={wayOf(build)}
              >
                {Mark && (
                  <span className="mbl-mark" title={STATUS_LABELS[build.status]}>
                    <Mark aria-hidden className="size-4" />
                    <span className="sr-only">{STATUS_LABELS[build.status]}</span>
                  </span>
                )}
              </HeroLine>
            </li>
          )
        })}
      </ul>
    </>
  )
}
