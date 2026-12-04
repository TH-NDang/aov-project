import type { BuildRole, Selection } from "@aov/community-contracts"
import { confirmAction } from "@/components/confirm-dialog"
import { LANE_LABELS } from "@/lib/lanes"
import { itemIndex } from "../../model/build"
import { assignHero, readDraft, restoreDraft, teamPicks } from "../../model/draft"
import { seatDrop, type Dropped } from "../../model/picture-drops"
import { participantAt, seatsChange } from "../../model/seat-changes"
import { heroKeys } from "../../model/series-rules"
import { seatSide, type SeatKey } from "../../model/timeline"
import type { GameDesk } from "../game-desk"
import { setPlayer } from "./seat-player"

const sameHero = (a: Selection | null | undefined, b: Selection | null | undefined) => {
  const keys = new Set(heroKeys(a))
  return heroKeys(b).some((key) => keys.has(key))
}

/**
 * Gives a player one of the heroes their team picked, as the line-ups do; the teammate who had it takes theirs. A hero
 * the team did not pick is recorded in the draft first.
 */
function dropHero(desk: GameDesk, key: SeatKey, hero: Selection, who: string): Promise<boolean> | false {
  const { content } = desk.entry
  const side = seatSide(key)
  const own = content.sides.find((value) => value.side === side)
  const lane = own?.participants.findIndex((value) => participantAt(content, key) === value) ?? -1
  const participant = own?.participants[lane]
  if (!own || !participant) return false
  const team = desk.view.sides[side].team.shortName
  if (sameHero(participant.hero, hero)) {
    desk.say(`${who} đã là ${hero.name}.`)
    return false
  }
  const drafted = teamPicks(readDraft(content), side)
  // Without turns the heroes of the lanes are all the team is known to have picked.
  const picks = drafted.length ? drafted : own.participants.map((value) => value.hero)
  if (!picks.some((pick) => sameHero(pick, hero))) {
    desk.say(`${hero.name} chưa có trong lượt chọn của ${team}. Thả vào một lượt chọn trước.`)
    return false
  }
  return desk.record({
    text: `Đã đổi tướng ${LANE_LABELS[participant.lane].name} của ${team}: ${participant.hero?.name || "chưa có"} → ${hero.name}`,
    apply: (current) => assignHero(current, side, lane, hero),
    revert: restoreDraft(content),
  })
}

/**
 * Records a thing taken from a picture for one player: a hero swapped in, a spell, an emblem, a stone or an item. What
 * it would throw away is asked first; a refusal is told in the foot. Answers whether it was recorded.
 */
export async function dropOnSeat(
  desk: GameDesk,
  key: SeatKey,
  thing: Dropped,
  roles?: Record<string, BuildRole>,
): Promise<boolean> {
  const { content } = desk.entry
  const participant = participantAt(content, key)
  const seat = desk.view.sides[seatSide(key)].seats.find((value) => value.key === key)
  if (!participant || !seat) return false
  const who = seat.playerId
    ? seat.playerName
    : `${LANE_LABELS[seat.lane].name} của ${desk.view.sides[seat.side].team.shortName}`
  if (thing.kind === "HERO") return dropHero(desk, key, { id: thing.reference.id, name: thing.reference.name }, who)
  if (thing.kind === "PLAYER") return setPlayer(desk, key, thing.reference.id)
  const plan = seatDrop(participant, thing, who, itemIndex(desk.catalog?.items), content.durationSeconds, roles)
  if ("refusal" in plan) {
    desk.say(plan.refusal)
    return false
  }
  if (plan.ask && !(await confirmAction(plan.ask))) return false
  const done = seatsChange(content, [key], plan.change, plan.text)
  return done ? desk.record(done) : false
}
