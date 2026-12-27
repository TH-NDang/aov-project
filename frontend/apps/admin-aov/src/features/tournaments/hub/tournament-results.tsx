import { Link } from "react-router"
import { Layers, Trophy } from "lucide-react"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { TierBadge } from "@/features/esports/components/primitives"
import { STATUS_LABELS, dateRange } from "@/features/esports/model/labels"
import { tournamentPath } from "@/features/esports/pages/esports-shell"
import { PartPhaseDot } from "../components/part-phase-dot"
import { RegistryLogo } from "../components/registry-logo"
import { TeamRegionBadge } from "../components/team-region"
import { TournamentRowMenu, type TournamentRowActions } from "../components/tournament-row-menu"
import type { RowSelectionState } from "../components/use-row-selection"
import { tournamentTiming } from "../model/record-reason"
import { partLabel, partsOnLine } from "../model/tournament-parts"
import { championName, statusConflict } from "../model/tournament-status"
import type { HubEvent } from "./use-tournament-hub"
import "./tournament-results.css"

type Entry = DocumentView<TournamentContent>
type Selection = Pick<RowSelectionState, "ids" | "toggle" | "toggleAll">

/**
 * The tournaments a search or a kind of work leaves, one under another with what each still wants. The boxes choose
 * several for one change; Shift extends the choice.
 */
export function TournamentResults({
  entries,
  about,
  actions,
  onStatus,
  selection,
  search,
  scope,
}: {
  entries: readonly Entry[]
  about: (entry: Entry) => HubEvent
  actions?: TournamentRowActions
  /** Gives a tournament the status its dates say; left out for a reader. */
  onStatus?: (entry: Entry) => void
  selection?: Selection
  /** What was searched for: a part it names leads its line. */
  search: string
  /** Changes with the search, so the rows start over. */
  scope: string
}) {
  const { rows, loader } = useRevealedRows(entries, scope, 40)
  const ticked = selection?.ids.size ?? 0
  return (
    <div className="tre">
      <div className="tre-head">
        {selection && (
          <Checkbox
            aria-label="Chọn mọi giải tìm thấy"
            checked={ticked === entries.length ? true : ticked ? "indeterminate" : false}
            onCheckedChange={selection.toggleAll}
          />
        )}
        <span className="type-meta" role="status">
          {entries.length} giải
        </span>
        <span className="type-meta tre-share">Đã ghi</span>
      </div>
      <ul>
        {rows.map((entry) => (
          <Result
            key={entry.id}
            event={about(entry)}
            actions={actions}
            onStatus={onStatus && (() => onStatus(entry))}
            search={search}
            selected={selection?.ids.has(entry.id)}
            onToggle={selection && ((range) => selection.toggle(entry.id, range))}
          />
        ))}
      </ul>
      <InfiniteScroll query={loader} label="Đang hiện thêm giải" />
    </div>
  )
}

function Result({
  event,
  actions,
  onStatus,
  search,
  selected,
  onToggle,
}: {
  event: HubEvent
  actions?: TournamentRowActions
  onStatus?: () => void
  search: string
  selected?: boolean
  onToggle?: (range: boolean) => void
}) {
  const { entry, coverage, published, mark } = event
  const { content } = entry
  const path = tournamentPath(entry.id)
  const finished = content.status === "FINISHED"
  const champion = finished ? championName(content) : null
  return (
    <li className="tre-row" data-selected={selected || undefined}>
      {onToggle && (
        <Checkbox
          aria-label={`Chọn ${content.name}`}
          checked={selected}
          // Shift held down extends the choice; the browser would mark the text in between instead.
          onMouseDown={(pressed) => pressed.shiftKey && pressed.preventDefault()}
          onClick={(pressed) => onToggle(pressed.shiftKey)}
        />
      )}
      <RegistryLogo url={content.logoUrl} darkUrl={content.logoDarkUrl} name={content.name} mark={mark} />
      <div className="tre-main">
        <span className="tre-name">
          {/* Reaches over the whole row, under its buttons. */}
          <Link to={path} className="type-body">
            {content.name}
          </Link>
          <TierBadge tier={content.tier} compact />
        </span>
        <MetaFacts
          className="type-meta"
          facts={[
            { value: <TeamRegionBadge code={content.region} /> },
            !finished && { value: STATUS_LABELS[content.status ?? "UNKNOWN"] },
            { value: dateRange(content.startsOn, content.endsOn) },
            !finished && { value: tournamentTiming(content) },
            champion && { label: "Nhà vô địch", value: champion, icon: <Trophy /> },
            !!coverage?.missing && { value: `Thiếu ${coverage.missing} ván`, tone: "warn" },
            published === false && { value: "Chưa công khai", tone: "warn" },
          ]}
        />
        <Parts event={event} search={search} />
      </div>
      <Wants event={event} onStatus={onStatus} />
      <span className="type-body tre-share">{coverage && (coverage.whole === null ? "–" : `${coverage.whole}%`)}</span>
      {actions && <TournamentRowMenu entry={entry} actions={actions} />}
    </li>
  )
}

/** What an editor settles from here: games to publish again, or a status its dates contradict. */
function Wants({ event, onStatus }: { event: HubEvent; onStatus?: () => void }) {
  const { entry, coverage } = event
  const conflict = statusConflict(entry.content)
  if (!coverage?.changed && !conflict) return null
  return (
    <span className="tre-wants">
      {!!coverage?.changed && (
        <Button asChild variant="outline" size="sm">
          <Link to={`${tournamentPath(entry.id)}?step=record&show=CHANGED`}>
            {coverage.changed} ván chờ xuất bản lại
          </Link>
        </Button>
      )}
      {conflict &&
        (onStatus ? (
          <Button type="button" variant="outline" size="sm" title={conflict.reason} onClick={onStatus}>
            Đổi thành {STATUS_LABELS[conflict.status].toLocaleLowerCase("vi")}
          </Button>
        ) : (
          <span className="type-meta">{conflict.reason}</span>
        ))}
    </span>
  )
}

/** The parts of a main event the row has room for, each a link with its own share; the rest wait inside the event. */
function Parts({ event: { entry, parts }, search }: { event: HubEvent; search: string }) {
  if (!parts.length) return null
  const { shown, hidden } = partsOnLine(
    parts.map((part) => ({ ...part.entry.content, id: part.entry.id, share: part.coverage?.whole })),
    search,
  )
  return (
    <span className="tre-parts type-meta">
      <Layers aria-label="Các phần" role="img" />
      {shown.map(({ part, phase }) => (
        <Link key={part.id} to={tournamentPath(part.id)} title={part.name}>
          <PartPhaseDot phase={phase} />
          {partLabel(part.name, entry.content.name)}
          {part.share != null && <span className="tre-part-share">{part.share}%</span>}
        </Link>
      ))}
      {hidden > 0 && <Link to={tournamentPath(entry.id)}>và {hidden} phần khác</Link>}
    </span>
  )
}
