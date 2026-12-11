import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import type { Coverage } from "./recording-coverage"
import { statusConflict } from "./tournament-status"

type Entry = DocumentView<TournamentContent>

/** What a tournament may still want from an editor, which the list can be narrowed to. */
export const TOURNAMENT_WORK = {
  CHANGED: "Có ván sửa sau khi xuất bản",
  MISSING: "Thiếu ván so với tỷ số",
  CONFLICT: "Trạng thái sai lịch",
  DRAFT: "Chưa công khai",
  PUBLIC: "Đang công khai",
} as const
export type TournamentWork = keyof typeof TOURNAMENT_WORK

export const tournamentWorkOf = (value: string | null): TournamentWork | "" =>
  value && value in TOURNAMENT_WORK ? (value as TournamentWork) : ""

export type WorkSources = {
  /** Missing while the counts are on their way. */
  coverage?: ReadonlyMap<string, Coverage>
  /** Ids of the tournaments readers see; missing while that is not known. */
  published?: ReadonlySet<string>
}

const TESTS: Record<TournamentWork, (entry: Entry, sources: WorkSources) => boolean | undefined> = {
  CHANGED: ({ id }, { coverage }) => !!coverage?.get(id)?.changed,
  MISSING: ({ id }, { coverage }) => !!coverage?.get(id)?.missing,
  CONFLICT: ({ content }) => !!statusConflict(content),
  DRAFT: ({ id }, { published }) => published && !published.has(id),
  PUBLIC: ({ id }, { published }) => published?.has(id),
}

export const withWork = (entries: readonly Entry[], work: TournamentWork | "", sources: WorkSources) =>
  work ? entries.filter((entry) => TESTS[work](entry, sources)) : [...entries]

/** How many tournaments want each kind of work. */
export const workCounts = (entries: readonly Entry[], sources: WorkSources) =>
  Object.fromEntries(
    Object.keys(TOURNAMENT_WORK).map((work) => [work, withWork(entries, work as TournamentWork, sources).length]),
  ) as Record<TournamentWork, number>
