import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query"

type Row = { id: string; version: number }
type Pages<T> = InfiniteData<{ items: T[] }>

/**
 * A row as the lists under `key` hold it now. A step may have been asked for before the last write of the same row was
 * saved, so it reads the version to write on from here. Lists off screen may hold an older one; the newest wins.
 */
export function listedRow<T extends Row>(client: QueryClient, key: QueryKey, row: T): T {
  let newest = row
  for (const [, data] of client.getQueriesData<Pages<T>>({ queryKey: key }))
    for (const page of data?.pages ?? [])
      for (const item of page.items) if (item.id === row.id && item.version >= newest.version) newest = item
  return newest
}

/** Changes a row in its place in every loaded list under `key`, without reading them again. */
export function changeListedRow<T extends Row>(client: QueryClient, key: QueryKey, id: string, change: (row: T) => T) {
  client.setQueriesData<Pages<T>>({ queryKey: key }, (data) =>
    // Counts and other single answers are kept under the same key.
    data?.pages
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((item) => (item.id === id ? change(item) : item)),
          })),
        }
      : data,
  )
}
