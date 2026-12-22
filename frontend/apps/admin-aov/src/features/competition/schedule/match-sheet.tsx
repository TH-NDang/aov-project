import { Link, useNavigate } from "react-router"
import type { PlannedMatch } from "@aov/community-contracts"
import { Clock3, Swords } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { cn } from "@aov/ui/lib/utils"
import { MatchGamesList } from "@/features/esports/components/match-games-list"
import { TeamLogo } from "@/features/esports/components/primitives"
import { matchRecording } from "@/features/esports/model/match-recording"
import { recordingYear } from "@/features/esports/model/recording-eras"
import { matchPath } from "@/features/esports/pages/esports-shell"
import { MatchPanel, type MatchPanelMode } from "../workspace/match-panel"
import { matchLabel } from "../workspace/model"
import type { Workspace } from "../workspace/parts"
import { resultLogo, sideResult } from "../workspace/result-marks"
import { SideSheet } from "../workspace/side-sheet"
import { SideName } from "./match-names"

/** Router state of a link to a match's recording screen opened from the schedule: its way back is Back itself. */
const FROM_SCHEDULE = { fromSchedule: true } as const

/**
 * One match, the same from every view of the schedule: its teams and score, its games, its video, people and place in
 * the schedule, each with the pencil that edits it. Recording its games is the one thing at its foot.
 */
export function MatchSheet({
  ws,
  match,
  mode,
  onClose,
}: {
  ws: Workspace
  match: PlannedMatch
  mode?: MatchPanelMode
  onClose: () => void
}) {
  const navigate = useNavigate()
  const record = ws.series.find((row) => row.id === match.seriesId)
  const games = ws.games?.filter((entry) => entry.content.seriesId === record?.id)
  const desk = record && `${matchPath(ws.entry.id, record.id)}?edit=1`
  return (
    <SideSheet
      title={matchLabel(match)}
      about="Kết quả, ván đấu, video và người của trận"
      meta={
        <MetaFacts
          facts={[
            {
              key: "at",
              icon: <Clock3 aria-hidden />,
              value: (
                <LocalTime
                  value={match.scheduledAt}
                  sourceTimeZone={ws.plan.timezone}
                  format={{ day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }}
                  fallback={match.day ? `Ngày ${match.day.split("-").reverse().join("/")}, chưa có giờ` : "Chưa có giờ"}
                />
              ),
            },
            { key: "bo", value: `BO${match.bestOf}` },
          ]}
        />
      }
      onClose={onClose}
      footer={
        desk && (
          <Button asChild size="lg" className="w-full">
            <Link to={desk} state={FROM_SCHEDULE}>
              <Swords aria-hidden /> Ghi ván đấu
            </Link>
          </Button>
        )
      }
    >
      <MatchTeams ws={ws} match={match} />
      <MatchPanel
        key={mode}
        ws={ws}
        match={match}
        initialMode={mode}
        games={
          desk &&
          games && (
            <MatchGamesList
              recording={matchRecording(
                record.content,
                games,
                undefined,
                recordingYear(ws.entry.content.tournament, record.content),
                !!ws.entry.content.tournament.videosLost,
              )}
              onOpen={(gameId) => navigate(gameId ? `${desk}&game=${gameId}` : desk, { state: FROM_SCHEDULE })}
            />
          )
        }
      />
    </SideSheet>
  )
}

function MatchTeams({ ws, match }: { ws: Workspace; match: PlannedMatch }) {
  const row = ws.resolved.get(match.key)
  return (
    <div className="space-y-2 border-b px-5 py-4">
      {(["a", "b"] as const).map((which) => {
        const id = which === "a" ? row?.teamAId : row?.teamBId
        const score = which === "a" ? row?.scoreA : row?.scoreB
        const result = sideResult(row, which)
        return (
          <div key={which} className="flex items-center gap-3">
            {id ? (
              <TeamLogo team={ws.team(id)} size={32} className={resultLogo(result)} />
            ) : (
              <span className="size-8 shrink-0 rounded-md bg-muted" />
            )}
            <span
              className={cn("type-section-title min-w-0 flex-1 truncate", result === "lost" && "text-muted-foreground")}
            >
              <SideName ws={ws} match={match} which={which} />
            </span>
            <span
              className={cn(
                "type-section-title tabular-nums",
                result === "won" ? "text-(--aov-success)" : result === "lost" && "text-muted-foreground",
              )}
            >
              {score ?? "–"}
            </span>
          </div>
        )
      })}
    </div>
  )
}
