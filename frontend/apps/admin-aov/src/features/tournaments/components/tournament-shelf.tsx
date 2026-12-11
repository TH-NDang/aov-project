import { Link } from "react-router"
import { AlertTriangle, CalendarCheck, CalendarDays, ClipboardPen, Swords } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import type { CircuitMarkId } from "@aov/ui/lib/circuit-marks"
import type {
  DocumentView,
  TournamentContent,
  TournamentStats as ContractStats,
  TournamentStatus,
} from "@aov/community-contracts"
import { StatusPill } from "@/features/esports/components/primitives"
import { dateRange, STATUS_LABELS } from "@/features/esports/model/labels"
import { tournamentTiming } from "../model/record-reason"
import { statusConflict } from "../model/tournament-status"
import { RegistryLogo } from "./registry-logo"

type TournamentStats = Omit<ContractStats, "tournamentId">
type Entry = DocumentView<TournamentContent>

/** Cards before the shelf gets longer than the list it leads. */
const SHELF = 6

/**
 * The tournaments an editor works on now, each one click away, as are its schedule and the recording of its games: on,
 * coming up or announced, then those whose dates say otherwise than their status, which an editor sets right here.
 */
export function TournamentShelf({
  entries,
  stats,
  href = (id) => `/tournaments/${id}`,
  marks,
  onFix,
}: {
  entries: Entry[]
  stats?: Map<string, TournamentStats>
  href?: (id: string) => string
  /** Gives a tournament the status its dates say; left out for a reader. */
  onFix?: (entry: Entry, status: TournamentStatus) => void
  /** The marks of the seasons' circuits, by the tournament's id, which stand where their logos would. */
  marks?: ReadonlyMap<string, CircuitMarkId>
}) {
  if (!entries.length) return null
  return (
    <section aria-labelledby="active-tournaments" className="@container space-y-3">
      <h2 id="active-tournaments" className="type-section-title">
        Đang và sắp diễn ra
      </h2>
      <ul className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {entries.slice(0, SHELF).map((entry) => (
          <ShelfCard
            key={entry.id}
            entry={entry}
            counts={stats?.get(entry.id)}
            href={href(entry.id)}
            mark={marks?.get(entry.id)}
            onFix={onFix && ((status) => onFix(entry, status))}
          />
        ))}
      </ul>
    </section>
  )
}

function ShelfCard({
  entry,
  counts,
  href,
  mark,
  onFix,
}: {
  entry: Entry
  counts?: TournamentStats
  href: string
  mark?: CircuitMarkId
  onFix?: (status: TournamentStatus) => void
}) {
  const { content } = entry
  const timing = tournamentTiming(content)
  const conflict = statusConflict(content)
  const live = content.status === "ONGOING" && !conflict
  return (
    <li
      data-live={live || undefined}
      className="group relative flex min-w-0 items-start gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/60 data-live:border-(--esp-live)/50"
    >
      <RegistryLogo url={content.logoUrl} darkUrl={content.logoDarkUrl} name={content.name} mark={mark} />
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="truncate text-sm font-bold" title={content.name}>
          {/* The whole card opens the tournament. */}
          <Link
            to={href}
            className="underline-offset-2 outline-none group-hover:underline after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {content.name}
          </Link>
        </h3>
        <p className="type-meta flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <StatusPill status={content.status} />
          {conflict ? (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-(--aov-warning)">
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
              {conflict.reason}
            </span>
          ) : (
            timing && <span className="whitespace-nowrap text-foreground">{timing}</span>
          )}
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
            {dateRange(content.startsOn, content.endsOn)}
          </span>
          {!!counts?.matches && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
              <Swords className="size-3.5 shrink-0" aria-hidden="true" />
              {counts.played}/{counts.matches} trận
            </span>
          )}
        </p>
        {/* Above the link of the card. */}
        <div className="relative z-1 flex w-fit max-w-full flex-wrap items-center gap-1.5 pt-1">
          <Button asChild variant="outline" size="sm" className="h-7 px-2 text-xs">
            <Link to={`${href}?step=schedule`}>
              <CalendarCheck aria-hidden="true" /> Lịch
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="h-7 px-2 text-xs">
            <Link to={`${href}?step=record`}>
              <ClipboardPen aria-hidden="true" /> Ghi ván
            </Link>
          </Button>
          {conflict && onFix && (
            <button
              type="button"
              onClick={() => onFix(conflict.status)}
              className="type-meta rounded px-1 text-(--aov-warning) underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Đổi thành {STATUS_LABELS[conflict.status]}
            </button>
          )}
        </div>
      </div>
    </li>
  )
}
