import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { BroadcastFollow } from "@aov/community-contracts"
import { Clock3, Plus, RefreshCw, SquarePlay, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { LocalTime } from "@aov/ui/components/local-time"
import { Switch } from "@aov/ui/components/switch"
import { cn } from "@aov/ui/lib/utils"
import { tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { competitionApi, competitionKeys } from "../competition-api"
import {
  followChanges,
  followState,
  lastOutcome,
  pendingWords,
  sortedPending,
  validTag,
} from "../model/broadcast-follow"
import { Chip, Notice, type Workspace } from "./parts"
import { SideSheet } from "./side-sheet"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const MOMENT = { dateStyle: "short", timeStyle: "short" } as const
const SHORT_DAY = { day: "2-digit", month: "2-digit" } as const
const PENDING_ROWS = 4

/** How the tournament follows its broadcasts, as the server last told. */
export function useBroadcastFollow(ws: Pick<Workspace, "entry" | "access">) {
  return useQuery({
    queryKey: competitionKeys.broadcasts(ws.access.actorKey, ws.entry.id),
    queryFn: () => competitionApi.broadcasts(ws.entry.id),
  })
}

/**
 * Following the tournament's broadcasts (ADR-049): while the tournament is played the server reads the uploads of its
 * YouTube channels and of the Vietnamese esports channel, fills open matches with the pairings and hours they show and
 * gives the matches their videos. The panel says what the last runs did, what they could not place, and lets an editor
 * turn it off, add a name the titles use, or read now.
 */
export function BroadcastFollowSheet({ ws, onClose }: { ws: Workspace; onClose: () => void }) {
  const client = useQueryClient()
  const id = ws.entry.id
  const key = competitionKeys.broadcasts(ws.access.actorKey, id)
  const follow = useBroadcastFollow(ws)
  const settle = useMutation({
    mutationFn: (body: { enabled: boolean; tags: string[] }) => competitionApi.settleBroadcasts(id, body),
    onSuccess: (value) => client.setQueryData(key, value),
  })
  const read = useMutation({
    mutationFn: () => competitionApi.readBroadcasts(id),
    onSuccess: async (value) => {
      client.setQueryData(key, value)
      // The run may have written the plan and its matches: the workspace reads them again.
      await client.invalidateQueries({ queryKey: competitionKeys.plan(ws.access.actorKey, id) })
      await client.invalidateQueries({ queryKey: tournamentKeys.all })
    },
  })

  const data = follow.data
  return (
    <SideSheet
      title="Tự cập nhật từ YouTube"
      about="Giải này đọc video của kênh nào, và những lần đọc gần đây đã đổi gì"
      meta={
        data?.checkedAt ? (
          <>
            Đọc lần cuối <LocalTime value={data.checkedAt} format={MOMENT} />
          </>
        ) : undefined
      }
      onClose={onClose}
    >
      {!data ? (
        <p className="type-meta px-5 py-4">
          {follow.isError ? "Không đọc được trạng thái tự cập nhật." : "Đang đọc trạng thái…"}
        </p>
      ) : (
        <FollowBody
          ws={ws}
          follow={data}
          saving={settle.isPending}
          reading={read.isPending}
          onSettle={(body) => settle.mutate(body)}
          onRead={() => read.mutate()}
        />
      )}
    </SideSheet>
  )
}

function FollowBody({
  ws,
  follow,
  saving,
  reading,
  onSettle,
  onRead,
}: {
  ws: Workspace
  follow: BroadcastFollow
  saving: boolean
  reading: boolean
  onSettle: (body: { enabled: boolean; tags: string[] }) => void
  onRead: () => void
}) {
  const [allPending, setAllPending] = useState(false)
  const state = followState(follow)
  const report = follow.report
  const changes = followChanges(report?.events ?? [])
  const outcome = lastOutcome(report?.events ?? [])
  const pending = sortedPending(report?.pending ?? [])
  const shownPending = allPending ? pending : pending.slice(0, PENDING_ROWS)
  const pair = (a?: string | null, b?: string | null) => `${ws.team(a).shortName} – ${ws.team(b).shortName}`
  const readBlocked = !ws.canEdit
    ? "Cần quyền sửa giải"
    : !follow.available
      ? "Máy chủ chưa có khóa YouTube"
      : ws.dirty
        ? "Lưu bản nháp trước khi đọc"
        : undefined

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
        <Chip tone={state.tone}>{state.text}</Chip>
        <label className="type-body ml-auto flex items-center gap-2">
          <Switch
            checked={follow.enabled}
            disabled={!ws.canEdit || saving}
            onCheckedChange={(enabled) => onSettle({ enabled, tags: follow.tags })}
          />
          Tự đọc
        </label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!!readBlocked || reading}
          title={readBlocked ?? "Đọc các kênh ngay bây giờ"}
          onClick={onRead}
        >
          <RefreshCw className={cn("size-4", reading && "animate-spin")} />
          {reading ? "Đang đọc…" : "Đọc ngay"}
        </Button>
      </div>

      {outcome === "HELD" && (
        <div className="border-b px-5 py-3">
          <Notice tone="warn">
            Lần đọc gần nhất ghi vào bản nháp, chưa công bố vì bản nháp có sửa đổi của bạn. Xem lại rồi bấm Công bố.
          </Notice>
        </div>
      )}
      {report?.error && <p className="type-meta border-b px-5 py-2 text-destructive">{report.error}</p>}

      <div className="border-b px-5 py-3">
        <p className="type-label mb-2 text-muted-foreground">Thay đổi gần đây</p>
        {changes.length ? (
          <ul className="space-y-2">
            {changes.map((line) => (
              <li key={`${line.at}-${line.matchKey}`} className="min-w-0">
                <button
                  type="button"
                  className="type-body block max-w-full truncate text-left outline-none hover:underline focus-visible:underline"
                  title={line.label ?? undefined}
                  onClick={() => ws.go("schedule", { key: line.matchKey })}
                >
                  {pair(line.teamA, line.teamB)}
                </button>
                <span className="type-meta block">
                  <MetaFacts
                    facts={[
                      { key: "changes", value: line.changes.join(", ") },
                      { key: "at", icon: <Clock3 aria-hidden />, value: <LocalTime value={line.at} format={MOMENT} /> },
                      line.url && {
                        key: "video",
                        icon: <SquarePlay aria-hidden />,
                        value: (
                          <a href={line.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                            video
                          </a>
                        ),
                      },
                    ]}
                  />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="type-meta">Chưa có thay đổi nào.</p>
        )}
      </div>

      {pending.length > 0 && (
        <div className="border-b px-5 py-3">
          <p className="type-label mb-2 text-muted-foreground">Chưa xếp được ({pending.length})</p>
          <ul className="space-y-2">
            {shownPending.map((row, index) => (
              <li key={`${row.reason}-${row.videoId ?? ""}-${row.name ?? ""}-${row.teamA ?? ""}-${index}`}>
                <span className="type-body block truncate">
                  {row.reason === "UNKNOWN_TEAM"
                    ? `“${row.name}”`
                    : row.teamA
                      ? pair(row.teamA, row.teamB)
                      : "Bản nháp"}
                  {row.day && (
                    <span className="type-meta ms-2">
                      <LocalTime value={row.day} format={SHORT_DAY} />
                    </span>
                  )}
                </span>
                <span className="type-meta block">
                  <MetaFacts
                    facts={[
                      { key: "reason", value: pendingWords(row.reason) },
                      row.videoId && {
                        key: "video",
                        icon: <SquarePlay aria-hidden />,
                        value: (
                          <a
                            href={`https://www.youtube.com/watch?v=${row.videoId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline underline-offset-2"
                          >
                            video
                          </a>
                        ),
                      },
                    ]}
                  />
                </span>
              </li>
            ))}
          </ul>
          {pending.length > PENDING_ROWS && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-1 -ml-2"
              aria-expanded={allPending}
              onClick={() => setAllPending(!allPending)}
            >
              {allPending ? "Thu gọn" : `Xem cả ${pending.length}`}
            </Button>
          )}
        </div>
      )}

      <Tags
        follow={follow}
        disabled={!ws.canEdit || saving}
        onChange={(tags) => onSettle({ enabled: follow.enabled, tags })}
      />

      {report && report.channels.length > 0 && (
        <ul className="space-y-1 px-5 py-3">
          {report.channels.map((channel) => (
            <li key={channel.id} className="type-meta flex items-center gap-2">
              <a
                href={`https://www.youtube.com/channel/${channel.id}`}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 truncate underline-offset-2 hover:underline"
              >
                {channel.title}
              </a>
              <span className="shrink-0 tabular-nums">{channel.videos} video</span>
              {!channel.complete && (
                <span className="shrink-0 text-(--aov-warning)" title={channel.error ?? undefined}>
                  đọc chưa hết
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/** The words that name the tournament in video titles: the ones the server finds, and the ones an editor adds. */
function Tags({
  follow,
  disabled,
  onChange,
}: {
  follow: BroadcastFollow
  disabled: boolean
  onChange: (tags: string[]) => void
}) {
  const [text, setText] = useState("")
  const value = text.trim()
  const known = [...follow.defaultTags, ...follow.tags].some((tag) => tag.toLowerCase() === value.toLowerCase())
  const add = () => {
    if (!validTag(value) || known) return
    onChange([...follow.tags, value])
    setText("")
  }
  return (
    <div className="border-b px-5 py-3">
      <p className="type-label mb-2 text-muted-foreground">Tên giải trong tiêu đề video</p>
      <div className="flex flex-wrap gap-1.5">
        {follow.defaultTags.map((tag) => (
          <Chip key={`default-${tag}`}>{tag}</Chip>
        ))}
        {follow.tags.map((tag) => (
          <Chip key={tag} tone="gold">
            {tag}
            {!disabled && (
              <button
                type="button"
                aria-label={`Bỏ ${tag}`}
                className="-mr-1 rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => onChange(follow.tags.filter((other) => other !== tag))}
              >
                <X className="size-3.5" />
              </button>
            )}
          </Chip>
        ))}
      </div>
      {!disabled && follow.tags.length < 10 && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            add()
          }}
        >
          <Input
            value={text}
            placeholder="Thêm tên khác, ví dụ AIC 2026"
            aria-label="Thêm tên giải khác"
            onChange={(event) => setText(event.target.value)}
          />
          <Button type="submit" variant="outline" size="icon" aria-label="Thêm" disabled={!validTag(value) || known}>
            <Plus className="size-4" />
          </Button>
        </form>
      )}
    </div>
  )
}
