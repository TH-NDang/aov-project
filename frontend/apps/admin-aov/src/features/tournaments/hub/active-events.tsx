import { Link } from "react-router"
import { ArrowRight, CalendarClock, ChevronRight, TriangleAlert } from "lucide-react"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { STATUS_LABELS, dateRange } from "@/features/esports/model/labels"
import { tournamentPath } from "@/features/esports/pages/esports-shell"
import { activeTournaments, contradictedTournaments } from "../model/active-tournaments"
import { tournamentTiming } from "../model/record-reason"
import { statusConflict } from "../model/tournament-status"
import { useNextGame } from "./use-next-game"
import type { HubEvent } from "./use-tournament-hub"
import "./active-events.css"

type Entry = DocumentView<TournamentContent>

/** Tournaments whose dates contradict their status named one by one; the others wait in the list. */
const STRIPS = 3

/**
 * What the editors work on now, before every season of the past: what is on with the game to record next, what starts
 * soon, and the tournaments whose status their own dates contradict, each set right by one press.
 */
export function ActiveEvents({
  entries,
  about,
  actorKey,
  onStatus,
  onEveryConflict,
}: {
  entries: readonly Entry[]
  about: (entry: Entry) => HubEvent
  actorKey: string
  /** Gives a tournament the status its dates say; left out for a reader. */
  onStatus?: (entry: Entry) => void
  onEveryConflict: () => void
}) {
  const active = activeTournaments(entries)
  const running = active.filter((entry) => entry.content.status === "ONGOING")
  const coming = active.filter((entry) => entry.content.status !== "ONGOING")
  const contradicted = contradictedTournaments(entries)
  const more = contradicted.length - STRIPS
  return (
    <>
      {running.map((entry) => (
        <RunningEvent key={entry.id} event={about(entry)} actorKey={actorKey} canWrite={!!onStatus} />
      ))}
      {contradicted.slice(0, STRIPS).map((entry) => (
        <Contradiction key={entry.id} entry={entry} onStatus={onStatus && (() => onStatus(entry))} />
      ))}
      {more > 0 && (
        <button type="button" className="tac-strip tac-more" onClick={onEveryConflict}>
          <TriangleAlert aria-hidden="true" />
          <span className="type-body">{more} giải khác có trạng thái sai lịch</span>
          <ChevronRight aria-hidden="true" />
        </button>
      )}
      {coming.map((entry) => (
        <Link key={entry.id} to={tournamentPath(entry.id)} className="tac-strip tac-coming">
          <CalendarClock aria-hidden="true" />
          <span className="type-body tac-words">
            <strong>{entry.content.name}</strong>
            <span>{tournamentTiming(entry.content) || STATUS_LABELS[entry.content.status ?? "UNKNOWN"]}</span>
          </span>
          <ChevronRight aria-hidden="true" />
        </Link>
      ))}
    </>
  )
}

function RunningEvent({ event, actorKey, canWrite }: { event: HubEvent; actorKey: string; canWrite: boolean }) {
  const { entry, played, matches } = event
  const { name, startsOn, endsOn } = entry.content
  const next = useNextGame(actorKey, entry)
  const timing = tournamentTiming(entry.content)
  return (
    <section className="tac-now" aria-label={name}>
      <div className="tac-event">
        <p className="type-label tac-live">
          Đang diễn ra{timing && `, ${timing.charAt(0).toLocaleLowerCase("vi")}${timing.slice(1)}`}
        </p>
        <h2 className="type-section-title">
          <Link to={tournamentPath(entry.id)}>{name}</Link>
        </h2>
        {matches > 0 ? (
          <>
            <span className="tac-bar" aria-hidden="true">
              <span style={{ width: `${Math.min(100, (played / matches) * 100)}%` }} />
            </span>
            <p className="type-meta">
              {played} / {matches} trận có kết quả
            </p>
          </>
        ) : (
          <p className="type-meta">{dateRange(startsOn, endsOn)}</p>
        )}
      </div>
      <div className="tac-do">
        {canWrite && next && (
          <Button asChild className="tac-next">
            <Link to={next.to}>
              <span>
                <span>Ghi ván tiếp theo</span>
                <span className="type-meta">{next.name}</span>
              </span>
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link to={`${tournamentPath(entry.id)}?step=schedule`}>Lịch</Link>
        </Button>
      </div>
    </section>
  )
}

function Contradiction({ entry, onStatus }: { entry: Entry; onStatus?: () => void }) {
  const conflict = statusConflict(entry.content)
  if (!conflict) return null
  return (
    <div className="tac-strip">
      <TriangleAlert aria-hidden="true" />
      <span className="type-body tac-words">
        <strong>
          <Link to={tournamentPath(entry.id)}>{entry.content.name}</Link>
        </strong>
        <span>{conflict.reason}</span>
      </span>
      {onStatus && (
        <Button type="button" variant="outline" size="sm" onClick={onStatus}>
          Đổi thành {STATUS_LABELS[conflict.status].toLocaleLowerCase("vi")}
        </Button>
      )}
    </div>
  )
}
