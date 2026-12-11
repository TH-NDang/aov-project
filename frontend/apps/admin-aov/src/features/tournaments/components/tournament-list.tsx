import { Fragment } from "react"
import { Link, useNavigate } from "react-router"
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPen,
  Layers,
  Shapes,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from "lucide-react"
import type {
  ContentVerificationSummary,
  DocumentView,
  TournamentContent,
  TournamentPart,
  TournamentStats as ContractStats,
} from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { circuitMarkOf, type CircuitMarkId } from "@aov/ui/lib/circuit-marks"
import { cn } from "@aov/ui/lib/utils"
import { TableCell, TableRow } from "@aov/ui/components/table"
import { CircuitMarkTile } from "@/components/circuit-mark-tile"
import { TierBadge } from "@/features/esports/components/primitives"
import { dateRange } from "@/features/esports/model/labels"
import { BOARD_PART_LABELS } from "@/features/esports/model/recording-board"
import { ManagementTable } from "./management-list"
import { PartPhaseDot } from "./part-phase-dot"
import { tournamentTiming } from "../model/record-reason"
import { RegistryLogo } from "./registry-logo"
import { TeamRegionBadge } from "./team-region"
import { TournamentRowMenu, type TournamentRowActions } from "./tournament-row-menu"
import { TournamentRowStatus } from "./tournament-row-status"
import type { RowSelectionState } from "./use-row-selection"
import type { Coverage, CoveredPart } from "../model/recording-coverage"
import { championName, type FoldedGroup } from "../model/tournament-groups"
import { partLabel, partsOnLine } from "../model/tournament-parts"
import { ProgressBar } from "./tournament-progress"

type TournamentStats = Omit<ContractStats, "tournamentId">
type Entry = DocumentView<TournamentContent>

const NO_PARTS: TournamentPart[] = []
/** The parts with a column of their own where the list is wide; the result is there with every recorded game. */
const PART_COLUMNS: readonly CoveredPart[] = ["picks", "players", "spells", "enchantments", "items", "mvp"]

/** A click on a control of the row, or on a menu it opened, is that control's own. */
const onControl = (event: React.MouseEvent) =>
  !event.currentTarget.contains(event.target as Node) ||
  !!(event.target as Element).closest("button, a, [data-row-control]")

/**
 * A list of main events. Their parts (qualifiers, wildcard, weekly stops, show matches) are not rows of their own:
 * each main event names them on a line under its dates, where a part opens with one click. With `groups` the seasons
 * of a circuit stand together under its name, and `entries` are the rows on screen. A row is a link to its tournament
 * under the controls it holds, and with `coverage` it tells how much of the tournament's games is recorded, part by
 * part where there is room. Without `actions` and `selection` the list is for reading only.
 */
export function TournamentList({
  entries,
  groups,
  onToggleGroup,
  stats,
  coverage,
  parts,
  published,
  checked,
  actions,
  selection,
  search = "",
  href = (id) => `/tournaments/${id}`,
  marks,
}: {
  entries: Entry[]
  groups?: FoldedGroup[]
  onToggleGroup?: (key: string) => void
  /** Missing while the counts are on their way, so no tournament reads as empty meanwhile. */
  stats?: Map<string, TournamentStats>
  /** How much of each tournament's games is recorded, by its id; missing while that is not known. */
  coverage?: ReadonlyMap<string, Coverage>
  /** Parts by the id of their main event. */
  parts?: ReadonlyMap<string, TournamentPart[]>
  /** Ids of the tournaments readers see on Stream; missing while that is not known. */
  published?: ReadonlySet<string>
  /** How far the owner's own checks of each tournament go, by its id; Admin only. */
  checked?: ReadonlyMap<string, ContentVerificationSummary>
  actions?: TournamentRowActions
  selection?: Pick<RowSelectionState, "ids" | "toggle" | "toggleAll">
  /** What the list was searched for: a part it names moves to the front of its line. */
  search?: string
  /** Where a tournament or a part of one opens. */
  href?: (id: string) => string
  /** The marks of the seasons' circuits, by the tournament's id, which stand where their logos would. */
  marks?: ReadonlyMap<string, CircuitMarkId>
}) {
  const ticked = selection?.ids.size ?? 0
  const lead = selection ? 2 : 1
  const row = (entry: Entry, group?: FoldedGroup) => (
    <TournamentRow
      key={entry.id}
      entry={entry}
      circuit={group?.circuit?.name}
      mark={marks?.get(entry.id)}
      hideRegion={!!group?.region}
      counts={stats && (stats.get(entry.id) ?? { teams: 0, matches: 0, played: 0 })}
      coverage={coverage?.get(entry.id)}
      parts={parts?.get(entry.id) ?? NO_PARTS}
      published={published?.has(entry.id)}
      checked={checked?.get(entry.id)}
      search={search}
      href={href}
      actions={actions}
      selected={selection?.ids.has(entry.id)}
      onToggle={selection && ((range) => selection.toggle(entry.id, range))}
    />
  )
  return (
    <ManagementTable
      label="Danh sách giải đấu"
      columns={[
        ...(selection
          ? [
              {
                label: "Chọn",
                header: (
                  <Checkbox
                    aria-label="Chọn mọi giải đang hiện"
                    className="align-middle"
                    checked={ticked === entries.length ? true : ticked ? "indeterminate" : false}
                    onCheckedChange={selection.toggleAll}
                  />
                ),
                className: "w-10 pr-0",
              },
            ]
          : []),
        { label: "Giải đấu" },
        ...PART_COLUMNS.map((part) => ({
          label: BOARD_PART_LABELS[part],
          className: "hidden w-19 px-2! whitespace-nowrap @5xl:table-cell",
        })),
        { label: "Đã ghi", className: "hidden w-24 @2xl:table-cell @5xl:hidden" },
        { label: "Trạng thái", className: "hidden w-48 @2xl:table-cell" },
        {
          label: "Thao tác",
          header: <span className="sr-only">Thao tác</span>,
          className: actions ? "w-13 @2xl:w-22" : "w-13",
        },
      ]}
    >
      {groups
        ? groups.map((group) => (
            <Fragment key={group.key}>
              {(groups.length > 1 || group.circuit) && <GroupHeading group={group} lead={lead} />}
              {group.entries.map((entry) => row(entry, group))}
              {onToggleGroup && group.foldable && (
                <GroupFold group={group} lead={lead} onToggle={() => onToggleGroup(group.key)} />
              )}
            </Fragment>
          ))
        : entries.map((entry) => row(entry))}
    </ManagementTable>
  )
}

/**
 * The rest of a line that speaks for a group: one empty cell per column on screen. A single cell across every column
 * would also span the ones a narrow list hides, and squeeze the names beside them.
 */
function RestOfLine() {
  return (
    <>
      {PART_COLUMNS.map((part) => (
        <TableCell key={part} className="hidden @5xl:table-cell" />
      ))}
      <TableCell className="hidden @2xl:table-cell @5xl:hidden" />
      <TableCell className="hidden @2xl:table-cell" />
      <TableCell />
    </>
  )
}

/** The circuit the rows below belong to, with its mark, or the logo of its newest season while none is drawn for it. */
function GroupHeading({ group, lead }: { group: FoldedGroup; lead: number }) {
  const newest = group.circuit ? group.entries[0]?.content : undefined
  const mark = circuitMarkOf(group.circuit?.code)
  return (
    <TableRow className="bg-muted/50 hover:bg-muted/50">
      <TableCell colSpan={lead} className="py-2!">
        <div className="flex min-w-0 items-center gap-3">
          {mark ? (
            <CircuitMarkTile mark={mark} className="size-[42px] rounded-(--aov-radius-card) border" />
          ) : newest ? (
            <RegistryLogo url={newest.logoUrl} darkUrl={newest.logoDarkUrl} name={group.circuit!.name} />
          ) : (
            <span className="grid size-[42px] shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
              <Shapes className="size-5" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="type-section-title">{group.circuit?.name ?? "Giải khác"}</h2>
            <span className="type-meta flex flex-wrap items-center gap-x-3 gap-y-0.5">
              {group.region && <TeamRegionBadge code={group.region} />}
              <span>
                {group.total} {group.circuit ? "mùa" : "giải"}
                {group.years && ` (${group.years})`}
              </span>
            </span>
          </div>
        </div>
      </TableCell>
      <RestOfLine />
    </TableRow>
  )
}

/** Shows the older seasons of a circuit, or folds them away again. */
function GroupFold({ group, lead, onToggle }: { group: FoldedGroup; lead: number; onToggle: () => void }) {
  const noun = group.circuit ? "mùa" : "giải"
  const name = group.circuit?.name ?? "Giải khác"
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={lead} className="py-1!">
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          aria-expanded={group.hidden === 0}
          aria-label={group.hidden ? `Xem thêm ${group.hidden} ${noun} của ${name}` : `Thu gọn ${name}`}
          onClick={onToggle}
        >
          {group.hidden ? <ChevronDown aria-hidden="true" /> : <ChevronUp aria-hidden="true" />}
          {group.hidden ? `Xem thêm ${group.hidden} ${noun}` : "Thu gọn"}
        </Button>
      </TableCell>
      <RestOfLine />
    </TableRow>
  )
}

function TournamentRow({
  entry,
  circuit,
  mark,
  hideRegion,
  counts,
  coverage,
  parts,
  published,
  checked,
  search,
  href,
  actions,
  selected,
  onToggle,
}: {
  entry: Entry
  /** The circuit whose name already stands above the row; the row then names only its season. */
  circuit?: string
  /** The mark of the season's circuit, which stands where its logo would. */
  mark?: CircuitMarkId
  /** The region already stands beside the circuit's name. */
  hideRegion?: boolean
  counts?: TournamentStats
  coverage?: Coverage
  parts: TournamentPart[]
  published?: boolean
  checked?: ContentVerificationSummary
  search: string
  href: (id: string) => string
  actions?: TournamentRowActions
  selected?: boolean
  onToggle?: (range: boolean) => void
}) {
  const navigate = useNavigate()
  const content = entry.content
  // Among the seasons of a circuit the dates already say how long ago one ended.
  const timing = circuit && content.status === "FINISHED" ? "" : tournamentTiming(content)
  const champion = content.status === "FINISHED" ? championName(content) : null
  const recording = `${href(entry.id)}?step=record`
  const status = (
    <TournamentRowStatus
      content={content}
      published={published}
      changed={coverage && { games: coverage.changed, href: `${recording}&show=CHANGED` }}
      onFix={actions && ((next) => actions.changeStatus(entry, next))}
    />
  )
  return (
    <TableRow
      className="group/row relative cursor-pointer [&>td]:py-2! [&>td]:align-top"
      data-state={selected ? "selected" : undefined}
      // What stands above the link, such as a mark with a hint, opens the row as the link does.
      onClick={(event) => {
        if (!onControl(event)) void navigate(href(entry.id))
      }}
    >
      {onToggle && (
        <TableCell data-row-control className="relative z-1 cursor-default pr-0! select-none">
          <Checkbox
            className="mt-0.5"
            aria-label={`Chọn ${content.name}`}
            checked={selected}
            // Shift held down extends the selection; the browser would mark the text in between instead.
            onMouseDown={(event) => event.shiftKey && event.preventDefault()}
            onClick={(event) => onToggle(event.shiftKey)}
          />
        </TableCell>
      )}
      <TableCell className="@max-2xl:px-2!">
        {/* The link reaches over the whole row; its own words stand above it, so their hints still show. */}
        <Link
          to={href(entry.id)}
          aria-label={`Mở giải ${content.name}`}
          className="flex w-full min-w-0 items-start gap-3 outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
        >
          {circuit ? (
            // Lines the season up with its circuit's name; the logo stands once, beside that name.
            <span className="hidden w-0.5 shrink-0 @2xl:block" aria-hidden="true" />
          ) : (
            <RegistryLogo url={content.logoUrl} darkUrl={content.logoDarkUrl} name={content.name} mark={mark} />
          )}
          <span className="relative z-1 min-w-0 flex-1 space-y-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <strong className="type-body underline-offset-2 group-hover/row:underline" title={content.name}>
                {partLabel(content.name, circuit)}
              </strong>
              <TierBadge tier={content.tier} compact />
              {champion && (
                <span className="type-body inline-flex min-w-0 items-center gap-1.5 text-(--aov-game-gold)">
                  <Trophy className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="sr-only">Nhà vô địch:</span>
                  <span className="truncate text-foreground">{champion}</span>
                </span>
              )}
            </span>
            <span className="type-meta flex flex-wrap items-center gap-x-3 gap-y-0.5">
              {!hideRegion && <TeamRegionBadge code={content.region} />}
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
                {dateRange(content.startsOn, content.endsOn)}
              </span>
              {timing && <span className="whitespace-nowrap">{timing}</span>}
              {counts && counts.teams > 0 && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Users className="size-3.5 shrink-0" aria-hidden="true" />
                  {counts.teams} đội
                </span>
              )}
              {counts && counts.matches > 0 && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Swords className="size-3.5 shrink-0" aria-hidden="true" />
                  {counts.played === counts.matches
                    ? `${counts.matches} trận`
                    : `${counts.played}/${counts.matches} trận đã đấu`}
                </span>
              )}
              {!!coverage?.missing && (
                <span className="whitespace-nowrap text-(--aov-warning)">Thiếu {coverage.missing} ván</span>
              )}
              {coverage?.whole != null && (
                <span className="whitespace-nowrap @2xl:hidden">Đã ghi {coverage.whole}%</span>
              )}
              {checked && (
                <span
                  className="inline-flex items-center gap-1.5 whitespace-nowrap text-(--aov-success)"
                  title="Số phần bạn đã tự kiểm chứng; mở giải để xem phần nào đã đổi sau đó"
                >
                  <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
                  Kiểm chứng {checked.parts} phần
                </span>
              )}
            </span>
          </span>
        </Link>
        {/* Indented by what stands before the tournament's name, so it starts under it. */}
        <div className={cn("mt-2 @2xl:hidden", !circuit && "pl-[54px]")}>{status}</div>
        <PartLinks
          main={entry}
          parts={parts}
          search={search}
          href={href}
          className={circuit ? "@2xl:pl-3.5" : "pl-[54px]"}
        />
      </TableCell>
      {PART_COLUMNS.map((part) => (
        <TableCell key={part} className="hidden px-2! @5xl:table-cell">
          {coverage && <Share value={coverage.shares[part]} />}
        </TableCell>
      ))}
      <TableCell className="hidden @2xl:table-cell @5xl:hidden">
        {coverage && <Share value={coverage.whole} />}
      </TableCell>
      <TableCell className="hidden @2xl:table-cell">{status}</TableCell>
      <TableCell data-row-control className="relative z-1 px-2! text-right whitespace-nowrap!">
        <span className="inline-flex @max-2xl:flex-col">
          <Button asChild variant="ghost" size="icon" className="size-9 text-muted-foreground">
            <Link to={recording} aria-label={`Ghi ván của ${content.name}`} title="Ghi ván">
              <ClipboardPen aria-hidden="true" className="size-4" />
            </Link>
          </Button>
          {actions && <TournamentRowMenu entry={entry} actions={actions} />}
        </span>
      </TableCell>
    </TableRow>
  )
}

/** How much of one part is recorded: a check once nothing is left, a dash where there is nothing to record. */
function Share({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted-foreground">–</span>
  return (
    <span className="flex flex-col gap-1.5">
      <span className={cn("flex h-5 items-center tabular-nums", !value && "text-muted-foreground")}>
        {value === 100 ? (
          <>
            <Check aria-hidden="true" className="size-4 text-(--aov-success)" />
            <span className="sr-only">100%</span>
          </>
        ) : (
          `${value}%`
        )}
      </span>
      <ProgressBar played={value} matches={100} />
    </span>
  )
}

/** How many parts a main event has and the few its line has room for, each a link; the rest wait inside the event. */
function PartLinks({
  main,
  parts,
  search,
  href,
  className,
}: {
  main: Entry
  parts: TournamentPart[]
  search: string
  href: (id: string) => string
  className?: string
}) {
  if (!parts.length) return null
  const { shown, hidden } = partsOnLine(parts, search)
  return (
    <div className={cn("mt-1 flex flex-wrap items-center gap-1.5", className)}>
      <span className="type-meta inline-flex shrink-0 items-center gap-1">
        <Layers className="size-3.5" aria-hidden="true" />
        {parts.length} phần
      </span>
      {shown.map(({ part, phase }) => (
        <Link
          key={part.id}
          to={href(part.id)}
          title={`${part.name} · ${dateRange(part.startsOn ?? undefined, part.endsOn ?? undefined)}`}
          className="type-meta relative z-1 inline-flex h-6 max-w-56 items-center gap-1.5 rounded-md border px-2 outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PartPhaseDot phase={phase} />
          <span className="truncate">{partLabel(part.name, main.content.name)}</span>
        </Link>
      ))}
      {hidden > 0 && (
        <Link
          to={href(main.id)}
          className="type-meta relative z-1 rounded underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          +{hidden} phần khác
        </Link>
      )}
    </div>
  )
}
