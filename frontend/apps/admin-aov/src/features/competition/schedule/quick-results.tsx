import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { CompetitionView, ResultVerification } from "@aov/community-contracts"
import { Check, CircleAlert, Save, Swords, VideoOff } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { LocalTime } from "@aov/ui/components/local-time"
import { cn } from "@aov/ui/lib/utils"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { Field } from "@/features/community/components/profile-form-primitives"
import { TeamLogo } from "@/features/esports/components/primitives"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { RESULT_VERIFICATIONS } from "@/features/tournaments/components/tournament-metadata"
import {
  decidesSeries,
  gamesHaveVideos,
  lineWithLink,
  lineWithLost,
  pastedLinks,
  pastedScores,
  quickResultChanged,
  quickResultOf,
  quickResultProblem,
  scoreFromGames,
  takesScore,
  type MatchFacts,
  type QuickResult,
} from "../model/schedule-model"
import type { Workspace } from "../workspace/parts"
import { sideName } from "./match-names"

type Cell = "scoreA" | "scoreB" | "video"

/** The record a match got when its pair was opened. */
function openedSeries(opened: CompetitionView | undefined, key: string) {
  const id = opened?.content.plan.matches.find((match) => match.key === key)?.seriesId
  if (!id) throw new Error("Chưa tạo được trận này.")
  return tournamentApi.read("series", id)
}

/**
 * Scores and videos of many matches in one table. A typed digit moves on to the next score, Enter to the next match,
 * and pasted lines fill the rows below. Nothing is written before saving, which lists the scores it would replace. A
 * match takes a score as soon as its two teams are known: saving makes the record it is kept in. A match whose channel
 * hid or deleted the video is marked as having none left instead of given a link.
 */
export function QuickResults({
  ws,
  rows: facts,
  onDirtyChange,
}: {
  ws: Workspace
  rows: MatchFacts[]
  onDirtyChange: (dirty: boolean) => void
}) {
  const client = useQueryClient()
  const table = useRef<HTMLDivElement>(null)
  const rows = facts.filter(takesScore)
  const [lines, setLines] = useState<Record<string, QuickResult>>({})
  const [source, setSource] = useState(ws.plan.sourceUrl)
  const [verification, setVerification] = useState<ResultVerification>("UNVERIFIED")
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const before = (row: MatchFacts) => quickResultOf(row.series?.content)
  const line = (row: MatchFacts) => lines[row.match.key] ?? before(row)
  const changed = rows.filter((row) => quickResultChanged(line(row), before(row)))
  const dirty = changed.length > 0
  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  const set = (row: MatchFacts, patch: Partial<QuickResult>) => {
    setLines((current) => ({ ...current, [row.match.key]: { ...(current[row.match.key] ?? before(row)), ...patch } }))
    setProblems(({ [row.match.key]: _, ...rest }) => rest)
  }
  const focusCell = (index: number, cell: Cell) => {
    const target = table.current?.querySelector<HTMLInputElement>(`[data-cell="${index}:${cell}"]`)
    target?.focus()
    target?.select()
  }
  const onKey = (event: KeyboardEvent<HTMLInputElement>, index: number, cell: Cell) => {
    const move = event.key === "Enter" || event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0
    if (!move) return
    event.preventDefault()
    focusCell(index + move, event.key === "Enter" && cell === "scoreB" ? "scoreA" : cell)
  }
  const onPaste = (event: ClipboardEvent<HTMLInputElement>, index: number, cell: Cell) => {
    const text = event.clipboardData.getData("text")
    if (cell === "video" ? !text.includes("\n") : !/\d\s*[-:–—\s]\s*\d/.test(text) && !text.includes("\n")) return
    event.preventDefault()
    if (cell === "video") {
      pastedLinks(text).forEach((video, at) => {
        const row = rows[index + at]
        if (video && row) set(row, lineWithLink(line(row), video))
      })
      return
    }
    pastedScores(text).forEach(
      (score, at) => score && rows[index + at] && set(rows[index + at]!, { scoreA: score.a, scoreB: score.b }),
    )
  }
  // Scores the recorded games already decide, for matches nobody has entered a score for.
  const fromGames = rows.flatMap((row) => {
    if (!row.series || row.series.content.result || lines[row.match.key]?.scoreA) return []
    const score = scoreFromGames(row.series.content, row.games)
    return score && decidesSeries(row.match.bestOf, score) ? [{ row, score }] : []
  })

  const save = useMutation({
    mutationFn: async (batch: MatchFacts[]) => {
      const failed: Record<string, string> = {}
      const saved: string[] = []
      const opened = batch.some((row) => !row.series) ? await ws.openMatches() : undefined
      for (const [at, row] of batch.entries()) {
        setProgress({ done: at, total: batch.length })
        const next = line(row)
        const was = before(row)
        const scored = next.scoreA !== was.scoreA || next.scoreB !== was.scoreB
        try {
          const series = row.series ?? (await openedSeries(opened, row.match.key))
          const { content } = series
          await tournamentApi.save("series", series, {
            ...content,
            sourceUrl: next.video.trim() || undefined,
            videoLost: next.lost || null,
            result: scored
              ? {
                  scoreA: Number(next.scoreA),
                  scoreB: Number(next.scoreB),
                  sourceUrl: source.trim(),
                  verification,
                  verifiedOn: content.result?.verifiedOn ?? null,
                }
              : content.result,
          })
          saved.push(row.match.key)
        } catch (error) {
          failed[row.match.key] = tournamentError(error)
        }
      }
      return { failed, saved }
    },
    meta: { silent: true },
    onSuccess: async ({ failed, saved }) => {
      setProblems(failed)
      setLines((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !saved.includes(key))))
      await client.invalidateQueries({ queryKey: tournamentKeys.all })
    },
    onSettled: () => setProgress(null),
  })

  const submit = async () => {
    const found: Record<string, string> = {}
    for (const row of changed) {
      const problem = quickResultProblem(row.match.bestOf, line(row), before(row), source)
      if (problem) found[row.match.key] = problem
    }
    setProblems(found)
    const first = rows.findIndex((row) => found[row.match.key])
    if (first >= 0) return focusCell(first, "scoreA")
    const replaced = changed.filter((row) => {
      const was = before(row)
      const next = line(row)
      return row.series?.content.result && (was.scoreA !== next.scoreA || was.scoreB !== next.scoreB)
    })
    const videos = changed.filter((row) => before(row).video && before(row).video !== line(row).video.trim())
    if (replaced.length || videos.length) {
      const confirmed = await confirmAction({
        title: "Ghi đè dữ liệu đã nhập?",
        description: `${replaced.length} tỷ số và ${videos.length} video đã có sẽ đổi. Trang công khai chỉ đổi sau khi công bố lại.`,
        details: (
          <ul className="type-body max-h-60 space-y-1 overflow-y-auto">
            {replaced.map((row) => (
              <li key={row.match.key}>
                {sideName(ws, row.match, "a")} gặp {sideName(ws, row.match, "b")}: {before(row).scoreA} :{" "}
                {before(row).scoreB} → {line(row).scoreA} : {line(row).scoreB}
              </li>
            ))}
            {videos.map((row) => (
              <li key={`${row.match.key}-video`} className="truncate">
                Video {sideName(ws, row.match, "a")} gặp {sideName(ws, row.match, "b")}: {before(row).video} →{" "}
                {line(row).video.trim() || "không có"}
              </li>
            ))}
          </ul>
        ),
        confirmLabel: "Ghi đè",
      })
      if (!confirmed) return
    }
    save.mutate(changed)
  }

  const failures = Object.keys(problems).length
  return (
    <>
      {fromGames.length > 0 && (
        <div className="border-b px-5 py-3">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              fromGames.forEach(({ row, score }) => set(row, { scoreA: String(score.a), scoreB: String(score.b) }))
            }
          >
            <Swords aria-hidden /> Điền {fromGames.length} tỷ số theo ván đã ghi
          </Button>
        </div>
      )}
      <div className="grid gap-4 border-b px-5 py-4 md:grid-cols-[minmax(0,1fr)_240px]">
        <Field
          label="Nguồn của các tỷ số mới"
          type="url"
          value={source}
          onChange={(event) => setSource(event.target.value)}
        />
        <label className="grid gap-2">
          <span className="type-label">Mức xác minh</span>
          <NativeSelect
            className="w-full"
            value={verification}
            onChange={(event) => setVerification(event.target.value as ResultVerification)}
          >
            {Object.entries(RESULT_VERIFICATIONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </label>
      </div>
      <div ref={table} className="@container">
        {rows.map((row, index) => {
          const value = line(row)
          const touched = quickResultChanged(value, before(row))
          const problem = problems[row.match.key]
          const names = [sideName(ws, row.match, "a"), sideName(ws, row.match, "b")] as const
          const score = (cell: "scoreA" | "scoreB", name: string) => (
            <Input
              data-cell={`${index}:${cell}`}
              aria-label={`Số ván thắng của ${name}`}
              aria-invalid={!!problem || undefined}
              className="w-12 bg-background px-0 text-center tabular-nums"
              inputMode="numeric"
              maxLength={2}
              disabled={save.isPending || !ws.canEdit}
              value={value[cell]}
              onFocus={(event) => event.target.select()}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, "")
                set(row, { [cell]: digits })
                if (digits.length === 1)
                  focusCell(cell === "scoreA" ? index : index + 1, cell === "scoreA" ? "scoreB" : "scoreA")
              }}
              onKeyDown={(event) => onKey(event, index, cell)}
              onPaste={(event) => onPaste(event, index, cell)}
            />
          )
          return (
            <div
              key={row.match.key}
              className={cn("border-b px-5 py-2 last:border-b-0", touched && "bg-(--aov-accent-soft)")}
            >
              <div className="grid items-center gap-x-3 gap-y-2 @4xl:grid-cols-[92px_minmax(0,1fr)_auto_minmax(0,1fr)_minmax(0,1.1fr)_20px]">
                <span className="type-meta">
                  <LocalTime
                    value={row.match.scheduledAt}
                    sourceTimeZone={ws.plan.timezone}
                    format={{ day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }}
                    fallback="Chưa có giờ"
                  />
                </span>
                <span className="flex min-w-0 items-center gap-2 @4xl:flex-row-reverse @4xl:text-right">
                  <TeamLogo team={ws.team(row.series?.content.teamAId ?? row.row?.teamAId)} size={24} />
                  <span className="type-body truncate">{names[0]}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  {score("scoreA", names[0])}
                  <span aria-hidden>:</span>
                  {score("scoreB", names[1])}
                </span>
                <span className="flex min-w-0 items-center gap-2">
                  <TeamLogo team={ws.team(row.series?.content.teamBId ?? row.row?.teamBId)} size={24} />
                  <span className="type-body truncate">{names[1]}</span>
                </span>
                <span className="flex min-w-0 items-center gap-1">
                  {value.lost ? (
                    <span className="type-body flex h-9 min-w-0 flex-1 items-center rounded-md border border-dashed px-3 text-muted-foreground">
                      <span className="truncate">Không còn video</span>
                    </span>
                  ) : (
                    <Input
                      data-cell={`${index}:video`}
                      aria-label={`Video ${names[0]} gặp ${names[1]}`}
                      className="min-w-0 flex-1 bg-background"
                      type="url"
                      placeholder="Link video"
                      disabled={save.isPending || !ws.canEdit}
                      value={value.video}
                      onChange={(event) => set(row, lineWithLink(value, event.target.value))}
                      onKeyDown={(event) => onKey(event, index, "video")}
                      onPaste={(event) => onPaste(event, index, "video")}
                    />
                  )}
                  <Button
                    type="button"
                    variant={value.lost ? "secondary" : "ghost"}
                    size="icon"
                    aria-pressed={value.lost}
                    aria-label={`Không còn video ${names[0]} gặp ${names[1]}`}
                    title={value.lost ? "Bỏ đánh dấu không còn video" : "Không còn video: kênh đã ẩn hoặc xóa"}
                    // A match whose games all have videos of their own is not without one.
                    className={cn(!value.lost && gamesHaveVideos(row.games) && "invisible")}
                    disabled={save.isPending || !ws.canEdit}
                    onClick={() => set(row, lineWithLost(value, !value.lost))}
                  >
                    <VideoOff aria-hidden />
                  </Button>
                </span>
                {problem ? (
                  <CircleAlert className="size-4 text-destructive" aria-hidden />
                ) : row.series?.content.result && !touched ? (
                  <Check className="size-4 text-(--aov-success)" role="img" aria-label="Đã có tỷ số" />
                ) : (
                  <span />
                )}
              </div>
              {problem && <p className="type-meta mt-1 text-destructive">{problem}</p>}
            </div>
          )
        })}
        {!rows.length && (
          <p className="type-body px-5 py-6 text-muted-foreground">Chưa trận nào ở đây biết đủ hai đội.</p>
        )}
      </div>
      <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 border-t bg-background px-5 py-3">
        {failures > 0 && (
          <p className="type-body text-destructive" role="alert">
            {failures} trận chưa lưu được. Lý do ở từng dòng.
          </p>
        )}
        <Button type="button" disabled={!dirty || save.isPending} onClick={() => void submit()}>
          <Save aria-hidden />
          {progress ? `Đang lưu ${progress.done + 1}/${progress.total}…` : `Lưu ${changed.length || ""} trận`}
        </Button>
      </div>
    </>
  )
}
