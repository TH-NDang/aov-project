import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { Participant, Selection, Side } from "@aov/community-contracts"
import { confirmAction } from "@/components/confirm-dialog"
import { LANE_LABELS } from "@/lib/lanes"
import { CarryOverBar } from "../../components/game/carry-over-bar"
import { LineupBoard, type TeamAction } from "../../components/game/lineup-board"
import { usePictureDrop } from "../../components/game/picture-drop"
import { usePlayheadValue } from "../../components/game/use-playhead"
import { carryChange, lineupPlan, loadoutPlan, type CarryChange } from "../../model/carry-over"
import type { ToolTarget } from "../../model/desk"
import { assignHero, readDraft, restoreDraft, teamPicks } from "../../model/draft"
import { referenceIndex } from "../../model/game-view"
import type { LoadoutPart } from "../../model/loadout"
import { MARK_LABELS } from "../../model/observation-marks"
import { placeAt } from "../../model/playback-place"
import { seatsChange, seenAt, seenWords, teamSeats, withSeen } from "../../model/seat-changes"
import { partState } from "../../model/seat-progress"
import { seatKey, seatSide, type SeatKey } from "../../model/timeline"
import { readTimeline } from "../../model/timeline-io"
import { LoadError } from "../esports-shell"
import type { KeptChanges } from "../desk-changes"
import type { GameDesk } from "../game-desk"
import { DraftTool, type DraftParts } from "./draft-tool"
import { dropOnSeat } from "./picture-seat"
import { CATALOG_WAIT, SeatEditor } from "./seat-editor"
import { placeOf, seatOf, setPlayer } from "./seat-player"

/** The player and the part on screen, in the place of the board or beside it. */
type Editing = { seat: SeatKey; part: LoadoutPart }

/** The room both teams and the editor of one player need side by side. */
const BESIDE = 740

/** How wide an element is; 0 until it is measured. */
function useWidth() {
  const [box, setBox] = useState<HTMLElement | null>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (!box) return
    setWidth(box.clientWidth)
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => setWidth(box.clientWidth))
    observer.observe(box)
    return () => observer.disconnect()
  }, [box])
  return [width, setBox] as const
}

/**
 * Both line-ups under the bans and picks of the game. The editor of one player stands beside them where the dock has
 * the room and takes their place where it does not. While turns are left the picker of the draft stands beside the
 * players, or between the draft and them where there is no room beside.
 * `kept` holds the turns typed for a game recorded without them.
 */
export function LineupTool({ desk, target, kept }: { desk: GameDesk; target: ToolTarget | null; kept?: KeptChanges }) {
  const [editing, setEditing] = useState<Editing | null>(() => asked(desk, target))
  // Asking for a part again, also for the same one, opens it again; asking for none brings the board back.
  const answered = useRef(target)
  const answer = useEffectEvent((value: ToolTarget | null) => setEditing(asked(desk, value)))
  useEffect(() => {
    if (answered.current === target) return
    answered.current = target
    answer(target)
  }, [target])

  const [width, measure] = useWidth()
  const beside = !desk.compact && width >= BESIDE

  const open = desk.editable ? editing : null
  const editor = open && (
    <SeatEditor
      desk={desk}
      seat={open.seat}
      part={open.part}
      beside={beside}
      onOpen={setEditing}
      onBack={() => setEditing(null)}
    />
  )
  if (editor && !beside) return <div ref={measure}>{editor}</div>
  return (
    <div ref={measure} className={editor ? "esp-beside" : undefined}>
      <div>
        <DraftTool desk={desk} kept={kept} askTurns={!!target?.turns}>
          {(draft) => (
            <Board
              desk={desk}
              // One thing is worked on beside the players at a time.
              draft={editor ? { ...draft, picker: null } : draft}
              chosen={open?.seat}
              onOpen={setEditing}
            />
          )}
        </DraftTool>
      </div>
      {editor && <div>{editor}</div>}
    </div>
  )
}

/** The player and part a target means: the player it names, or the first that lacks the part it names. */
function asked(desk: GameDesk, target: ToolTarget | null): Editing | null {
  const part = target?.part
  if (target?.seat) return { seat: target.seat, part: part ?? "spell" }
  if (!part) return null
  const { sides, durationSeconds } = desk.entry.content
  const seats = sides.flatMap(({ side, participants }) =>
    participants.map((participant) => ({ seat: seatKey(side, participant.lane), participant })),
  )
  const first = seats.find(({ participant }) => partState(participant, part, durationSeconds) === "todo") ?? seats[0]
  return first ? { seat: first.seat, part } : null
}

function Board({
  desk,
  draft,
  chosen,
  onOpen,
}: {
  desk: GameDesk
  draft: DraftParts
  /** The seat on screen in the editor beside the board. */
  chosen?: SeatKey
  onOpen: (editing: Editing) => void
}) {
  const { entry, view, chapter, editable, record } = desk
  const { content } = entry
  const events = useMemo(() => readTimeline(content), [content])
  const icon = useMemo(() => referenceIndex(desk.heroes), [desk.heroes])
  const zone = usePictureDrop()
  const at = usePlayheadValue(desk.playhead, (second) => {
    const place = placeAt([chapter], second)
    return place.kind === "play" || place.kind === "pause" ? Math.floor(place.clock) : null
  })

  const picks = (side: Side) => {
    const drafted = teamPicks(readDraft(content), side)
    // Without turns the heroes of the lanes are all the team is known to have picked.
    const heroes = drafted.length
      ? drafted
      : (content.sides.find((value) => value.side === side)?.participants ?? []).map(({ hero }) => hero)
    return heroes.flatMap((hero) => icon(hero) ?? [])
  }
  const swap = (key: SeatKey, hero: Selection) => {
    const side = seatSide(key)
    const seat = seatOf(desk, key)
    const lane = (content.sides.find((value) => value.side === side)?.participants ?? []).findIndex(
      (value) => value.lane === seat.lane,
    )
    void record({
      text: `Đã đổi tướng ${placeOf(desk, seat)}: ${seat.hero?.name ?? "chưa có"} → ${hero.name}`,
      apply: (current) => assignHero(current, side, lane, hero),
      revert: restoreDraft(content),
    })
  }

  return (
    <LineupBoard
      game={view}
      events={events}
      at={at}
      lookups={desk.lookups}
      locks={desk.locks}
      roster={desk.roster}
      picks={picks}
      wait={desk.catalog || desk.catalogError ? undefined : CATALOG_WAIT}
      draft={draft.board}
      aside={draft.picker}
      chosen={chosen}
      fill={
        <>
          {!desk.catalog && !!desk.catalogError && <LoadError error={desk.catalogError} onRetry={desk.reloadCatalog} />}
          {editable && (
            <CarryOverBar
              content={content}
              previous={desk.previous}
              roster={desk.roster}
              onRecord={(change) => void record(change)}
            />
          )}
        </>
      }
      onSwap={editable ? swap : undefined}
      onPlayer={editable ? (key, playerId) => void setPlayer(desk, key, playerId) : undefined}
      onPart={editable ? (seat, part) => onOpen({ seat, part }) : undefined}
      teamActions={editable ? (side) => teamActions(desk, side) : undefined}
      drop={
        editable
          ? (key) =>
              zone(
                // A player goes only to a seat of their own team; a team goes to the side it plays.
                (thing) =>
                  thing.kind === "PLAYER" ? thing.teamId === view.sides[seatSide(key)].team.id : thing.kind !== "TEAM",
                (thing) => dropOnSeat(desk, key, thing),
              )
          : undefined
      }
    />
  )
}

/** What the source showed, or never showed, of a whole team at once, and what can be taken over from the game before. */
function teamActions(desk: GameDesk, side: Side): TeamAction[] {
  const { view, previous, videoId, chapter } = desk
  const { content } = desk.entry
  const { team } = view.sides[side]
  const write = (change: (participant: Participant) => Participant, text: string) => {
    const done = seatsChange(content, teamSeats(content, side), change, text)
    if (done) void desk.record(done)
    else desk.say(`Không còn tuyển thủ nào của ${team.shortName} để ghi.`)
  }
  const mark = (part: "enchantments" | "arcana"): TeamAction => ({
    label: `Mốc ${MARK_LABELS[part]} cả đội`,
    title: `Video hiện ${MARK_LABELS[part]} của cả đội ở giây này`,
    group: "mark",
    onSelect: () => {
      const seen = seenAt(chapter, desk.markNow() ?? desk.playhead.get())
      if (seen.refusal !== null) return desk.say(seen.refusal)
      const { second } = seen
      write((value) => withSeen(value, part, second), seenWords(MARK_LABELS[part], `cả đội ${team.shortName}`, second))
    },
  })
  const hide = (part: "enchantments" | "arcana"): TeamAction => ({
    label: `${part === "arcana" ? "Bảng ngọc" : "Phù hiệu"} không hiển thị`,
    title: `Đánh dấu cho tuyển thủ chưa ghi ${MARK_LABELS[part]}`,
    group: "hidden",
    onSelect: () =>
      write(
        (value) =>
          value[part].status === "UNKNOWN"
            ? { ...value, [part]: { ...value[part], status: "NOT_SHOWN", entries: [] } }
            : value,
        `${part === "arcana" ? "Bảng ngọc" : "Phù hiệu"} chưa ghi của ${team.shortName}: video không hiển thị`,
      ),
  })
  const own = (changes: CarryChange[]) => changes.filter((change) => change.teamId === team.id)
  const replace = (what: string, changes: CarryChange[]): TeamAction[] =>
    changes.length
      ? [
          {
            label: `Thay ${what} bằng ván ${previous!.number}…`,
            group: "previous",
            onSelect: () => void replaceFromPrevious(desk, what, changes),
          },
        ]
      : []
  return [
    // A spell is seen all game long, so it takes no second of the video.
    ...(videoId === null ? [] : (["enchantments", "arcana"] as const).map(mark)),
    hide("enchantments"),
    hide("arcana"),
    ...(previous
      ? [
          ...replace("tuyển thủ", own(lineupPlan(content, previous).conflicts)),
          ...replace("phụ trợ, phù hiệu, ngọc", own(loadoutPlan(content, previous).conflicts)),
        ]
      : []),
  ]
}

const PART_LABELS: Record<CarryChange["part"], string> = {
  playerId: "Tuyển thủ",
  spell: "Phụ trợ",
  enchantments: "Phù hiệu",
  arcana: "Bảng ngọc",
}

/** Replaces what is recorded of a team by what it had in the game before, once the old and new values were read. */
async function replaceFromPrevious(desk: GameDesk, what: string, changes: CarryChange[]) {
  const number = desk.previous!.number
  const { seats, team } = desk.view.sides[changes[0]!.side]
  const name = (id: unknown) =>
    desk.roster(team.id).find((member) => member.id === id)?.name ??
    seats.find((value) => value.playerId === id)?.playerName ??
    "Tuyển thủ ngoài đội hình"
  const accepted = await confirmAction({
    title: `Thay ${what} của ${team.shortName} bằng ván ${number}?`,
    description: `${changes.length} chỗ đã ghi sẽ được thay.`,
    details: (
      <ul className="max-h-60 space-y-1.5 overflow-y-auto">
        {changes.map((change) => (
          <li key={`${change.lane}-${change.part}`}>
            <span className="text-muted-foreground">
              {LANE_LABELS[change.lane].name}, {PART_LABELS[change.part].toLocaleLowerCase("vi")}:
            </span>{" "}
            {change.part === "playerId"
              ? `${name(change.before)} → ${name(change.after)}`
              : `bản đã ghi → bản của ván ${number}`}
          </li>
        ))}
      </ul>
    ),
    confirmLabel: "Thay bằng ván trước",
  })
  if (accepted) void desk.record(carryChange(changes, `Đã thay ${what} của ${team.shortName} bằng ván ${number}`))
}
