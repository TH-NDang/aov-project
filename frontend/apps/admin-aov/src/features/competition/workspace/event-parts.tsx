import { Link } from "react-router"
import { CalendarDays, ChevronRight, Plus, Swords, Users } from "lucide-react"
import type { TournamentPart } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { useTournamentStats } from "@/features/esports/data/use-esports-data"
import { FORMAT_LABELS, dateRange } from "@/features/esports/model/labels"
import { tournamentPath } from "@/features/esports/pages/esports-shell"
import { PART_PHASE_NAMES, PartPhaseDot } from "@/features/tournaments/components/part-phase-dot"
import { partLabel, partPhase, type EventFamily } from "@/features/tournaments/model/tournament-parts"
import { Chip } from "./parts"
import { SideSheet } from "./side-sheet"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const partTitle = (part: TournamentPart) =>
  `${part.name}, ${dateRange(part.startsOn ?? undefined, part.endsOn ?? undefined)}`

/** The main event and its parts, each opening its own page; only drawn for an event that has parts. */
export function EventPartLinks({ family, currentId }: { family: EventFamily; currentId: string }) {
  if (!family.isPart && !family.parts.length) return null
  const current = (id: string) => (id === currentId ? "page" : undefined)
  return (
    <nav className="wsh-parts type-body" aria-label="Các phần của giải">
      <Link to={tournamentPath(family.mainEventId)} aria-current={current(family.mainEventId)} title={family.mainName}>
        Giải chính
      </Link>
      {family.parts.map((part) => (
        <Link key={part.id} to={tournamentPath(part.id)} aria-current={current(part.id)} title={partTitle(part)}>
          <PartPhaseDot phase={partPhase(part)} />
          {partLabel(part.name, family.mainName)}
        </Link>
      ))}
    </nav>
  )
}

/** The parts of a main event with what each one holds, and the one place a new part is added from. */
export function EventPartsSheet({
  family,
  canEdit,
  onAdd,
  onClose,
}: {
  family: EventFamily
  canEdit: boolean
  onAdd: () => void
  onClose: () => void
}) {
  const stats = useTournamentStats()
  const counts = new Map((stats.data ?? []).map((row) => [row.tournamentId, row]))
  return (
    <SideSheet
      title="Các phần của giải"
      about="Vòng loại, wildcard, chặng đấu hay showmatch của giải"
      onClose={onClose}
      footer={
        canEdit && (
          <Button type="button" variant="outline" onClick={onAdd}>
            <Plus aria-hidden /> Thêm phần
          </Button>
        )
      }
    >
      {family.parts.length ? (
        <ul>
          {family.parts.map((part) => {
            const phase = partPhase(part)
            const count = counts.get(part.id)
            return (
              <li key={part.id} className="border-b last:border-b-0">
                <Link
                  to={tournamentPath(part.id)}
                  className="group flex items-center gap-3 px-5 py-3 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <strong className="type-body">{partLabel(part.name, family.mainName)}</strong>
                      {part.competitionType && part.competitionType !== "UNKNOWN" && (
                        <Chip>{FORMAT_LABELS[part.competitionType]}</Chip>
                      )}
                      {PART_PHASE_NAMES[phase] && (
                        <Chip tone={phase === "ongoing" ? "ok" : "warn"}>{PART_PHASE_NAMES[phase]}</Chip>
                      )}
                    </span>
                    <span className="type-meta mt-1 block">
                      <MetaFacts
                        facts={[
                          {
                            key: "days",
                            icon: <CalendarDays aria-hidden />,
                            value: dateRange(part.startsOn ?? undefined, part.endsOn ?? undefined),
                          },
                          count && { key: "teams", icon: <Users aria-hidden />, value: `${count.teams} đội` },
                          count && {
                            key: "played",
                            icon: <Swords aria-hidden />,
                            value: `${count.played}/${count.matches} trận đã đấu`,
                          },
                        ]}
                      />
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="type-body px-5 py-4 text-muted-foreground">Chưa có phần nào.</p>
      )}
    </SideSheet>
  )
}
