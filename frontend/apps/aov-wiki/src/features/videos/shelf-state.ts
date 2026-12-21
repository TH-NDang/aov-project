/** How the first answer of a list went, as a query tells it. */
export interface FirstLoad {
  isPending: boolean
  isLoadingError: boolean
  isFetching: boolean
  refetch: () => Promise<unknown>
}

/**
 * What a shelf or a list of videos shows: its videos, grey cards while the first answer is on its way, a failure with a
 * way to ask again, or the line that says it has none. Only a first answer that failed is a failure: a later page that
 * fails keeps the videos already in.
 */
export type ShelfState = "videos" | "loading" | "failed" | "empty"

export function shelfState(load: Pick<FirstLoad, "isPending" | "isLoadingError">, count: number): ShelfState {
  if (count > 0) return "videos"
  if (load.isLoadingError) return "failed"
  if (load.isPending) return "loading"
  return "empty"
}
