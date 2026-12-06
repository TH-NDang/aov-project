import type {
  CompetitionBerth,
  CompetitionEntrant,
  CompetitionPlan,
  TournamentPlacement,
} from "@aov/community-contracts"
import { lastPlace } from "@aov/community-contracts"
import { placeSpan } from "@aov/community-contracts/prize-lines"

/** The competitions the berths name, each once, in the order the berths name them. */
/** A place or a range of places in Admin's words, with the competition they are of, for a chip's title. */
export function placeWords(place: number, placeTo?: number | null, of?: string) {
  const words = placeTo && placeTo !== place ? `Hạng ${place} đến hạng ${placeTo}` : `Hạng ${place}`
  return of ? `${words} ở ${of}` : words
}

export function berthSources(berths: readonly CompetitionBerth[] | undefined) {
  return [...new Set((berths ?? []).map((berth) => berth.tournamentId).filter(Boolean))]
}

/** What is wrong with the berths before the service is asked, in the words the editor sees; null when nothing is. */
export function berthsIssue(berths: readonly CompetitionBerth[] | undefined): string | null {
  const list = berths ?? []
  for (const [index, berth] of list.entries()) {
    if (!berth.tournamentId) return "Chọn giải nguồn cho mỗi suất."
    if (!Number.isInteger(berth.place) || berth.place < 1 || berth.place > 128)
      return "Hạng của suất là số từ 1 đến 128."
    if (berth.placeTo != null && (!Number.isInteger(berth.placeTo) || berth.placeTo <= berth.place))
      return "Hạng cuối của suất phải lớn hơn hạng đầu."
    const overlap = list
      .slice(0, index)
      .some(
        (other) =>
          other.tournamentId === berth.tournamentId &&
          other.place <= lastPlace(berth) &&
          berth.place <= lastPlace(other),
      )
    if (overlap) return "Hai suất của cùng một giải không được trùng hạng."
  }
  return null
}

/** What filling a berth from its source's final table changed. */
export type BerthFill = {
  entrants: CompetitionEntrant[]
  stages: CompetitionPlan["stages"]
  /** Teams that joined the competition, with their names, so the workspace can show them before a save. */
  added: { id: string; name: string }[]
  /** Teams already entered that now name the place they came with. */
  linked: number
  /** Places of the berth the final table names no registered team for. */
  missing: number
}

/**
 * The plan after a berth takes the teams its source's final table places in its range: a team not entered yet joins as
 * qualified with the place as its source; one already entered keeps its entry and gains the source when it had none.
 * When the berth names a stage that lists its own teams, a new team joins that list too.
 */
export function fillBerth(
  plan: Pick<CompetitionPlan, "entrants" | "stages">,
  berth: CompetitionBerth,
  placements: readonly TournamentPlacement[] | undefined,
): BerthFill {
  const entrants = [...plan.entrants]
  const added: BerthFill["added"] = []
  let linked = 0
  const covered = new Set<number>()
  for (const placement of placements ?? []) {
    const span = placeSpan(placement.place)
    if (!span || !placement.teamId || span[0] < berth.place || span[1] > lastPlace(berth)) continue
    for (let place = span[0]; place <= span[1]; place++) covered.add(place)
    const source = {
      tournamentId: berth.tournamentId,
      place: span[0],
      placeTo: span[1] > span[0] ? span[1] : null,
    }
    const at = entrants.findIndex((entry) => entry.teamId === placement.teamId)
    if (at < 0) {
      entrants.push({ teamId: placement.teamId, status: "QUALIFIED", note: "", source })
      added.push({ id: placement.teamId, name: placement.teamName })
    } else if (!entrants[at]!.source) {
      entrants[at] = { ...entrants[at]!, source }
      linked++
    }
  }
  const stages = plan.stages.map((stage) =>
    stage.code === berth.stageCode && stage.teamIds?.length
      ? { ...stage, teamIds: [...stage.teamIds, ...added.map((team) => team.id)] }
      : stage,
  )
  return { entrants, stages, added, linked, missing: lastPlace(berth) - berth.place + 1 - covered.size }
}
