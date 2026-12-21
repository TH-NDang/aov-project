import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router"
import {
  personRoleLabels,
  type DocumentView,
  type RosterMembershipContent,
  type TournamentContent,
} from "@aov/community-contracts"
import { Check, ChevronRight } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { confirmAction } from "@/components/confirm-dialog"
import { STATUS_LABELS } from "@/features/esports/model/labels"
import { seriesLabel } from "@/features/esports/model/series-label"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { LANE_LABELS } from "@/lib/lanes"
import { LINE_STATUS_LABELS } from "../peek/peek-model"
import { staffMovedTo, type DataIssue } from "./data-checks"
import { plannedFromSeries } from "./outside-series"
import { Chip, type Workspace, type WorkspaceFocus } from "./parts"
import { STEP_LABELS, type WorkspaceCheck, type WorkspaceStep } from "./model"
import { SheetSection } from "./side-sheet"
import type { DataIssues } from "./use-data-issues"

type Fix = { label: string; run: () => void }
type Jump = { label: string; step: WorkspaceStep; focus?: WorkspaceFocus } | { label: string; to: string }
/** One issue in words: what is wrong, what Admin can fix on the spot, and where the rest is fixed. */
type IssueView = { title: string; detail: string; fixes?: Fix[]; jumps?: Jump[] }

const SHOWN = 6

/**
 * What still has to be done in this tournament, in one list: the data faults Admin sees, each with its fix or a way
 * straight to it (spec 04, the data check panel), then what is not recorded yet. Fixes of records are written straight
 * away after a confirmation; those of the plan go into the draft.
 */
export function DataChecksPanel({
  ws,
  record,
  found,
  missing,
}: {
  ws: Workspace
  record?: DocumentView<TournamentContent>
  found: DataIssues
  /** What the workspace's checks find missing, what publishing waits for first. */
  missing: WorkspaceCheck[]
}) {
  const client = useQueryClient()
  const [all, setAll] = useState(false)
  const staff = record?.content.staff ?? []
  const { issues, checking, teamName, nickname } = found
  const personName = (id: string) => ws.entry.content.people?.[id]?.name ?? "Người chưa rõ tên"
  const rowPlayer = (row: DocumentView<RosterMembershipContent>) => nickname(row.content.playerId)
  /** A roster line by what tells it from the other line of a pair: its lane and standing, else its place. */
  const rowHint = (row: DocumentView<RosterMembershipContent>, pair: DocumentView<RosterMembershipContent>[]) => {
    const words = (line: DocumentView<RosterMembershipContent>) =>
      [
        line.content.lane && LANE_LABELS[line.content.lane].short,
        line.content.status && LINE_STATUS_LABELS[line.content.status],
      ]
        .filter(Boolean)
        .join(", ")
    const own = words(row)
    return own && pair.every((other) => other === row || words(other) !== own) ? own : `dòng ${pair.indexOf(row) + 1}`
  }
  const fix = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    meta: { silent: true, successMessage: "Đã sửa." },
    onSuccess: () => client.invalidateQueries({ queryKey: tournamentKeys.all }),
  })
  const ask = (
    question: { title: string; description: string; confirmLabel: string },
    action: () => Promise<unknown> | void,
    draft = false,
  ) =>
    void confirmAction({ ...question, tone: draft ? "publish" : undefined }).then((confirmed) => {
      if (!confirmed) return
      if (draft) void action()
      else fix.mutate(async () => action())
    })

  const removeRow = (row: DocumentView<RosterMembershipContent>, other: DocumentView<RosterMembershipContent>) =>
    ask(
      {
        title: `Bỏ dòng ${rowPlayer(row)} khỏi đội hình?`,
        description: `${rowPlayer(row)} và ${rowPlayer(other)} ở ${teamName(row.content.teamId)} có vẻ là cùng một người. Dòng ${rowPlayer(row)} (${rowHint(row, [row, other])}) vào thùng rác và khôi phục được; hồ sơ tuyển thủ giữ nguyên.`,
        confirmLabel: "Bỏ dòng",
      },
      () => tournamentApi.remove("roster-memberships", row),
    )

  const view = (issue: DataIssue): IssueView => {
    switch (issue.kind) {
      case "STAFF_OFF_TEAMS": {
        const to = issue.suggestedTeamId
        return {
          title: "Ban huấn luyện ghi ở đội không tham dự",
          detail: `${personName(issue.staff.pageId)} (${personRoleLabels[issue.staff.role]}) đang ghi ở ${teamName(issue.staff.teamId)}, một đội không có trong giải, nên không hiện ở đội nào.${
            to ? "" : " Giải không có đội nào cùng tên: sửa ở bảng ban huấn luyện của đội."
          }`,
          fixes:
            to && record
              ? [
                  {
                    label: `Chuyển sang ${teamName(to)}`,
                    run: () =>
                      ask(
                        {
                          title: "Chuyển ban huấn luyện sang đúng đội?",
                          description: `${personName(issue.staff.pageId)} (${personRoleLabels[issue.staff.role]}): ${teamName(issue.staff.teamId)} → ${teamName(to)}.`,
                          confirmLabel: "Chuyển",
                        },
                        () =>
                          tournamentApi.save("tournaments", record, {
                            ...record.content,
                            staff: staffMovedTo(staff, issue.staff, to),
                          }),
                      ),
                  },
                ]
              : [],
        }
      }
      case "ROSTER_SAME_PERSON":
        return {
          title: "Có thể một tuyển thủ bị ghi hai lần",
          detail: `${rowPlayer(issue.rows[0])} và ${rowPlayer(issue.rows[1])} ở ${teamName(issue.teamId)} là hai hồ sơ có tên giống nhau. Nếu là một người, bỏ một dòng ở đây hoặc gộp hai hồ sơ ở “Mở hồ sơ”.`,
          fixes: issue.rows.map((row, index) => ({
            label: `Bỏ dòng ${rowPlayer(row)} (${rowHint(row, issue.rows)})`,
            run: () => removeRow(row, issue.rows[1 - index]!),
          })),
          jumps: [{ label: "Mở hồ sơ", step: "teams", focus: { team: issue.teamId, open: "record" } }],
        }
      case "PLAYS_WITHOUT_ROSTER": {
        const from = issue.rosterTeamId
        return {
          title: "Đội có trận nhưng chưa có đội hình",
          detail: from
            ? `${teamName(issue.teamId)} có trận ở giải, còn đội hình lại ghi cho ${teamName(from)}, một đội cùng tên không có trận nào. Chuyển đội hình sang nếu là cùng một đội.`
            : `${teamName(issue.teamId)} có trận ở giải nhưng chưa có tuyển thủ nào trong đội hình.`,
          fixes: from
            ? [
                {
                  label: `Chuyển ${issue.rosterRows.length} dòng đội hình`,
                  run: () =>
                    ask(
                      {
                        title: "Chuyển đội hình sang đội có trận?",
                        description: `${issue.rosterRows.length} dòng đội hình: ${teamName(from)} → ${teamName(issue.teamId)}.`,
                        confirmLabel: "Chuyển đội hình",
                      },
                      () =>
                        tournamentApi.rosterBatch({
                          update: issue.rosterRows.map((row) => ({
                            id: row.id,
                            version: row.version,
                            content: { ...row.content, teamId: issue.teamId },
                          })),
                        }),
                    ),
                },
              ]
            : [],
          jumps: from ? [] : [{ label: "Mở đội hình", step: "teams", focus: { team: issue.teamId, open: "roster" } }],
        }
      }
      case "GAMES_OUTSIDE_PATCH_RANGE":
        return {
          title: "Ván chưa thuộc patch nào",
          detail: `${issue.games} ván không rơi vào dòng patch nào của giai đoạn${
            issue.firstLineOn ? ` (dòng sớm nhất từ ${formatCalendarDate(issue.firstLineOn)})` : ""
          }, nên chưa biết ván dùng tướng, trang bị và phù hiệu của bản nào. Sửa các dòng patch ở thể thức, hoặc chọn patch riêng cho ván.`,
          jumps: [{ label: "Mở thể thức", step: "format" }],
        }
      case "UNLINKED_MVP":
        return {
          title: "MVP chưa gắn với hồ sơ tuyển thủ",
          detail: `${issue.games} ván có tên MVP trong ghi chú nhưng chưa chọn tuyển thủ đó, nên trang tuyển thủ chưa đếm các lần MVP này.`,
          jumps: [{ label: "Mở “Liên kết cần xem”", to: "/link-review" }],
        }
      case "SCORE_DIFFERS":
        return {
          title: "Tỷ số trận khác với các ván đã ghi",
          detail: `${issue.matches} trận có tỷ số không bằng số ván mỗi đội thắng trong các ván đã ghi.`,
          jumps: [{ label: "Xem các trận", step: "schedule", focus: { show: "SCORE_DIFFERS" } }],
        }
      case "SCORE_UNREAD":
        return {
          title: "Đã ghi đủ ván nhưng chưa có tỷ số",
          detail: `${issue.matches} trận đã có đội thắng ở mọi ván mà chưa nhập tỷ số trận.`,
          jumps: [{ label: "Nhập tỷ số", step: "schedule", focus: { show: "NO_SCORE", open: "results" } }],
        }
      case "ROSTER_LANES": {
        const lanes = (list: typeof issue.crowded) => list.map((lane) => LANE_LABELS[lane].short).join(", ")
        return {
          title: "Đội hình chính chưa đủ năm vị trí",
          detail: `${teamName(issue.teamId)}: ${[
            ...(issue.crowded.length ? [`nhiều người cùng ghi ${lanes(issue.crowded)}`] : []),
            ...(issue.empty.length ? [`chưa ai ghi ${lanes(issue.empty)}`] : []),
          ].join(", ")}. Sửa vị trí của người thi đấu chính trong đội hình.`,
          jumps: [{ label: "Mở đội hình", step: "teams", focus: { team: issue.teamId, open: "roster" } }],
        }
      }
      case "PLAYER_TWO_TEAMS":
        return {
          title: "Một tuyển thủ thi đấu chính ở hai đội",
          detail: `${nickname(issue.playerId)} là người thi đấu chính của cả ${issue.teamIds.map(teamName).join(" và ")}. Giữ ở một đội; ở đội kia đổi sang dự bị hoặc đã rời.`,
          jumps: issue.teamIds.map((team) => ({
            label: `Mở ${teamName(team)}`,
            step: "teams" as const,
            focus: { team, open: "roster" },
          })),
        }
      case "SERIES_OUTSIDE_PLAN": {
        const matches = plannedFromSeries(ws.plan, issue.series)
        return {
          title: "Trận đã tạo nhưng chưa có trong lịch",
          detail: `${issue.series.length} trận đã tạo cho giải nhưng chưa nằm trong lịch, nên chưa tính vào bảng xếp hạng và nhánh đấu: ${issue.series
            .slice(0, 2)
            .map(
              (row) =>
                seriesLabel(row.content) || `${teamName(row.content.teamAId)} gặp ${teamName(row.content.teamBId)}`,
            )
            .join(", ")}${issue.series.length > 2 ? "…" : ""}`,
          fixes: matches
            ? [
                {
                  label: `Đưa ${issue.series.length} trận vào lịch`,
                  run: () =>
                    ask(
                      {
                        title: `Đưa ${issue.series.length} trận vào lịch?`,
                        description:
                          "Trận được thêm vào giai đoạn cùng mã, giữ nguyên đội, giờ và tỷ số. Hoàn tác được trước khi lưu bản nháp.",
                        confirmLabel: "Đưa vào lịch",
                      },
                      () => ws.change("matches", [...ws.plan.matches, ...matches]),
                      true,
                    ),
                },
              ]
            : [],
        }
      }
      case "STAGE_ORDER":
        return {
          title: "Giai đoạn chưa xếp theo ngày thi đấu",
          detail: `Đang xếp ${ws.plan.stages.map((stage) => stage.name).join(" → ")}; theo ngày thi đấu là ${issue.stages.map((stage) => stage.name).join(" → ")}.`,
          fixes: [{ label: "Xếp theo ngày thi đấu", run: () => ws.change("stages", issue.stages) }],
        }
      case "BRACKET_LOOSE":
        return {
          title: "Nhánh đấu chưa nối",
          detail: `${issue.stageName}: kết quả cho biết ${issue.links} chỗ đội thắng hoặc đội thua đi tiếp vào trận sau, nhưng nhánh chưa nối các chỗ đó.`,
          jumps: [{ label: "Nối nhánh", step: "schedule", focus: { stage: issue.stageCode } }],
        }
      case "OUTSIDE_DATES":
        return {
          title: "Có trận ngoài thời gian của giải",
          detail: `${issue.matches} trận nằm ngoài ngày bắt đầu và kết thúc đã ghi${
            record?.content.startsOn && record.content.endsOn
              ? ` (${formatCalendarDate(record.content.startsOn)} – ${formatCalendarDate(record.content.endsOn)})`
              : ""
          }.`,
          fixes: record
            ? [
                {
                  label: "Đặt ngày theo lịch đấu",
                  run: () =>
                    ask(
                      {
                        title: "Đổi thời gian của giải?",
                        description: `${formatCalendarDate(record.content.startsOn!)} – ${formatCalendarDate(record.content.endsOn!)} → ${formatCalendarDate(issue.from)} – ${formatCalendarDate(issue.to)}.`,
                        confirmLabel: "Đổi thời gian",
                      },
                      () =>
                        tournamentApi.save("tournaments", record, {
                          ...record.content,
                          startsOn: issue.from,
                          endsOn: issue.to,
                        }),
                    ),
                },
              ]
            : [],
        }
      case "TEAM_TWICE":
        return {
          title: "Một đội có hai trận cùng giờ",
          detail: `${teamName(issue.teamId)} có hai trận cùng một giờ thi đấu. Sửa giờ của một trận.`,
          jumps: [{ label: "Mở lịch", step: "schedule", focus: { key: issue.matchKeys[1], open: "times" } }],
        }
      case "STATUS_STALE":
        return {
          title: "Trạng thái giải không khớp với ngày",
          detail: `${issue.reason} nhưng giải đang ghi "${STATUS_LABELS[record?.content.status ?? "UNKNOWN"]}".`,
          fixes: record
            ? [
                {
                  label: `Đặt "${STATUS_LABELS[issue.status]}"`,
                  run: () =>
                    ask(
                      {
                        title: "Đổi trạng thái của giải?",
                        description: `${STATUS_LABELS[record.content.status ?? "UNKNOWN"]} → ${STATUS_LABELS[issue.status]}.`,
                        confirmLabel: "Đổi trạng thái",
                      },
                      () => tournamentApi.save("tournaments", record, { ...record.content, status: issue.status }),
                    ),
                },
              ]
            : [],
        }
    }
  }
  const shown = all ? issues : issues.slice(0, SHOWN)
  const count = issues.length + missing.length

  return (
    <SheetSection title="Cần làm" meta={count || undefined}>
      {fix.error && (
        <p className="type-body px-5 pb-3 text-destructive" role="alert">
          {tournamentError(fix.error)}
        </p>
      )}
      {!count && (
        <p className="type-body flex items-center gap-2 px-5 pb-3 text-muted-foreground">
          {!checking && <Check className="size-4 text-(--aov-success)" aria-hidden />}
          {checking ? "Đang kiểm tra…" : "Không còn việc nào đang chờ."}
        </p>
      )}
      {issues.length > 0 && (
        <ul>
          {shown.map((issue) => {
            const { title, detail, fixes = [], jumps = [] } = view(issue)
            return (
              <li key={issue.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2">
                <span className="min-w-60 flex-1">
                  <span className="type-body block">{title}</span>
                  <span className="type-meta block">{detail}</span>
                </span>
                {((ws.canEdit && fixes.length > 0) || jumps.length > 0) && (
                  <div className="flex flex-wrap gap-2">
                    {ws.canEdit &&
                      fixes.map((action) => (
                        <Button
                          key={action.label}
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={fix.isPending}
                          onClick={action.run}
                        >
                          {action.label}
                        </Button>
                      ))}
                    {jumps.map((jump) =>
                      "to" in jump ? (
                        <Button key={jump.label} asChild variant="outline" size="sm">
                          <Link to={jump.to}>{jump.label}</Link>
                        </Button>
                      ) : (
                        <Button
                          key={jump.label}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => ws.go(jump.step, jump.focus)}
                        >
                          {jump.label}
                        </Button>
                      ),
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {issues.length > SHOWN && (
        <button type="button" className="type-body w-full px-5 py-2 text-left underline" onClick={() => setAll(!all)}>
          {all ? "Thu gọn" : `Xem thêm ${issues.length - SHOWN} việc`}
        </button>
      )}
      {missing.length > 0 && (
        <ul className="pb-2">
          {missing.map((check) => (
            <li key={check.id}>
              <button
                type="button"
                onClick={() => ws.go(check.step, check.focus)}
                className="flex w-full items-center gap-3 px-5 py-2 text-left hover:bg-muted/60"
              >
                <span className="min-w-0 flex-1">
                  <span className="type-body block">{check.label}</span>
                  <span className="type-meta block">
                    {check.detail}. Sửa ở “{STEP_LABELS[check.step]}”.
                  </span>
                </span>
                {check.required && <Chip tone="warn">Cần để xuất bản</Chip>}
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </SheetSection>
  )
}
