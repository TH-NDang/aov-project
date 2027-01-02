import { useMemo, useState, type ReactNode } from "react"
import type { GameContent, Reference, Side } from "@aov/community-contracts"
import { X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { BAN_FACE, BanSign } from "@aov/ui/components/draft-marks"
import { confirmAction } from "@/components/confirm-dialog"
import { DraftBoard, UsedHeroes, turnWords, type BoardSlot } from "../../components/game/draft-board"
import { usePictureDrop } from "../../components/game/picture-drop"
import { HeroIcon } from "../../components/primitives"
import { DRAFT_ORDER, draftSlots, lacksTurns, turnUnavailable, type DraftedHero } from "../../model/draft"
import { referenceIndex } from "../../model/game-view"
import { PICK_MODE_WORDS, pickModeOf } from "../../model/pick-mode"
import { heroKeys, unavailableReason } from "../../model/series-rules"
import type { KeptChanges } from "../desk-changes"
import { LoadError } from "../esports-shell"
import type { GameDesk } from "../game-desk"
import { addTurn, changeTurn, useDraftRecorder, type DraftRecorder } from "./draft-recorder"
import { TurnPicker } from "./turn-picker"

/** The draft as the line-ups hold it: its board under the names of the teams, and the picker while turns are typed. */
export type DraftParts = { board: ReactNode; picker: ReactNode | null }

const together = ({ board, picker }: DraftParts) => (
  <>
    {board}
    {picker}
  </>
)

/**
 * The board of bans and picks with, while turns are left or one is being changed, the turn to type and the heroes it
 * may take; `children` places the two. A game whose heroes were recorded without turns shows them as they are until the
 * editor asks to type its turns, or `askTurns` does. `kept` is how the foot tells, and Ctrl Z takes back, the turns of
 * such a game that are kept in this browser until they are saved.
 */
export function DraftTool({
  desk,
  kept,
  askTurns = false,
  children = together,
}: {
  desk: GameDesk
  kept?: KeptChanges
  askTurns?: boolean
  children?: (parts: DraftParts) => ReactNode
}) {
  const recorder = useDraftRecorder(desk, kept)
  const { content, draft, collecting } = recorder
  const { editable, view, locks } = desk
  const icon = useMemo(() => referenceIndex(desk.heroes), [desk.heroes])
  const [selected, setSelected] = useState<number | null>(null)
  const [asked, setAsked] = useState(false)
  const zone = usePictureDrop()
  const next = draft.turns.length
  const undrafted = !!content.pickMode
  const typing = collecting && !undrafted && (asked || askTurns || next > 0)
  // Line-ups without an order have no turns to draw; once their turns are typed, the board shows what is typed.
  const ordered = typing || !lacksTurns(content)
  const slots = ordered && !undrafted ? turnSlots(draft, icon) : recordedSlots(content, icon)
  const chosen = selected !== null && selected < next ? selected : null
  const open = chosen !== null || next < slots.length
  const picking = editable && !undrafted && (collecting ? typing : open)

  const board = (
    <>
      <DraftBoard
        game={view}
        slots={slots}
        next={editable && ordered && chosen === null ? next : null}
        selected={chosen}
        locks={locks}
        onSelect={
          editable
            ? ordered
              ? (index) => setSelected(index === chosen || index >= next ? null : index)
              : undrafted
                ? undefined
                : () => setAsked(true)
            : undefined
        }
        onSwapSides={editable ? () => void recorder.swap() : undefined}
        drop={
          editable && ordered
            ? (slot) =>
                zone(
                  (thing) => thing.kind === "HERO",
                  (thing) => dropOnTurn(desk, recorder, slot.index, thing.reference),
                )
            : undefined
        }
        dropSide={
          editable
            ? (side) =>
                zone(
                  (thing) => thing.kind === "TEAM",
                  (thing) => teamOnSide(desk, side, thing.teamId, recorder.swap),
                )
            : undefined
        }
      />
      {undrafted && (
        <p className="esp-draft-line-note">
          {PICK_MODE_WORDS[pickModeOf(content)]}: không có lượt cấm, hai đội được trùng tướng.
        </p>
      )}
      {collecting && !typing && !undrafted && (
        <p className="esp-draft-line-note">
          Ván này chưa có thứ tự cấm chọn.{" "}
          <button type="button" className="esp-draft-drop" onClick={() => setAsked(true)}>
            Ghi {DRAFT_ORDER.length} lượt
          </button>
        </p>
      )}
      {picking && <UsedHeroes game={view} locks={locks} icon={icon} />}
    </>
  )
  const picker = !picking ? null : (
    <>
      {collecting && (
        <Collecting
          desk={desk}
          recorder={recorder}
          icon={icon}
          onStop={next === 0 && !askTurns ? () => setAsked(false) : undefined}
        />
      )}
      {!open ? null : desk.catalogError ? (
        <div className="p-3">
          <LoadError error={desk.catalogError} onRetry={desk.reloadCatalog} />
        </div>
      ) : !desk.catalog ? (
        <p className="esp-draft-line-note" role="status">
          Đang tải danh mục của ván…
        </p>
      ) : (
        <TurnPicker
          desk={desk}
          recorder={recorder}
          index={chosen ?? next}
          recorded={chosen !== null}
          onDone={() => setSelected(null)}
        />
      )}
    </>
  )
  return children({ board, picker })
}

/**
 * Records a hero carried from a picture in a turn: the next one is taken, a recorded one is changed after asking, a
 * later one waits for the turns before it. Answers whether it was recorded.
 */
/**
 * Puts a team carried from a picture on the side it was dropped on: the sides change over when it plays the other one.
 * Answers whether that was recorded.
 */
async function teamOnSide(
  desk: GameDesk,
  side: Side,
  teamId: string | null,
  swap: () => Promise<boolean>,
): Promise<boolean> {
  const { sides } = desk.view
  const words = side === "BLUE" ? "bên xanh" : "bên đỏ"
  if (sides[side].team.id === teamId) {
    desk.say(`${sides[side].team.shortName} đã ở ${words}.`)
    return false
  }
  if (sides[side === "BLUE" ? "RED" : "BLUE"].team.id !== teamId) {
    desk.say("Đội này không chơi ván này.")
    return false
  }
  return swap()
}

async function dropOnTurn(desk: GameDesk, recorder: DraftRecorder, index: number, reference: Reference) {
  const { draft, write } = recorder
  const hero = { id: reference.id, name: reference.name }
  const next = draft.turns.length
  if (index > next) {
    desk.say(`Ghi lượt ${next + 1} trước.`)
    return false
  }
  const stored = index < next ? draft.turns[index] : undefined
  const turn = stored ?? draftSlots(draft)[index]
  if (!turn) return false
  const { team } = desk.view.sides[turn.side]
  const teamName = (id: string) =>
    Object.values(desk.view.sides).find((side) => side.team.id === id)?.team.shortName ?? "Đội"
  const blocked = turnUnavailable(draft, index, turn, team.id, desk.locks, teamName, desk.heroes)
  const reason = unavailableReason(blocked, hero)
  if (reason) {
    desk.say(`Không ghi được ${hero.name} ở lượt ${index + 1}: ${reason.toLocaleLowerCase("vi")}.`)
    return false
  }
  if (!stored) {
    write(
      addTurn(
        { order: index + 1, kind: turn.kind, side: turn.side, hero },
        `Đã ghi lượt ${index + 1}, ${team.shortName} ${turnWords(turn.kind)} ${hero.name}`,
      ),
    )
    return true
  }
  if (heroKeys(stored.hero).some((key) => heroKeys(hero).includes(key))) {
    desk.say(`Lượt ${index + 1} đã là ${hero.name}.`)
    return false
  }
  const was = stored.hero?.name ?? "không cấm"
  const accepted = await confirmAction({
    title: `Đổi lượt ${index + 1}?`,
    description: `${team.shortName} ${turnWords(turn.kind)}: ${was} → ${hero.name}.`,
    confirmLabel: "Đổi lượt",
  })
  if (!accepted) return false
  write(changeTurn(index, { hero }, `Đã đổi lượt ${index + 1}: ${was} → ${hero.name}`))
  return true
}

/** Turns typed so far followed by those the usual order still has. */
const turnSlots = (draft: DraftRecorder["draft"], icon: ReturnType<typeof referenceIndex>): BoardSlot[] =>
  draftSlots(draft).map((slot, index) => ({
    index,
    order: index + 1,
    kind: slot.kind,
    side: slot.side,
    hero: icon(slot.hero),
    recorded: slot.recorded,
  }))

const recordedSlots = (content: GameContent, icon: ReturnType<typeof referenceIndex>): BoardSlot[] =>
  content.sides
    .flatMap(({ side, bans, participants }) => [
      ...bans.map((hero) => ({ side, kind: "BAN" as const, hero: icon(hero) })),
      ...participants.map(({ hero }) => ({ side, kind: "PICK" as const, hero: icon(hero) })),
    ])
    .map((slot, index) => ({ ...slot, index, order: null, recorded: !!slot.hero }))

const SIDES: readonly Side[] = ["BLUE", "RED"]

const heroWords = (entry: DraftedHero, desk: GameDesk) =>
  `${desk.view.sides[entry.side].team.shortName} ${turnWords(entry.kind)} ${entry.hero.name}`

/**
 * What is collected for a game without turns: the bans and heroes it holds that no typed turn names yet, by team, and
 * the ways out once 18 turns are typed.
 */
function Collecting({
  desk,
  recorder,
  icon,
  onStop,
}: {
  desk: GameDesk
  recorder: DraftRecorder
  icon: ReturnType<typeof referenceIndex>
  /** Folds the picker away again while nothing is typed. */
  onStop?: () => void
}) {
  const { draft, missing } = recorder
  const typed = draft.turns.length
  const full = typed >= DRAFT_ORDER.length
  const save = async () => {
    // Every recorded hero has its turn after a turn taken back, so the turns are saved as they stand.
    if (!missing.length) return recorder.saveCollected(draft.turns)
    const accepted = await confirmAction({
      title: `Lưu theo ${typed} lượt?`,
      description: `Không lượt nào nhắc tới ${missing.map((entry) => heroWords(entry, desk)).join(", ")}. Lưu thì ván bỏ các tướng này.`,
      confirmLabel: `Lưu theo ${typed} lượt`,
    })
    if (accepted) await recorder.saveCollected(draft.turns)
  }
  const dropAll = async () => {
    const accepted = await confirmAction({
      title: `Bỏ ${typed} lượt vừa nhập?`,
      description: "Các lượt này mới chỉ ở trên trình duyệt. Tướng đã ghi của ván không đổi.",
      confirmLabel: `Bỏ ${typed} lượt`,
    })
    if (accepted) recorder.drop()
  }
  return (
    <div className="esp-draft-line-note space-y-2" data-collecting>
      <p className="flex items-start gap-2">
        <span className="min-w-0 flex-1">
          Ván này chưa có thứ tự cấm chọn. Ghi đủ 18 lượt thì lưu một lần; tướng đã ghi được giữ.{" "}
          {typed > 0 && (
            <button type="button" className="esp-draft-drop" onClick={() => void dropAll()}>
              Bỏ {typed} lượt vừa nhập
            </button>
          )}
        </span>
        {onStop && (
          <Button type="button" size="icon-xs" variant="ghost" aria-label="Thôi ghi lượt" onClick={onStop}>
            <X aria-hidden />
          </Button>
        )}
      </p>
      {missing.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-label="Tướng đã ghi chưa có lượt">
          <span>Chưa có lượt:</span>
          {SIDES.map((side) => {
            const own = missing.filter((entry) => entry.side === side)
            if (!own.length) return null
            const face = (entry: (typeof own)[number]) => (
              <span
                key={`${entry.kind}-${heroKeys(entry.hero)[0]}`}
                className={entry.kind === "BAN" ? `inline-flex rounded-md ${BAN_FACE}` : "inline-flex rounded-md"}
              >
                <HeroIcon hero={icon(entry.hero)} size={22} title={heroWords(entry, desk)} className="rounded-md" />
              </span>
            )
            const bans = own.filter((entry) => entry.kind === "BAN")
            return (
              <span key={side} className="inline-flex flex-wrap items-center gap-1">
                <b className="font-semibold text-foreground">{desk.view.sides[side].team.shortName}</b>
                {own.filter((entry) => entry.kind !== "BAN").map(face)}
                {bans.length > 0 && <BanSign className="ml-1" />}
                {bans.map(face)}
              </span>
            )
          })}
        </p>
      )}
      {full && (
        <Button type="button" size="sm" variant="outline" onClick={() => void save()}>
          {missing.length ? `Lưu theo ${typed} lượt` : `Lưu ${typed} lượt`}
        </Button>
      )}
    </div>
  )
}
