import { useEffect, useMemo, useRef, useState } from "react"
import type { Catalog, GameContent, Participant, Selection } from "@aov/community-contracts"
import { ChevronRight, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { LANE_LABELS } from "@/lib/lanes"
import { ArcanaEditor } from "../../components/game/arcana-editor"
import { EnchantmentEditor } from "../../components/game/enchantment-editor"
import { NoteField } from "../../components/game/loadout-fields"
import { usePictureDrop } from "../../components/game/picture-drop"
import { BuildBoard, SeatStrip } from "../../components/game/seat-head"
import { SpellPart } from "../../components/game/spell-picker"
import { SuggestionStrip, SuggestionTile } from "../../components/game/suggestion-strip"
import { usePlayheadValue } from "../../components/game/use-playhead"
import { LaneIcon } from "../../components/primitives"
import { useShownGame } from "../../data/pending-turns"
import { useBuildRoles, useBuildSuggestions } from "../../data/use-esports-data"
import { itemIndex } from "../../model/build"
import type { GameSeat } from "../../model/game-view"
import type { LoadoutPart } from "../../model/loadout"
import { takesKind } from "../../model/picture-drops"
import { participantAt, seatsChange, seatWords, seenAt } from "../../model/seat-changes"
import { partSettled, seatRun, type SeatRun } from "../../model/seat-run"
import { suggested, suggestionSource, takenTimes, type PartSuggestions } from "../../model/suggestions"
import { seatSide, type SeatKey } from "../../model/timeline"
import { BuildEditor } from "../build-editor"
import { LoadError } from "../esports-shell"
import type { GameDesk } from "../game-desk"
import { dropOnSeat } from "./picture-seat"
import { SeatFit } from "./seat-fit"
import { Seen, type UpdateSeat } from "./seat-seen"

export const CATALOG_WAIT = "Đang tải danh mục của ván…"

/** A player as a sentence names them: by name, or by their place in the team while nobody is named. */
export const seatName = (desk: GameDesk, seat: GameSeat) =>
  seat.playerId ? seat.playerName : `${LANE_LABELS[seat.lane].name} của ${desk.view.sides[seat.side].team.shortName}`

const AUTO_KEY = "esports:studio:next-player"

function savedAuto() {
  try {
    return localStorage.getItem(AUTO_KEY) !== "off"
  } catch {
    return true
  }
}

/**
 * One player in the place of the board or beside it: the spell, the emblems, the arcana and the items, one part at a time. Another
 * player keeps the part, so one part is recorded down a whole team. Every edit is written at once and shown before it is
 * saved; a refused one goes back to what is saved.
 */
export function SeatEditor({
  desk,
  seat: key,
  part,
  beside = false,
  onOpen,
  onBack,
}: {
  desk: GameDesk
  seat: SeatKey
  part: LoadoutPart
  /** It stands beside the board of both teams. */
  beside?: boolean
  onOpen: (shown: { seat: SeatKey; part: LoadoutPart }) => void
  onBack: () => void
}) {
  const { catalog, view, record: write } = desk
  const [content, show] = useShownGame(desk.entry.content)
  const items = useMemo(() => itemIndex(catalog?.items), [catalog?.items])
  const [choices, setChoices] = useState<Choices>({ stamp: false })
  const [auto, setAuto] = useState(savedAuto)
  const root = useRef<HTMLDivElement>(null)
  // What was pressed to open the editor is gone, so the keys of the desk and Esc go on from here.
  useEffect(() => root.current?.focus({ preventScroll: true }), [])
  const zone = usePictureDrop()

  const seat = view.sides[seatSide(key)].seats.find((value) => value.key === key)
  const participant = participantAt(content, key)
  const roles = useBuildRoles(participant?.hero?.id).data
  if (!seat || !participant) return null
  const who = seatName(desk, seat)
  const onSeat = (next: SeatKey) => onOpen({ seat: next, part })
  const onPart = (next: LoadoutPart) => onOpen({ seat: key, part: next })
  const update: UpdateSeat = (change, text) => {
    const after = change(participant)
    const done = seatsChange(content, [key], change, text ?? seatWords(participant, after, who))
    if (!done) return undefined
    const saved = show(done.apply, () => write(done))
    // A pick that completes the part brings the next player who lacks it; items have no end to wait for.
    const settled = (value: Participant) => partSettled(value, part, content.durationSeconds, items)
    const next = seatRun(content, part, key, items).next
    if (auto && part !== "equipment" && !settled(participant) && settled(after) && next) {
      onSeat(next)
      root.current?.focus({ preventScroll: true })
    }
    return saved
  }

  return (
    <div
      ref={root}
      tabIndex={-1}
      className={beside ? "outline-none" : "esp-two outline-none"}
      onKeyDown={(event) => {
        // A popover over the editor takes its own Esc first.
        if (event.key !== "Escape" || event.defaultPrevented) return
        event.stopPropagation()
        onBack()
      }}
    >
      <div className="esp-seat-top">
        {/* Beside the board every player is in sight already. */}
        {!beside && (
          <SeatStrip
            game={view}
            content={content}
            index={items}
            catalog={catalog}
            part={part}
            chosen={key}
            onChoose={onSeat}
            onBack={onBack}
            // Another player takes it as well, without leaving this one.
            drop={(other) =>
              zone(
                () => true,
                (thing) => dropOnSeat(desk, other, thing),
              )
            }
          />
        )}
        <div className="esp-seat-who-row" data-side={seat.side}>
          <LaneIcon lane={seat.lane} size={16} className="shrink-0 text-[var(--side)]" />
          <b title={seat.playerName}>{who}</b>
          <span className="esp-seat-hero">{participant.hero?.name || "chưa có tướng"}</span>
          <Seen desk={desk} participant={participant} part={part} onUpdate={update} />
          {beside && (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="ml-auto"
              aria-label="Đóng"
              title="Đóng (Esc)"
              onClick={onBack}
            >
              <X aria-hidden />
            </Button>
          )}
        </div>
        <BuildBoard
          participant={participant}
          duration={content.durationSeconds}
          index={items}
          catalog={catalog}
          open={part}
          onOpen={onPart}
          drop={(place) =>
            zone(
              (thing) => takesKind(place)(thing.kind),
              async (thing) => {
                const done = await dropOnSeat(desk, key, thing, roles?.items)
                if (done) onPart(place)
                return done
              },
            )
          }
        />
        <SeatFit
          participant={participant}
          duration={content.durationSeconds}
          index={items}
          catalog={catalog}
          scope={`game:${desk.entry.id}:${key}`}
        />
        <RunRow
          run={seatRun(content, part, key, items)}
          part={part}
          settled={partSettled(participant, part, content.durationSeconds, items)}
          auto={auto}
          onAuto={(value) => {
            setAuto(value)
            try {
              localStorage.setItem(AUTO_KEY, value ? "on" : "off")
            } catch {
              // Without storage the next player comes by itself again next time.
            }
          }}
          onSeat={onSeat}
          onPart={onPart}
        />
      </div>
      <div className="esp-seat-part">
        {catalog ? (
          <Part
            key={`${key}-${part}`}
            desk={desk}
            content={content}
            catalog={catalog}
            participant={participant}
            part={part}
            who={who}
            choices={choices}
            onChoices={setChoices}
            onUpdate={update}
          />
        ) : desk.catalogError ? (
          <LoadError error={desk.catalogError} onRetry={desk.reloadCatalog} />
        ) : (
          <p className="type-body text-muted-foreground" role="status">
            {CATALOG_WAIT}
          </p>
        )}
        <NoteField
          // Another player has a note of their own; a refused or a taken back note is followed by the field itself.
          key={`note-${key}`}
          label="Ghi chú tuyển thủ"
          value={participant.note ?? ""}
          limit={2000}
          onCommit={(note) => update((value) => ({ ...value, note: note || undefined }))}
        />
      </div>
    </div>
  )
}

const PART_NAMES: Record<LoadoutPart, string> = {
  spell: "Phụ trợ",
  enchantments: "Phù hiệu",
  arcana: "Bảng ngọc",
  equipment: "Trang bị",
}

/** How far one part is recorded down both teams, and the way on: the next player who lacks it, then the next part. */
function RunRow({
  run,
  part,
  settled,
  auto,
  onAuto,
  onSeat,
  onPart,
}: {
  run: SeatRun
  part: LoadoutPart
  /** The player on screen has the part. */
  settled: boolean
  auto: boolean
  onAuto: (auto: boolean) => void
  onSeat: (seat: SeatKey) => void
  onPart: (part: LoadoutPart) => void
}) {
  const { next, nextPart } = run
  return (
    <div className="esp-run">
      <span>
        {PART_NAMES[part]}{" "}
        <b className="esp-num">
          {run.settled}/{run.total}
        </b>
      </span>
      {part !== "equipment" && (
        <label className="esp-run-auto" title="Ghi xong một người thì mở người kế còn thiếu">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={auto}
            onChange={(event) => onAuto(event.target.checked)}
          />
          Tự sang người kế
        </label>
      )}
      {next ? (
        <Button
          type="button"
          size="sm"
          variant={settled ? "default" : "outline"}
          className={part === "equipment" ? "ml-auto" : undefined}
          onClick={() => onSeat(next)}
        >
          Người kế
          <ChevronRight aria-hidden />
        </Button>
      ) : nextPart ? (
        <Button
          type="button"
          size="sm"
          className={part === "equipment" ? "ml-auto" : undefined}
          onClick={() => onPart(nextPart)}
        >
          Ghi {PART_NAMES[nextPart].toLocaleLowerCase("vi")}
          <ChevronRight aria-hidden />
        </Button>
      ) : null}
    </div>
  )
}

/** How the editor records; it holds from one player to the next. */
type Choices = {
  /** Items are added with the time of the video. */
  stamp: boolean
}

/** The game second on screen a loadout is seen at, or null where none can be taken. */
const useSeenNow = (desk: GameDesk) =>
  usePlayheadValue(desk.playhead, (second) =>
    desk.videoId === null ? null : seenAt(desk.chapter, Math.floor(second)).second,
  )

function Part({
  desk,
  content,
  catalog,
  participant,
  part,
  who,
  choices,
  onChoices,
  onUpdate,
}: {
  desk: GameDesk
  content: GameContent
  catalog: Catalog
  participant: Participant
  part: LoadoutPart
  who: string
  choices: Choices
  onChoices: (choices: Choices) => void
  onUpdate: UpdateSeat
}) {
  const now = useSeenNow(desk)
  const items = useMemo(() => itemIndex(catalog.items), [catalog.items])
  const roles = useBuildRoles(part === "equipment" ? participant.hero?.id : null)
  const suggestion = useBuildSuggestions(participant.hero?.id, participant.lane, desk.entry.id, catalog).data
  const hero = { name: participant.hero?.name || "tướng này", roles: suggestion?.roles ?? [], lane: participant.lane }
  // A part with nothing to suggest shows nothing of it.
  const suggestionsOf = (kind: "spells" | "enchantments" | "arcana" | "items"): PartSuggestions | undefined => {
    const found = suggestion?.[kind]
    const source = suggestionSource(found, hero, catalog.heroes)
    return found && source ? { part: found, source } : undefined
  }
  switch (part) {
    case "spell": {
      const offered = suggestionsOf("spells")
      const spells = suggested(offered?.part, catalog.spells, 3)
      // A spell takes no second of the video; one written before is dropped with the next pick.
      const pick = (spell: Selection) => onUpdate((value) => ({ ...value, spell, spellObservedAtSeconds: null }))
      return (
        <SpellPart
          who={who}
          value={participant.spell}
          spells={catalog.spells}
          inline={desk.compact}
          onPick={(spell) => void pick(spell)}
          suggestions={
            offered &&
            spells.length > 0 && (
              <SuggestionStrip label="phụ trợ" source={offered.source}>
                {spells.map(({ pick: taken, reference }) => {
                  const pressed = participant.spell?.id === reference.id
                  return (
                    <SuggestionTile
                      key={reference.id}
                      reference={reference}
                      note={takenTimes(taken.games)}
                      pressed={pressed}
                      onClick={() => {
                        if (!pressed) void pick({ id: reference.id, name: reference.name })
                      }}
                    />
                  )
                })}
              </SuggestionStrip>
            )
          }
        />
      )
    }
    case "enchantments":
      return (
        <EnchantmentEditor
          value={participant.enchantments}
          catalog={catalog}
          suggestions={suggestionsOf("enchantments")}
          inline={desk.compact}
          onChange={(change) =>
            onUpdate((value) => {
              const enchantments = change(value.enchantments)
              return enchantments === value.enchantments ? value : { ...value, enchantments }
            })
          }
        />
      )
    case "arcana":
      return (
        <ArcanaEditor
          value={participant.arcana}
          catalog={catalog}
          suggestions={suggestionsOf("arcana")}
          inline={desk.compact}
          onChange={(change) =>
            onUpdate((value) => {
              const arcana = change(value.arcana)
              return arcana === value.arcana ? value : { ...value, arcana }
            })
          }
        />
      )
    case "equipment":
      return (
        <BuildEditor
          participant={participant}
          index={items}
          roles={roles.data}
          categories={catalog.itemCategories}
          suggestions={suggestionsOf("items")}
          duration={content.durationSeconds}
          nowGame={now}
          stamp={choices.stamp}
          inline={desk.compact}
          onStamp={(stamp) => onChoices({ ...choices, stamp })}
          onSeekGame={desk.videoId !== null && desk.chapter.live ? (second) => desk.seekGame(second) : undefined}
          onEdit={(change, text) => onUpdate(change, `${text} của ${who}`)}
        />
      )
  }
}
