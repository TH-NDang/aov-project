import { Fragment, type ReactNode } from "react"
import type { Catalog, GameContent, Participant, Reference, Selection, Side } from "@aov/community-contracts"
import { EyeOff, Users } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { cn } from "@aov/ui/lib/utils"
import { MAX_HELD, buildOf, fates, type ItemIndex } from "../../model/build"
import type { GameSeat, GameView } from "../../model/game-view"
import { MAIN_EMBLEM_TIER, type LoadoutPart } from "../../model/loadout"
import { participantAt } from "../../model/seat-changes"
import { partCount, partState, seatState } from "../../model/seat-progress"
import type { SeatKey } from "../../model/timeline"
import { HeroIcon } from "../primitives"
import { ItemIcon } from "./build-item"
import { ReferenceIcon } from "./loadout-fields"
import { ArcanaPageRing } from "./loadout-summary"
import type { DropZone } from "./picture-drop"
import "./seat-head.css"

const SIDES: readonly Side[] = ["BLUE", "RED"]

const findReference = (references: Reference[] | undefined, selection: Selection | null | undefined) =>
  references?.find((entry) => (selection?.id ? entry.id === selection.id : entry.name === selection?.name))

/** What a player has of one part, in the room under a face: its picture, how many, or a hole while there is nothing. */
function SeatPart({
  participant,
  part,
  duration,
  index,
  catalog,
}: {
  participant: Participant
  part: LoadoutPart
  duration?: number | null
  index: ItemIndex
  catalog?: Catalog | null
}) {
  const state = partState(participant, part, duration, index)
  const picture = (references: Reference[] | undefined, selection: Selection | null | undefined, round?: boolean) => {
    const reference = findReference(references, selection)
    const name = selection?.name || reference?.name
    return name ? <ReferenceIcon reference={reference} name={name} size={20} round={round} /> : null
  }
  const face = () => {
    if (state === "hidden") return <EyeOff size={14} />
    if (state === "todo") return <Empty round={part !== "spell" && part !== "equipment"} size={20} />
    if (part === "spell") return picture(catalog?.spells, participant.spell)
    if (part === "arcana") return <PageRing participant={participant} catalog={catalog} size={20} />
    if (part === "equipment") return <span className="esp-num">{partCount(participant, part, duration, index)}</span>
    const { entries } = participant.enchantments
    const main = entries.filter((entry) => entry.primary).at(-1) ?? entries[0]
    return picture(catalog?.enchantments, main?.selection, true)
  }
  return (
    <span className="esp-ten-part" data-state={state} aria-hidden="true">
      {face()}
    </span>
  )
}

/**
 * The ten players of the game, blue then red, with what each has of the part being recorded; the way back to both teams
 * comes first.
 */
export function SeatStrip({
  game,
  content,
  index,
  catalog,
  part,
  chosen,
  onChoose,
  onBack,
  drop,
}: {
  game: GameView
  content: GameContent
  index: ItemIndex
  /** Where the pictures of spells and emblems come from, once loaded. */
  catalog?: Catalog | null
  /** The part being recorded: what each player has of it stands under their face. */
  part: LoadoutPart
  chosen: SeatKey
  onChoose: (seat: SeatKey) => void
  onBack: () => void
  /** How a player takes what is carried from a picture. */
  drop?: (seat: SeatKey) => DropZone
}) {
  const face = (seat: GameSeat) => {
    const participant = participantAt(content, seat.key)
    const name = `${seat.playerName}, ${seat.hero?.name ?? "chưa có tướng"}`
    return (
      <button
        key={seat.key}
        type="button"
        className="esp-ten-seat"
        data-ten-seat={seat.key}
        aria-pressed={seat.key === chosen}
        aria-label={participant ? `${name}: ${seatState(participant, content.durationSeconds, index)}` : name}
        title={name}
        onClick={() => onChoose(seat.key)}
        {...drop?.(seat.key)}
      >
        <HeroIcon hero={seat.hero} size={34} title="" className="aspect-square h-auto! w-full! rounded-md" />
        {participant && (
          <SeatPart
            participant={participant}
            part={part}
            duration={content.durationSeconds}
            index={index}
            catalog={catalog}
          />
        )}
      </button>
    )
  }
  return (
    <div className="esp-ten" role="group" aria-label="Tuyển thủ của ván">
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Cả hai đội" title="Cả hai đội" onClick={onBack}>
        <Users aria-hidden />
      </Button>
      {SIDES.map((side) => (
        <span key={side} className="esp-ten-side" data-side={side}>
          {game.sides[side].seats.map(face)}
        </span>
      ))}
    </div>
  )
}

const PART_NAMES: Record<LoadoutPart, string> = {
  spell: "Phụ trợ",
  enchantments: "Phù hiệu",
  arcana: "Ngọc",
  equipment: "Trang bị",
}

const PART_WORDS: Record<LoadoutPart, string> = {
  spell: "phụ trợ",
  enchantments: "ô phù hiệu",
  arcana: "viên ngọc",
  equipment: "món",
}

/** The level ring of the page a player records, each stone at the tier the catalogue gives it. */
const PageRing = ({
  participant,
  catalog,
  size,
}: {
  participant: Participant
  catalog?: Catalog | null
  size: number
}) => (
  <ArcanaPageRing
    stones={participant.arcana.entries.map((stone) => ({ id: stone.selection.id, count: stone.count }))}
    tierOf={(id) => catalog?.arcana.find((stone) => stone.id === id)?.tier}
    size={size}
  />
)

/** A place nothing is recorded in yet. */
const Empty = ({ round, size }: { round?: boolean; size: number }) => (
  <span
    className={cn("esp-board-empty", round ? "rounded-full" : "rounded-md")}
    style={{ width: size, height: size }}
    aria-hidden="true"
  />
)

/**
 * The whole build of a player on one board, each part in the place the game shows it: the spell, the five emblem slots
 * around the main one, the arcana ring and the items built, in buying order. A place opens its part under the board; the one
 * open is framed. The places say what is recorded at a glance, so the board needs no words of its own.
 */
export function BuildBoard({
  participant,
  duration,
  index,
  catalog,
  open,
  onOpen,
  drop,
}: {
  participant: Participant
  /** How long the game lasted, when known. */
  duration?: number | null
  index: ItemIndex
  /** Where the pictures of spells and emblems come from, once loaded. */
  catalog?: Catalog | null
  open: LoadoutPart
  onOpen: (part: LoadoutPart) => void
  /** How a part takes what is carried from a picture. */
  drop?: (part: LoadoutPart) => DropZone
}) {
  const icon = (
    references: Reference[] | undefined,
    selection: Selection | null | undefined,
    size: number,
    round?: boolean,
  ) => {
    const reference = findReference(references, selection)
    const name = selection?.name || reference?.name
    return name ? (
      <ReferenceIcon reference={reference} name={name} size={size} round={round} />
    ) : (
      <Empty round={round} size={size} />
    )
  }

  const place = (part: LoadoutPart, face: ReactNode) => {
    const state = partState(participant, part, duration, index)
    const count = partCount(participant, part, duration, index)
    return (
      <button
        key={part}
        type="button"
        className="esp-board-place"
        data-place={part}
        data-state={state}
        aria-pressed={part === open}
        aria-label={`${PART_NAMES[part]}: ${state === "hidden" ? "không hiển thị" : count ? `${count} ${PART_WORDS[part]}` : state === "done" ? "đã ghi" : "chưa ghi"}`}
        onClick={() => onOpen(part)}
        {...drop?.(part)}
      >
        {PART_NAMES[part]}
        {count && <span className="esp-board-count esp-num">{count}</span>}
        <span className="esp-board-face">
          {state === "hidden" ? <EyeOff size={16} className="text-muted-foreground" aria-hidden /> : face}
        </span>
      </button>
    )
  }

  const { enchantments } = participant
  const primary = enchantments.entries.filter((entry) => entry.primary)
  const secondary = enchantments.entries.filter((entry) => !entry.primary)
  const main = primary.find((entry) => entry.tier === MAIN_EMBLEM_TIER) ?? primary.at(-1)
  const small = [
    primary.find((entry) => entry.tier === 2),
    primary.find((entry) => entry.tier === 1),
    secondary[0],
    secondary[1],
  ]
  // An item that went into a later one is part of it; what was sold was still built.
  const { steps } = buildOf(participant, duration, index)
  const fate = fates(steps, index)
  const built = steps.flatMap((step, at) => (fate[at] === "UPGRADED" ? [] : [{ step, sold: fate[at] === "SOLD" }]))
  const shown = built.length > MAX_HELD ? built.slice(0, MAX_HELD - 1) : built

  return (
    <nav className="esp-board" aria-label="Phần của tuyển thủ">
      {place("spell", icon(catalog?.spells, participant.spell, 36))}
      {place(
        "enchantments",
        <span className="esp-board-emblems">
          {icon(catalog?.enchantments, main?.selection, 36, true)}
          <span className="esp-board-minis">
            {small.map((entry, at) => (
              <Fragment key={at}>{icon(catalog?.enchantments, entry?.selection, 16, true)}</Fragment>
            ))}
          </span>
        </span>,
      )}
      {place("arcana", <PageRing participant={participant} catalog={catalog} size={36} />)}
      {place(
        "equipment",
        <span className="esp-board-items">
          {shown.map(({ step, sold }, at) => (
            <ItemIcon key={at} item={step.item} index={index} size={36} className={cn(sold && "opacity-60")} />
          ))}
          {built.length > shown.length ? (
            <span className="esp-board-more esp-num">+{built.length - shown.length}</span>
          ) : (
            Array.from({ length: MAX_HELD - shown.length }, (_, at) => <Empty key={`free-${at}`} size={36} />)
          )}
        </span>,
      )}
    </nav>
  )
}
