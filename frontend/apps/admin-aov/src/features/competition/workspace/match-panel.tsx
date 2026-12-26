import { useState, type FormEvent, type ReactNode } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { PlannedMatch, ResultVerification } from "@aov/community-contracts"
import { Pencil, PlayCircle, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { Input } from "@aov/ui/components/input"
import { timeZoneLabel } from "@aov/ui/lib/time-zone"
import { confirmAction } from "@/components/confirm-dialog"
import { Field } from "@/features/community/components/profile-form-primitives"
import { OtherVideos, VideoOriginNote, videoLinkName } from "@/features/esports/components/video-links"
import { useVideoOrigins } from "@/features/esports/data/use-video-origins"
import { othersAfterMain, sameLinks, sameVideo } from "@/features/esports/model/video-links"
import { youtubeVideoId } from "@/features/esports/model/vod"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { RESULT_VERIFICATIONS } from "@/features/tournaments/components/tournament-metadata"
import {
  hasScore,
  hostOf,
  isWebLink,
  matchLabel,
  matchTitleLabel,
  resultProblem,
  zonedInputInstant,
  zonedInputTime,
} from "./model"
import { gamesHaveVideos } from "../model/schedule-model"
import { sideName } from "../schedule/match-names"
import { MatchPeople } from "./match-people"
import { BestOfField, SlotEditor } from "./plan-fields"
import type { Workspace } from "./parts"
import { NativeSelect } from "@/components/native-select"

/** What the panel shows: the facts, or one of its forms. */
export type MatchPanelMode = "view" | "result" | "video" | "plan"

/** One fact of the match: what it is, how it stands, and at its end what changes it. */
function Fact({ label, action, children }: { label: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b px-5 py-3">
      <div className="min-w-0 flex-1">
        <dt className="type-label text-muted-foreground">{label}</dt>
        <dd className="type-body mt-1 min-w-0">{children}</dd>
      </div>
      {action}
    </div>
  )
}

/** What edits a fact: a pencil where there is something to change, words where there is nothing yet. */
function EditFact({ empty, label, onClick }: { empty?: string; label: string; onClick: () => void }) {
  return empty ? (
    <Button type="button" variant="outline" size="sm" onClick={onClick}>
      {empty}
    </Button>
  ) : (
    <Button type="button" variant="ghost" size="icon" aria-label={label} title={label} onClick={onClick}>
      <Pencil aria-hidden />
    </Button>
  )
}

/**
 * Everything about one planned match, read-only: the score form and the schedule fields appear in place of their fact
 * only after the editor asks for them, and replacing or clearing a score that is already there is confirmed with both
 * values shown.
 */
export function MatchPanel({
  ws,
  match,
  initialMode = "view",
  games,
}: {
  ws: Workspace
  match: PlannedMatch
  /** The form a link asked for. */
  initialMode?: MatchPanelMode
  /** The games of the match, under its result. */
  games?: ReactNode
}) {
  const [mode, setMode] = useState<MatchPanelMode>(initialMode)
  const resolved = ws.resolved.get(match.key)
  const record = ws.series.find((row) => row.id === match.seriesId)
  const result = record?.content.result
  const video = youtubeVideoId(record?.content.sourceUrl)
  const lost = !video && !!record?.content.videoLost
  const own = ws.games?.filter(({ content }) => content.seriesId === match.seriesId) ?? []
  const withVideo = own.filter(({ content }) => youtubeVideoId(content.sourceUrl)).length
  const others = record?.content.otherVideos ?? []
  const origins = useVideoOrigins(video ? ws.entry.id : null, [record?.content.sourceUrl])
  const origin = origins.of(record?.content.sourceUrl)
  const ready = !!resolved?.teamAId && !!resolved?.teamBId
  const done = () => setMode("view")
  const stage = ws.plan.stages.find((row) => row.code === match.stageCode)
  // The score is kept in the match's record, which the pair gets on the way to it; a refusal shows over the page.
  const openAndScore = () =>
    void ws.openMatches().then(
      () => setMode("result"),
      () => {},
    )

  return (
    <>
      {resolved && !resolved.consistent && (
        <p className="type-body border-b px-5 py-3 text-destructive" role="alert">
          Kết quả không còn khớp suất thi đấu. Kiểm tra hai đội và BO của trận trước khi công bố.
        </p>
      )}
      <dl>
        {mode === "result" && record ? (
          <ResultForm ws={ws} match={match} onDone={done} />
        ) : (
          <Fact
            label="Kết quả"
            action={
              ws.canEdit &&
              (record ? (
                <EditFact
                  label="Sửa tỷ số"
                  empty={hasScore(resolved) ? undefined : "Nhập tỷ số"}
                  onClick={() => setMode("result")}
                />
              ) : (
                ready && <EditFact label="Nhập tỷ số" empty="Nhập tỷ số" onClick={openAndScore} />
              ))
            }
          >
            {result ? (
              <>
                {RESULT_VERIFICATIONS[result.verification]}
                {result.sourceUrl && (
                  <>
                    , nguồn{" "}
                    <a className="underline" href={result.sourceUrl} target="_blank" rel="noreferrer">
                      {hostOf(result.sourceUrl)}
                    </a>
                  </>
                )}
              </>
            ) : record || ready ? (
              "Chưa có tỷ số"
            ) : (
              "Chờ đội từ các trận trước"
            )}
          </Fact>
        )}
      </dl>
      {games}
      <dl>
        {record &&
          (mode === "video" ? (
            <VideoForm
              ws={ws}
              match={match}
              keptLabel={origin?.channelTitle ?? null}
              asksLost={lost || !gamesHaveVideos(own)}
              onDone={done}
            />
          ) : (
            <Fact
              label="Video"
              action={
                ws.canEdit && (
                  <EditFact
                    label="Đổi video"
                    empty={video || lost ? undefined : "Gắn video"}
                    onClick={() => setMode("video")}
                  />
                )
              }
            >
              <span className="flex flex-wrap gap-x-3 gap-y-1">
                {video ? (
                  <a
                    className="inline-flex items-center gap-1.5 underline"
                    href={record.content.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <PlayCircle className="size-4" aria-hidden /> {origin?.channelTitle ?? "YouTube"}
                  </a>
                ) : record.content.sourceUrl ? (
                  <a className="underline" href={record.content.sourceUrl} target="_blank" rel="noreferrer">
                    {lost ? "Không còn video" : "Chưa có video"} ({hostOf(record.content.sourceUrl)})
                  </a>
                ) : lost ? (
                  "Không còn video"
                ) : (
                  "Chưa có"
                )}
                {others.map((link) => (
                  <a key={link.url} className="underline" href={link.url} target="_blank" rel="noreferrer">
                    {videoLinkName(link)}
                  </a>
                ))}
              </span>
              {video && <VideoOriginNote origin={origin} />}
              {!video && withVideo > 0 && (
                <p className="type-meta mt-1">
                  {withVideo === own.length
                    ? "Mọi ván đã có video riêng."
                    : `${withVideo}/${own.length} ván có video riêng.`}
                </p>
              )}
            </Fact>
          ))}
        {record && (
          <div className="border-b px-5 py-3">
            <MatchPeople ws={ws} record={record} />
          </div>
        )}
        {mode === "plan" ? (
          <PlanForm ws={ws} match={match} onDone={done} />
        ) : (
          <Fact label="Lịch" action={ws.canEdit && <EditFact label="Sửa lịch" onClick={() => setMode("plan")} />}>
            {stage ? `${stage.name}, vòng ${match.round}` : `Vòng ${match.round}`}
          </Fact>
        )}
      </dl>
    </>
  )
}

/**
 * The match's video links on their own, so a video can be attached before or after the score is known. The main video is
 * the one the games' seconds are counted on; other videos, such as a re-stream with other commentators, are links to
 * watch beside it, and the main video a new one replaces joins them unless the editor says otherwise. A match whose
 * channel hid or deleted the video is marked so, which a new video takes back.
 */
function VideoForm({
  ws,
  match,
  keptLabel,
  asksLost,
  onDone,
}: {
  ws: Workspace
  match: PlannedMatch
  /** The name the main video keeps among the other videos once replaced: the channel that published it. */
  keptLabel: string | null
  /** The match can be marked as having no video left: not all its games have one of their own. */
  asksLost: boolean
  onDone: () => void
}) {
  const client = useQueryClient()
  const record = ws.series.find((row) => row.id === match.seriesId)!
  const current = record.content.sourceUrl ?? ""
  const [url, setUrl] = useState(current)
  const [others, setOthers] = useState(record.content.otherVideos ?? [])
  const [keep, setKeep] = useState(true)
  const wasLost = !youtubeVideoId(current) && !!record.content.videoLost
  const [marked, setMarked] = useState(wasLost)
  const lost = marked && !youtubeVideoId(url)
  const [problem, setProblem] = useState("")
  // Asked only where the main video goes and is not listed among the others yet.
  const replaces =
    !!current && !!url.trim() && !sameVideo(current, url) && !others.some((link) => sameVideo(link.url, current))
  const nextOthers = () =>
    othersAfterMain({ sourceUrl: current, otherVideos: others }, url.trim(), replaces && keep, keptLabel)
  const save = useMutation({
    mutationFn: () =>
      tournamentApi.save("series", record, {
        ...record.content,
        sourceUrl: url.trim() || undefined,
        otherVideos: nextOthers(),
        videoLost: lost || null,
      }),
    meta: { silent: true, successMessage: "Đã lưu video của trận." },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: tournamentKeys.all })
      onDone()
    },
  })
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const next = url.trim()
    const invalid = next && !isWebLink(next) ? "Link cần bắt đầu bằng https:// hoặc http://." : ""
    setProblem(invalid)
    if (invalid) return
    if (next === current && lost === wasLost && sameLinks(nextOthers(), record.content.otherVideos)) return onDone()
    if (youtubeVideoId(current) && next !== current) {
      const confirmed = await confirmAction({
        title: next ? "Đổi video của trận?" : "Gỡ video của trận?",
        description: `${current} → ${next || "không có video"}. Mốc thời gian đã ghi ở các ván dùng video riêng của từng ván và không tự đổi theo.`,
        confirmLabel: next ? "Đổi video" : "Gỡ video",
      })
      if (!confirmed) return
    }
    save.mutate()
  }
  return (
    <form className="space-y-4 border-b bg-muted/40 px-5 py-4" onSubmit={submit} aria-label="Video của trận">
      <Field
        label="Video chính (mốc giờ các ván tính theo video này) hoặc trang nguồn"
        type="url"
        autoFocus
        placeholder="https://www.youtube.com/watch?v=…"
        value={url}
        onChange={(event) => setUrl(event.target.value)}
      />
      {replaces && (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={keep} onCheckedChange={(checked) => setKeep(checked === true)} />
          Giữ video cũ ở Video khác
        </label>
      )}
      {asksLost && (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={lost}
            disabled={save.isPending}
            onCheckedChange={(checked) => {
              setMarked(checked === true)
              // The link of a video that is gone goes with it; the page of a source stays.
              if (checked === true && youtubeVideoId(url)) setUrl("")
            }}
          />
          Không còn video: kênh đã ẩn hoặc xóa
        </label>
      )}
      <div className="space-y-1.5">
        <p className="type-label text-muted-foreground">Video khác, chỉ để xem</p>
        <OtherVideos
          links={others}
          main={url}
          disabled={save.isPending}
          onChange={setOthers}
          onMain={(link) => {
            const label = sameVideo(url, current) ? keptLabel : null
            setOthers(othersAfterMain({ sourceUrl: url.trim(), otherVideos: others }, link.url, true, label))
            setUrl(link.url)
          }}
        />
      </div>
      {(problem || save.error) && (
        <p className="type-body text-destructive" role="alert">
          {problem || tournamentError(save.error)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={save.isPending}>
          Lưu video
        </Button>
        <Button type="button" variant="ghost" disabled={save.isPending} onClick={onDone}>
          Hủy
        </Button>
      </div>
    </form>
  )
}

function ResultForm({ ws, match, onDone }: { ws: Workspace; match: PlannedMatch; onDone: () => void }) {
  const client = useQueryClient()
  const names = [sideName(ws, match, "a"), sideName(ws, match, "b")] as const
  const record = ws.series.find((row) => row.id === match.seriesId)!
  const current = record.content.result
  const [scoreA, setScoreA] = useState(current ? String(current.scoreA) : "")
  const [scoreB, setScoreB] = useState(current ? String(current.scoreB) : "")
  const [source, setSource] = useState(current?.sourceUrl || ws.plan.sourceUrl || "")
  const [verification, setVerification] = useState<ResultVerification>(current?.verification ?? "UNVERIFIED")
  const [problem, setProblem] = useState("")
  const number = (value: string) => (value.trim() === "" ? null : Number(value))

  const save = useMutation({
    mutationFn: (clear: boolean) =>
      tournamentApi.save("series", record, {
        ...record.content,
        result: clear
          ? null
          : {
              scoreA: number(scoreA)!,
              scoreB: number(scoreB)!,
              sourceUrl: source.trim(),
              verification,
              verifiedOn: current?.verifiedOn ?? null,
            },
      }),
    meta: { silent: true, successMessage: "Đã lưu tỷ số." },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: tournamentKeys.all })
      onDone()
    },
  })

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const a = number(scoreA)
    const b = number(scoreB)
    const invalid = resultProblem(match.bestOf, a, b, source)
    setProblem(invalid ?? "")
    if (invalid) return
    if (current && (current.scoreA !== a || current.scoreB !== b)) {
      const confirmed = await confirmAction({
        title: "Đổi tỷ số đã nhập?",
        description: `${names[0]} ${current.scoreA} : ${current.scoreB} ${names[1]} → ${a} : ${b}. Bảng xếp hạng và nhánh đấu trong bản nháp đổi theo; trang công khai chỉ đổi sau khi công bố lại.`,
        confirmLabel: "Đổi tỷ số",
      })
      if (!confirmed) return
    }
    save.mutate(false)
  }
  const clear = async () => {
    if (!current) return
    const confirmed = await confirmAction({
      title: "Xóa tỷ số của trận này?",
      description: `${names[0]} ${current.scoreA} : ${current.scoreB} ${names[1]} sẽ trở về chưa có kết quả. Các ván đã ghi không bị xóa.`,
      confirmLabel: "Xóa tỷ số",
    })
    if (confirmed) save.mutate(true)
  }

  return (
    <form
      className="space-y-4 border-b bg-muted/40 px-5 py-4"
      onSubmit={submit}
      aria-label={`Tỷ số ${names[0]} gặp ${names[1]}`}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <div className="flex items-center gap-2">
            <span className="type-body min-w-0 flex-1 truncate text-right">{names[0]}</span>
            <Input
              aria-label={`Số ván thắng của ${names[0]}`}
              className="w-16 text-center"
              inputMode="numeric"
              autoFocus
              value={scoreA}
              onChange={(event) => setScoreA(event.target.value.replace(/\D/g, ""))}
            />
            <span aria-hidden>:</span>
            <Input
              aria-label={`Số ván thắng của ${names[1]}`}
              className="w-16 text-center"
              inputMode="numeric"
              value={scoreB}
              onChange={(event) => setScoreB(event.target.value.replace(/\D/g, ""))}
            />
            <span className="type-body min-w-0 flex-1 truncate">{names[1]}</span>
          </div>
        </div>
        <Field label="Nguồn kết quả" type="url" value={source} onChange={(event) => setSource(event.target.value)} />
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
      {(problem || save.error) && (
        <p className="type-body text-destructive" role="alert">
          {problem || tournamentError(save.error)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={save.isPending}>
          Lưu tỷ số
        </Button>
        <Button type="button" variant="ghost" disabled={save.isPending} onClick={onDone}>
          Hủy
        </Button>
        {current && (
          <Button
            type="button"
            variant="ghost"
            className="ml-auto text-destructive"
            disabled={save.isPending}
            onClick={clear}
          >
            <Trash2 aria-hidden /> Xóa tỷ số
          </Button>
        )}
      </div>
    </form>
  )
}

/** Schedule fields of the plan. They change the draft plan only, which the save-draft button writes. */
function PlanForm({ ws, match, onDone }: { ws: Workspace; match: PlannedMatch; onDone: () => void }) {
  const index = ws.plan.matches.findIndex((row) => row.key === match.key)
  const update = (patch: Partial<PlannedMatch>) =>
    ws.change(
      "matches",
      ws.plan.matches.map((row) => (row.key === match.key ? { ...row, ...patch } : row)),
    )
  const remove = async () => {
    const confirmed = await confirmAction({
      title: "Bỏ trận nháp này?",
      description: `${matchLabel(match)} chưa có loạt trận thật nên sẽ bị gỡ khỏi lịch khi bạn lưu bản nháp.`,
      confirmLabel: "Bỏ trận",
    })
    if (!confirmed) return
    ws.change(
      "matches",
      ws.plan.matches.filter((row) => row.key !== match.key),
    )
  }
  return (
    <div className="space-y-4 border-b bg-muted/40 px-5 py-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Tên trận"
          value={match.label ?? ""}
          placeholder={matchTitleLabel(match) ?? undefined}
          onChange={(event) => update({ label: event.target.value || null })}
        />
        <label className="grid gap-2">
          <span className="type-label">Giai đoạn</span>
          <NativeSelect
            className="w-full"
            value={match.stageCode}
            onChange={(event) => update({ stageCode: event.target.value })}
          >
            {ws.plan.stages.map((stage) => (
              <option key={stage.code} value={stage.code}>
                {stage.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <Field
          label="Vòng đấu"
          type="number"
          min={1}
          value={match.round}
          onChange={(event) => update({ round: Math.max(1, Number(event.target.value)) })}
        />
        <BestOfField
          label="BO của trận"
          disabled={!!match.seriesId}
          value={match.bestOf}
          onChange={(bestOf) => update({ bestOf })}
        />
        <SlotEditor
          label="Đội A"
          value={match.a}
          teams={ws.teams}
          entrants={ws.plan.entrants}
          previous={ws.plan.matches.slice(0, index)}
          disabled={!!match.seriesId}
          onChange={(a) => update({ a })}
        />
        <SlotEditor
          label="Đội B"
          value={match.b}
          teams={ws.teams}
          entrants={ws.plan.entrants}
          previous={ws.plan.matches.slice(0, index)}
          disabled={!!match.seriesId}
          onChange={(b) => update({ b })}
        />
        <Field
          label={`Giờ đấu (${timeZoneLabel(ws.plan.timezone)})`}
          type="datetime-local"
          value={zonedInputTime(match.scheduledAt, ws.plan.timezone)}
          onChange={(event) => update({ scheduledAt: zonedInputInstant(event.target.value, ws.plan.timezone) })}
        />
        <Field
          label="Ngày đấu khi chưa có giờ"
          type="date"
          disabled={!!match.scheduledAt}
          value={match.day ?? ""}
          onChange={(event) => update({ day: event.target.value || null })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" disabled={!ws.dirty || ws.busy} onClick={() => ws.run("save")}>
          Lưu bản nháp
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Xong
        </Button>
        {!match.seriesId && (
          <Button type="button" variant="ghost" className="ml-auto text-destructive" onClick={remove}>
            <Trash2 aria-hidden /> Bỏ trận nháp
          </Button>
        )}
      </div>
    </div>
  )
}
