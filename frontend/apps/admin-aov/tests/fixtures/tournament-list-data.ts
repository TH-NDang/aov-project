import type { DocumentView, TournamentContent, TournamentRecording } from "@aov/community-contracts"

/** A tournament as a list answers it. */
export const tournamentRow = (
  id: string,
  name: string,
  content: Partial<TournamentContent> = {},
): DocumentView<TournamentContent> => ({
  id,
  version: 3,
  createdAt: "",
  updatedAt: "",
  missingFields: [],
  content: { code: id, name, region: "VN", status: "FINISHED", ...content },
})

const PARTS = ["result", "picks", "players", "mvp", "spells", "enchantments", "arcana", "items"] as const

/**
 * How much of a tournament's games is recorded: nothing but what is named. Unless `due` names it, every part is counted
 * of all the games, those only a score tells of included; the arcana only where some are recorded, as the server asks
 * for them only of a tournament whose broadcasts showed them.
 */
export const recordingCounts = (
  tournamentId: string,
  counts: Partial<Omit<TournamentRecording, "tournamentId" | "due">> & {
    due?: Partial<TournamentRecording["due"]>
  } = {},
): TournamentRecording => {
  const all = (counts.games ?? 0) + (counts.missing ?? 0)
  const due = Object.fromEntries(
    PARTS.map((part) => [part, counts.due?.[part] ?? (part === "arcana" && !counts.arcana ? 0 : all)]),
  ) as TournamentRecording["due"]
  return {
    tournamentId,
    games: 0,
    missing: 0,
    published: 0,
    changed: 0,
    result: 0,
    picks: 0,
    players: 0,
    mvp: 0,
    spells: 0,
    enchantments: 0,
    arcana: 0,
    items: 0,
    ...counts,
    due,
  }
}

/** The only page of a list endpoint. */
export const onePage = <T>(items: T[]) => ({ items, page: 0, size: 30, totalElements: items.length })
