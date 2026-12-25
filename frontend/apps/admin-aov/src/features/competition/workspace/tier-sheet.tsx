import { useState } from "react"
import { Link, useNavigate } from "react-router"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { DocumentView, TierAssessment, TierPin, TournamentContent } from "@aov/community-contracts"
import {
  cancelledReading,
  criterionName,
  criterionReading,
  hasTier,
  TIER_FLOORS,
  type TierScore,
} from "@aov/community-contracts/tier-points"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { LocalTime } from "@aov/ui/components/local-time"
import { TierEmblem } from "@aov/ui/components/tier-emblem"
import { confirmDiscard } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { TIER_LABELS } from "@/features/esports/model/labels"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { TOURNAMENT_TIERS } from "@/features/tournaments/components/tournament-metadata"
import { tierGaps, type TierGap } from "@/features/tournaments/model/tier-rules"
import { formatNumber, readerLocale } from "@/lib/text"
import type { WorkspaceStep } from "./model"
import { Notice, type Workspace, type WorkspaceFocus } from "./parts"
import { SheetSection, SideSheet } from "./side-sheet"

const MAX_REASON = 300
const PINNABLE = ["S", "A", "B", "C", "D"] as const satisfies readonly TierPin["tier"][]

/** Contracts word themselves in both languages of the Stream; Admin is in Vietnamese. */
const vietnamese = (text: string) => text

const pointsText = ({ points }: TierScore) => `${formatNumber(points)} trên 100 điểm`

/** How the tier of a tournament stands, in the line that opens its sheet. */
export function tierSummary(
  { tier = "UNKNOWN", tierPin, competitionType }: TournamentContent,
  assessment?: TierAssessment | null,
) {
  if (!hasTier(competitionType)) return "Solo 1v1, không xếp hạng"
  if (tierPin) return `${TIER_LABELS[tierPin.tier]}, ghim: ${tierPin.reason}`
  if (assessment) return `${TIER_LABELS[tier]}, ${pointsText(assessment.score)}`
  return tier === "UNKNOWN" ? TIER_LABELS.UNKNOWN : `${TIER_LABELS[tier]} dự kiến`
}

/** What each criterion gave the tournament and what it was read from, a line to each. */
function Points({ score }: { score: TierScore }) {
  const cancelled = cancelledReading(score.facts, vietnamese)
  return (
    <>
      {cancelled && (
        <div className="px-5 pb-3">
          <Notice tone="warn">{cancelled}</Notice>
        </div>
      )}
      <ul className="grid gap-2.5 px-5 pt-1 pb-5">
        {score.parts.map(({ criterion, points, most }) => (
          <li
            key={criterion}
            className="type-body grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 sm:grid-cols-[7.5rem_minmax(0,1fr)_auto]"
          >
            <span className="font-semibold">{criterionName(criterion, vietnamese)}</span>
            <span className="row-start-2 text-muted-foreground sm:row-start-auto">
              {criterionReading(criterion, score.facts, vietnamese, readerLocale() ?? "vi")}
            </span>
            <span className="text-right text-muted-foreground tabular-nums">
              {points == null ? (
                "Chưa tính"
              ) : (
                <>
                  <b className="text-foreground">{formatNumber(points)}</b>/{most}
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Where the missing part of the record is written. */
const FILL: Record<TierGap["kind"], { label: string; step: WorkspaceStep; focus: WorkspaceFocus }> = {
  VIDEO: { label: "Xem các trận", step: "schedule", focus: { show: "NO_VIDEO" } },
  PRIZE: { label: "Ghi tiền thưởng", step: "overview", focus: { open: "prizes" } },
  DRAFT: { label: "Mở thể thức", step: "format", focus: {} },
}

/**
 * The tier of a tournament: its points once it has begun, and the way to hold another tier against them for a special
 * case, with the reason readers are told. Before that, the tier expected of it. Written to its record on save.
 */
export function TierSheet({
  ws,
  tournament,
  onClose,
}: {
  ws: Workspace
  tournament: DocumentView<TournamentContent>
  onClose: () => void
}) {
  const client = useQueryClient()
  const { content } = tournament
  const { score, previousTier, changedAt } = ws.entry.tierAssessment ?? {}
  const navigate = useNavigate()
  const [pinned, setPinned] = useState<TierPin["tier"] | "">(content.tierPin?.tier ?? "")
  const [reason, setReason] = useState(content.tierPin?.reason ?? "")
  const [expected, setExpected] = useState(content.tier ?? "UNKNOWN")
  const unchanged =
    pinned === (content.tierPin?.tier ?? "") &&
    (!pinned || reason.trim() === content.tierPin?.reason) &&
    expected === (content.tier ?? "UNKNOWN")
  const save = useMutation({
    mutationFn: () =>
      tournamentApi.save("tournaments", tournament, {
        ...content,
        tier: expected,
        tierPin: pinned ? { tier: pinned, reason: reason.trim() } : undefined,
      }),
    meta: { silent: true, successMessage: "Đã lưu hạng giải." },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: tournamentKeys.all })
      onClose()
    },
  })
  const leave = async (then: () => void) => {
    if (
      unchanged ||
      (await confirmDiscard({ title: "Bỏ thay đổi hạng giải?", description: "Hạng vừa sửa chưa được lưu." }))
    )
      then()
  }
  const close = () => leave(onClose)
  const disabled = !ws.canEdit || save.isPending
  const tier = content.tierPin?.tier ?? content.tier ?? "UNKNOWN"
  const next = score && TIER_FLOORS[TIER_FLOORS.findIndex(([floor]) => floor === score.tier) - 1]
  const gaps = score ? tierGaps(score) : []
  return (
    <SideSheet
      title="Hạng giải"
      about="Điểm từng mục của giải và hạng ghim cho trường hợp đặc biệt"
      meta={
        <>
          Tự tính lại khi có số liệu mới.{" "}
          <Link
            to="/tournaments/tiers"
            className="font-semibold text-foreground hover:underline"
            onClick={(event) => {
              if (unchanged) return
              event.preventDefault()
              void leave(() => void navigate("/tournaments/tiers"))
            }}
          >
            Cách tính hạng
          </Link>
        </>
      }
      onClose={() => void close()}
      footer={
        ws.canEdit && (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => void close()}>
              Đóng
            </Button>
            <Button
              type="button"
              disabled={disabled || unchanged || (!!pinned && !reason.trim())}
              onClick={() => save.mutate()}
            >
              Lưu
            </Button>
          </div>
        )
      }
    >
      <SheetSection
        title={score ? pointsText(score) : "Chưa có điểm"}
        meta={
          score && (
            <>
              {next && `Hạng ${next[0]} từ ${next[1]} điểm. `}
              {previousTier && changedAt && (
                <>
                  {TIER_LABELS[previousTier]} trước <LocalTime value={changedAt} format={{ dateStyle: "short" }} />.
                </>
              )}
            </>
          )
        }
        action={<TierEmblem tier={score?.tier ?? tier} size={28} label={TIER_LABELS[score?.tier ?? tier]} />}
        about={score ? undefined : "Giải được chấm điểm khi đã bắt đầu, có đội tham dự và đã xuất bản."}
      >
        {score ? (
          <Points score={score} />
        ) : (
          <label className="grid gap-2 px-5 pt-1 pb-5">
            <span className="type-label">Hạng dự kiến</span>
            <NativeSelect
              className="w-full"
              disabled={disabled || !!pinned}
              value={expected}
              onChange={(event) => setExpected(event.target.value as typeof expected)}
            >
              {Object.entries(TOURNAMENT_TIERS).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </NativeSelect>
          </label>
        )}
      </SheetSection>
      {gaps.length > 0 && (
        <SheetSection title="Số liệu còn thiếu">
          <ul className="grid gap-3 px-5 pt-1 pb-5">
            {gaps.map(({ kind, text, reach }) => (
              <li key={kind} className="flex items-center justify-between gap-3">
                <span className="type-body min-w-0">
                  {text}
                  {reach && <span className="type-meta block">{reach}</span>}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void leave(() => ws.go(FILL[kind].step, FILL[kind].focus))}
                >
                  {FILL[kind].label}
                </Button>
              </li>
            ))}
          </ul>
        </SheetSection>
      )}
      <SheetSection
        title="Trường hợp đặc biệt"
        about="Ghim hạng khi điểm chưa nói hết về giải. Người đọc thấy lý do sau khi giải được xuất bản lại."
      >
        <div className="grid gap-4 px-5 pt-1 pb-5">
          <label className="grid gap-2">
            <span className="type-label">Cách xếp hạng</span>
            <NativeSelect
              className="w-full"
              disabled={disabled}
              value={pinned}
              onChange={(event) => setPinned(event.target.value as typeof pinned)}
            >
              <option value="">Tự tính theo điểm</option>
              {PINNABLE.map((value) => (
                <option key={value} value={value}>
                  Ghim hạng {value}
                </option>
              ))}
            </NativeSelect>
          </label>
          {pinned && (
            <label className="grid gap-2">
              <span className="type-label">Lý do</span>
              <Input
                value={reason}
                required
                disabled={disabled}
                maxLength={MAX_REASON}
                placeholder="Ví dụ: giải quốc tế đầu tiên của Liên Quân"
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
          )}
          {save.error && (
            <p role="alert" className="type-body text-destructive">
              {tournamentError(save.error)}
            </p>
          )}
        </div>
      </SheetSection>
    </SideSheet>
  )
}
