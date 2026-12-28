import type { ComponentType, ReactNode } from "react"
import type { CompetitionStage, DocumentView, TournamentContent } from "@aov/community-contracts"
import { hasTier } from "@aov/community-contracts/tier-points"
import {
  Building2,
  CalendarDays,
  ChevronRight,
  Coins,
  CopyPlus,
  GitBranch,
  Layers,
  ListOrdered,
  MapPin,
  Medal,
  Mic,
  Plus,
  RadioTower,
  Shuffle,
  Ticket,
  Trophy,
} from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { LocalPrizeText } from "@aov/ui/components/local-money"
import { regionName } from "@/features/esports/model/labels"
import { DIVISION_WORDS, OTHER_GAMES, tournamentDates } from "@/features/tournaments/components/tournament-metadata"
import { partLabel, type EventFamily } from "@/features/tournaments/model/tournament-parts"
import { CompetitionDrawsFields } from "../competition-draws-fields"
import { CompetitionGeneralFields } from "../competition-general-fields"
import { CompetitionPrizesFields } from "../competition-prizes-fields"
import { CompetitionVenuesFields } from "../competition-venues-fields"
import { FormatTemplateBar } from "../formats/format-template-bar"
import { followState } from "../model/broadcast-follow"
import { stagesByDate } from "../model/schedule-model"
import { freeStageCode, templateStages } from "../model/stage-templates"
import { BerthsPanel, OnwardPanel } from "./berths-panel"
import { BroadcastCrewSheet } from "./broadcast-crew"
import { BroadcastFollowSheet, useBroadcastFollow } from "./broadcast-follow-panel"
import { CheckMark } from "./content-check"
import { EventPartsSheet } from "./event-parts"
import { hostOf, isLeagueStage, stageProgress } from "./model"
import { Chip, Panel, type Workspace } from "./parts"
import { DraftFooter, SideSheet } from "./side-sheet"
import { StageSheet, stageSummary } from "./stage-sheet"
import { TierSheet, tierSummary } from "./tier-sheet"

/** The first two of a list, and how many more there are. */
const some = (names: readonly string[]) =>
  names.length > 2 ? `${names.slice(0, 2).join(", ")} và ${names.length - 2} mục khác` : names.join(", ")

/**
 * Everything set up once and rarely changed, one line to each: what it is now, and the sheet that edits it. The open
 * sheet stands in the address (`open`, with `stage` for a stage), so a link or a reload opens the same one.
 */
export function SetupStep({
  ws,
  record,
  family,
  onEditTournament,
  onAddPart,
}: {
  ws: Workspace
  /** The tournament record, which holds the broadcast crew; absent while it loads. */
  record?: DocumentView<TournamentContent>
  family: EventFamily
  onEditTournament: () => void
  onAddPart: () => void
}) {
  const { plan, entry, focus } = ws
  const { tournament } = entry.content
  const follow = useBroadcastFollow(ws)
  const open = (sheet?: string) => ws.keep({ open: sheet, stage: undefined })
  const openStage = (code: string, edit = false) => ws.keep({ open: edit ? "stage" : undefined, stage: code })
  const close = () => open(undefined)
  const stage = focus.stage ? plan.stages.find((row) => row.code === focus.stage) : undefined
  const setStages = (stages: CompetitionStage[]) => ws.change("stages", stages)
  const addStage = () => {
    const code = freeStageCode(plan)
    setStages([...plan.stages, { ...templateStages("KNOCKOUT", plan.sourceUrl)[0]!, code, name: "Giai đoạn mới" }])
    openStage(code, true)
  }
  const dated = stagesByDate(plan)
  const outOfOrder = dated.some((row, index) => row.code !== plan.stages[index]?.code)
  const crew = record?.content.broadcast?.length ?? 0
  const tiered = record && hasTier(record.content.competitionType) ? record : undefined
  const berths = plan.berths?.length ?? 0
  const draws = plan.draws?.length ?? 0
  const prizes = plan.prizes?.length ?? 0
  const onward = entry.qualification?.onward.length ?? 0

  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Panel title="Thông tin giải" label="Thông tin giải" action={<CheckMark ws={ws} part="INFO" compact />}>
        <ul>
          <SetupRow
            icon={Trophy}
            title="Tên và thời gian"
            onOpen={ws.canEdit ? onEditTournament : undefined}
            summary={[
              tournamentDates(tournament) || "Chưa có thời gian thi đấu",
              tournament.region && regionName(tournament.region),
              tournament.division && `Giải ${DIVISION_WORDS[tournament.division]}`,
              tournament.game && `Giải của ${OTHER_GAMES[tournament.game]}`,
            ]
              .filter(Boolean)
              .join(", ")}
          />
          <SetupRow
            icon={Medal}
            title="Hạng giải"
            onOpen={tiered && (() => open("tier"))}
            summary={tierSummary(record?.content ?? tournament, entry.tierAssessment)}
          />
          <SetupRow
            icon={Building2}
            title="Kênh phát sóng, hệ thống và nguồn"
            onOpen={() => open("general")}
            summary={[plan.organizer, plan.circuit, plan.sourceUrl && hostOf(plan.sourceUrl)]
              .filter(Boolean)
              .join(", ")}
            missing={
              !plan.sourceUrl
                ? "Chưa có nguồn kiểm chứng"
                : !plan.organizerPageId
                  ? "Chưa chọn kênh phát sóng"
                  : undefined
            }
          />
          <SetupRow
            icon={Coins}
            title="Tiền thưởng"
            onOpen={() => open("prizes")}
            summary={
              (plan.prizePool || prizes > 0) && (
                <>
                  {plan.prizePool && (
                    <LocalPrizeText
                      text={plan.prizePool}
                      currency={plan.currency}
                      on={tournament.endsOn ?? tournament.startsOn}
                    />
                  )}
                  {plan.prizePool && prizes > 0 && ", "}
                  {prizes > 0 && `${prizes} dòng`}
                </>
              )
            }
          />
          <SetupRow
            icon={MapPin}
            title="Địa điểm"
            onOpen={() => open("venues")}
            summary={some(plan.venues.map((venue) => venue.name || venue.city || "Chưa đặt tên"))}
          />
          <SetupRow
            icon={Mic}
            title="Ê-kíp phát sóng"
            onOpen={record ? () => open("crew") : undefined}
            summary={crew > 0 && `${crew} người`}
          />
          {!family.isPart && (
            <SetupRow
              icon={Layers}
              title="Các phần của giải"
              onOpen={() => open("parts")}
              summary={some(family.parts.map((part) => partLabel(part.name, family.mainName)))}
            />
          )}
          <SetupRow
            icon={RadioTower}
            title="Tự cập nhật từ YouTube"
            onOpen={() => open("youtube")}
            summary={follow.data ? followState(follow.data).text : follow.isError ? "Không đọc được" : "…"}
          />
        </ul>
      </Panel>

      <Panel
        title="Thể thức"
        label="Thể thức"
        action={
          <span className="flex flex-wrap items-center gap-2">
            <CheckMark ws={ws} part="FORMAT" compact />
            {ws.canEdit && outOfOrder && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                title={dated.map((row) => row.name).join(" → ")}
                onClick={() => setStages(dated)}
              >
                <CalendarDays aria-hidden /> Xếp theo ngày đấu
              </Button>
            )}
            {ws.canEdit && !plan.matches.length && (
              <Button type="button" variant="outline" size="sm" onClick={() => ws.openCopy(["stages"])}>
                <CopyPlus aria-hidden /> Chép từ giải khác
              </Button>
            )}
            {ws.canEdit && (
              <Button type="button" variant="outline" size="sm" onClick={addStage}>
                <Plus aria-hidden /> Thêm giai đoạn
              </Button>
            )}
          </span>
        }
      >
        <ul>
          {plan.stages.map((row, index) => {
            const progress = stageProgress(row.code, plan, ws.resolved)
            return (
              <SetupRow
                key={row.code}
                icon={isLeagueStage(row) ? ListOrdered : GitBranch}
                title={`Giai đoạn ${index + 1}: ${row.name}`}
                summary={stageSummary(row)}
                onOpen={() => openStage(row.code)}
                mark={
                  <Chip tone={progress.total && progress.scored === progress.total ? "ok" : "neutral"}>
                    {progress.total ? `${progress.scored}/${progress.total} trận` : "Chưa có lịch"}
                  </Chip>
                }
              />
            )
          })}
          <SetupRow
            icon={Ticket}
            title="Suất tham dự và đi tiếp"
            onOpen={() => open("berths")}
            summary={[berths > 0 && `Nhận đội từ ${berths} suất`, onward > 0 && `đưa đội tới ${onward} giải`]
              .filter(Boolean)
              .join(", ")}
          />
          <SetupRow
            icon={Shuffle}
            title="Bốc thăm"
            onOpen={() => open("draws")}
            summary={draws > 0 && `${draws} lễ bốc thăm`}
          />
        </ul>
        <FormatTemplateBar ws={ws} />
      </Panel>

      {stage && (
        <StageSheet
          key={stage.code}
          ws={ws}
          stage={stage}
          initialEditing={focus.open === "stage"}
          onOpen={openStage}
          onClose={close}
        />
      )}
      {focus.open === "general" && (
        <SideSheet
          title="Kênh phát sóng, hệ thống và nguồn"
          about="Kênh phát sóng, hệ thống giải, nguồn kiểm chứng, quỹ thưởng và múi giờ"
          onClose={close}
          footer={<DraftFooter ws={ws} onClose={close} />}
        >
          <div className="p-5">
            <CompetitionGeneralFields
              plan={plan}
              sourceUrl={tournament.sourceUrl}
              disabled={!ws.canEdit}
              actorKey={ws.access.actorKey}
              onChange={ws.change}
            />
          </div>
        </SideSheet>
      )}
      {focus.open === "prizes" && (
        <SideSheet
          title="Tiền thưởng"
          about="Tiền thưởng theo hạng, theo kết quả trận và giải cá nhân"
          width="wide"
          meta={plan.currency && `Tính bằng ${plan.currency}`}
          onClose={close}
          footer={<DraftFooter ws={ws} onClose={close} />}
        >
          <div className="p-5">
            <CompetitionPrizesFields
              plan={plan}
              disabled={!ws.canEdit}
              onChange={(value) => ws.change("prizes", value)}
            />
          </div>
        </SideSheet>
      )}
      {focus.open === "venues" && (
        <SideSheet
          title="Địa điểm"
          about="Nơi thi đấu của từng giai đoạn"
          onClose={close}
          footer={<DraftFooter ws={ws} onClose={close} />}
        >
          <div className="p-5">
            <CompetitionVenuesFields
              plan={plan}
              savedPlan={ws.baseline}
              disabled={!ws.canEdit}
              onChange={(venues) => ws.change("venues", venues)}
            />
          </div>
        </SideSheet>
      )}
      {focus.open === "draws" && (
        <SideSheet
          title="Bốc thăm"
          about="Video hoặc trang của lễ bốc thăm"
          onClose={close}
          footer={<DraftFooter ws={ws} onClose={close} />}
        >
          <div className="p-5">
            <CompetitionDrawsFields
              plan={plan}
              disabled={!ws.canEdit}
              onChange={(value) => ws.change("draws", value)}
            />
          </div>
        </SideSheet>
      )}
      {focus.open === "berths" && (
        <SideSheet
          title="Suất tham dự và đi tiếp"
          about="Giải khác đưa đội vào giải này, và giải này đưa đội đi đâu"
          width="wide"
          onClose={close}
          footer={<DraftFooter ws={ws} onClose={close} />}
        >
          <BerthsPanel ws={ws} />
          <OnwardPanel ws={ws} />
        </SideSheet>
      )}
      {focus.open === "tier" && tiered && <TierSheet ws={ws} tournament={tiered} onClose={close} />}
      {focus.open === "crew" && record && <BroadcastCrewSheet ws={ws} tournament={record} onClose={close} />}
      {focus.open === "parts" && !family.isPart && (
        <EventPartsSheet family={family} canEdit={ws.canEdit} onAdd={onAddPart} onClose={close} />
      )}
      {focus.open === "youtube" && <BroadcastFollowSheet ws={ws} onClose={close} />}
    </div>
  )
}

/** One thing that is set up: what it is, how it stands now, and the way to its sheet. */
function SetupRow({
  icon: Icon,
  title,
  summary,
  missing,
  mark,
  onOpen,
}: {
  icon: ComponentType<{ className?: string }>
  title: string
  /** How it stands now; nothing reads as "not recorded". */
  summary?: ReactNode
  /** What publishing the tournament still waits for here. */
  missing?: string
  mark?: ReactNode
  /** Absent where the reader may not open it. */
  onOpen?: () => void
}) {
  return (
    <li className="border-b last:border-b-0">
      <button
        type="button"
        aria-haspopup="dialog"
        disabled={!onOpen}
        onClick={onOpen}
        className="group flex w-full min-w-0 items-center gap-3 px-4 py-3 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:hover:bg-transparent"
      >
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="text-sm font-semibold block">{title}</span>
          <span className="type-meta block truncate">{summary || "Chưa có"}</span>
        </span>
        {missing && <Chip tone="warn">{missing}</Chip>}
        {mark}
        {onOpen && (
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        )}
      </button>
    </li>
  )
}
