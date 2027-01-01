import { useQuery } from "@tanstack/react-query"
import { Check, CopyPlus } from "lucide-react"
import type { TournamentContent } from "@aov/community-contracts"
import { eventSpan, monthsText } from "@aov/community-contracts/event-dates"
import { Button } from "@aov/ui/components/button"
import { tournamentDates } from "@/features/tournaments/components/tournament-metadata"
import { seasonLabel } from "@/features/tournaments/model/season-name"
import { isAhead } from "@/features/tournaments/model/tournament-status"
import { competitionApi, competitionKeys } from "../competition-api"
import type { Workspace } from "./parts"
import "./prepare-strip.css"

/**
 * What a tournament still ahead is made ready with, in the order it becomes known: its days, teams, format and matches.
 * None of it is late, so nothing here warns. Each opens where it is entered, and the season before, whose setup the next
 * one mostly repeats, is one press away. The line goes once all four are known.
 */
export function PrepareStrip({ ws, onDates }: { ws: Workspace; onDates: () => void }) {
  const { plan } = ws
  const { tournament } = ws.entry.content
  const before = useSeasonBefore(ws)
  const counted = (count: number, unit: string) => (count ? `${count} ${unit}` : "Chưa có")
  const steps = [
    {
      name: "Ngày thi đấu",
      known: !!tournament.startsOn,
      now: monthsText(tournament) ?? (tournamentDates(tournament) || "Chưa có"),
      open: onDates,
    },
    {
      name: "Đội",
      known: plan.entrants.length > 1,
      now: counted(plan.entrants.length, "đội"),
      open: () => ws.go("teams"),
    },
    {
      name: "Thể thức",
      known: plan.stages.length > 0,
      now: counted(plan.stages.length, "giai đoạn"),
      open: () => ws.go("format"),
    },
    {
      name: "Lịch đấu",
      known: plan.matches.length > 0,
      now: counted(plan.matches.length, "trận"),
      open: () => ws.go("schedule"),
    },
  ]
  if (steps.every((step) => step.known)) return null
  return (
    <section className="prs" aria-label="Chuẩn bị giải">
      <ol>
        {steps.map(({ name, known, now, open }) => (
          <li key={name}>
            <button type="button" data-known={known || undefined} onClick={open}>
              <span className="prs-sign" aria-hidden="true">
                {known && <Check />}
              </span>
              <span className="prs-step">
                <strong className="type-body">{name}</strong>
                <span className="type-meta">{now}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      {ws.canEdit && before && !plan.entrants.length && !plan.stages.length && (
        <Button
          type="button"
          variant="outline"
          title={before.tournament.name}
          onClick={() => ws.openCopy(["entrants", "rosters", "stages"], before.id)}
        >
          <CopyPlus aria-hidden /> Chép từ {seasonName(before.tournament)}
        </Button>
      )}
    </section>
  )
}

/** The latest season of the same circuit that was played; undefined while it is read, or without one. */
function useSeasonBefore(ws: Workspace) {
  const { circuitPageId } = ws.plan
  const seasons = useQuery({
    queryKey: competitionKeys.inCircuit(ws.access.actorKey, circuitPageId ?? ""),
    queryFn: () => competitionApi.inCircuit(circuitPageId!),
    enabled: !!circuitPageId,
    staleTime: 60_000,
  })
  const start = (tournament: TournamentContent) => eventSpan(tournament)?.from ?? ""
  return seasons.data?.items
    .filter(({ tournament, entrants }) => entrants > 0 && !isAhead(tournament.status))
    .sort((a, b) => start(b.tournament).localeCompare(start(a.tournament)))[0]
}

/** A season as its circuit's editors call it: its season word with the year, or the year alone where it holds one season. */
function seasonName(tournament: TournamentContent) {
  const year = tournament.year ?? Number(eventSpan(tournament)?.from.slice(0, 4))
  const label = seasonLabel(tournament.name, year)
  if (!label) return `năm ${year}`
  return `${label.startsWith("Mùa") ? label : `mùa ${label}`} ${year}`
}
