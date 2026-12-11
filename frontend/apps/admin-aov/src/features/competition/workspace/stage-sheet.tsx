import { useState, type ReactNode } from "react"
import type { CompetitionStage } from "@aov/community-contracts"
import { ArrowDown, ArrowUp, CopyPlus, Pencil, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { confirmAction } from "@/components/confirm-dialog"
import { TeamLogo } from "@/features/esports/components/primitives"
import { stageDays } from "../model/schedule-model"
import { duplicatedStage, movedStage } from "../model/stage-templates"
import { FORMAT_NAMES, hostOf, isLeagueStage } from "./model"
import { Chip, type Workspace } from "./parts"
import { StageFields, TIE_BREAK_PRESETS } from "./plan-fields"
import { DraftFooter, SideSheet } from "./side-sheet"
import { StageRulesView } from "./stage-rules-view"
import { StageTeams } from "./stage-teams"

/** What a stage is in a few words: its format, legs, best-of and how many teams go on. */
export const stageSummary = (stage: CompetitionStage) =>
  [
    FORMAT_NAMES[stage.format] ?? stage.format,
    isLeagueStage(stage) && `${stage.legs} lượt`,
    `BO${stage.bestOf}`,
    !!stage.teamIds?.length && `${stage.teamIds.length} đội`,
    isLeagueStage(stage) && stage.advance > 0 && `${stage.advance} đội đi tiếp`,
  ]
    .filter(Boolean)
    .join(", ")

/** One stage: its rules to read, or its fields once the editor asks for them. */
export function StageSheet({
  ws,
  stage,
  initialEditing,
  onOpen,
  onClose,
}: {
  ws: Workspace
  stage: CompetitionStage
  initialEditing: boolean
  /** Shows another stage, such as a copy made here. */
  onOpen: (code: string, edit: boolean) => void
  onClose: () => void
}) {
  const { plan } = ws
  const [editing, setEditing] = useState(initialEditing && ws.canEdit)
  const region = (ws.entry.content.tournament.region || "VN").toUpperCase()
  const index = plan.stages.findIndex((row) => row.code === stage.code)
  const played = plan.matches.some((match) => match.stageCode === stage.code)
  const setStages = (stages: CompetitionStage[]) => ws.change("stages", stages)
  const update = (value: CompetitionStage) =>
    setStages(plan.stages.map((row) => (row.code === stage.code ? value : row)))
  const move = (offset: -1 | 1) => setStages(movedStage(plan.stages, stage.code, offset))
  const duplicate = () => {
    const copy = duplicatedStage(plan, stage)
    setStages([...plan.stages.slice(0, index + 1), copy, ...plan.stages.slice(index + 1)])
    onOpen(copy.code, true)
  }
  const remove = async () => {
    // Prize money by the score of its matches goes with the stage.
    const prizes = plan.prizes ?? []
    const paid = prizes.some((line) => line.stageCode === stage.code)
    const confirmed = await confirmAction({
      title: `Bỏ giai đoạn ${stage.name}?`,
      description: paid
        ? "Giai đoạn chưa có trận nên chỉ thể thức và tiền thưởng theo kết quả trận của nó bị gỡ khi bạn lưu bản nháp."
        : "Giai đoạn chưa có trận nên chỉ thể thức của nó bị gỡ khi bạn lưu bản nháp.",
      confirmLabel: "Bỏ giai đoạn",
    })
    if (!confirmed) return
    ws.changeAll({
      stages: plan.stages.filter((row) => row.code !== stage.code),
      venues: plan.venues.map((venue) => (venue.stageCode === stage.code ? { ...venue, stageCode: "" } : venue)),
      ...(paid && { prizes: prizes.filter((line) => line.stageCode !== stage.code) }),
    })
    onClose()
  }

  return (
    <SideSheet
      title={stage.name}
      about="Thể thức, luật và phiên bản của giai đoạn"
      width="wide"
      meta={stageSummary(stage)}
      onClose={onClose}
      footer={
        editing ? (
          <DraftFooter ws={ws} onClose={onClose}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Đưa giai đoạn lên trước"
              title="Đưa lên trước"
              disabled={index <= 0}
              onClick={() => move(-1)}
            >
              <ArrowUp aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Đưa giai đoạn ra sau"
              title="Đưa ra sau"
              disabled={index === plan.stages.length - 1}
              onClick={() => move(1)}
            >
              <ArrowDown aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Nhân đôi giai đoạn"
              title="Nhân đôi"
              onClick={duplicate}
            >
              <CopyPlus aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-destructive"
              aria-label="Bỏ giai đoạn"
              title={played ? "Giai đoạn đã có trận nên chưa bỏ được" : "Bỏ giai đoạn"}
              disabled={played}
              onClick={() => void remove()}
            >
              <Trash2 aria-hidden />
            </Button>
          </DraftFooter>
        ) : (
          ws.canEdit && (
            <div className="flex justify-end">
              <Button type="button" onClick={() => setEditing(true)}>
                <Pencil aria-hidden /> Sửa giai đoạn
              </Button>
            </div>
          )
        )
      }
    >
      {editing ? (
        <div className="space-y-5 p-5">
          <StageFields
            stage={stage}
            region={region}
            days={stageDays(plan, stage.code)}
            others={plan.stages.filter((row) => row.code !== stage.code)}
            disabled={!ws.canEdit}
            onChange={update}
          />
          <StageTeams ws={ws} stage={stage} onChange={(teamIds) => update({ ...stage, teamIds })} />
        </div>
      ) : (
        <>
          <dl className="grid gap-x-6 gap-y-3 px-5 py-4 sm:grid-cols-2">
            {isLeagueStage(stage) && (
              <>
                <Fact label="Điểm">
                  Thắng {stage.winPoints}, thua {stage.lossPoints}
                </Fact>
                <Fact label="Khi bằng điểm">
                  {TIE_BREAK_PRESETS[stage.tieBreakers.join(",")] ?? stage.tieBreakers.join(" → ")}
                </Fact>
              </>
            )}
            <Fact label="Nguồn điều lệ">
              {stage.sourceUrl ? (
                <a className="underline" href={stage.sourceUrl} target="_blank" rel="noreferrer">
                  {hostOf(stage.sourceUrl)}
                </a>
              ) : (
                "Chưa có"
              )}
            </Fact>
            {!!stage.teamIds?.length && (
              <div className="sm:col-span-2">
                <Fact label={`Đội của giai đoạn (${stage.teamIds.length})`}>
                  <span className="flex flex-wrap gap-2">
                    {stage.teamIds.map((id) => (
                      <Chip key={id} className="h-8 gap-2">
                        <TeamLogo team={ws.team(id)} size={20} /> {ws.team(id).name}
                      </Chip>
                    ))}
                  </span>
                </Fact>
              </div>
            )}
          </dl>
          <StageRulesView stage={stage} region={region} />
        </>
      )}
    </SideSheet>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="type-label text-muted-foreground">{label}</dt>
      <dd className="type-body mt-1">{children}</dd>
    </div>
  )
}
