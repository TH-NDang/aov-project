import { infiniteQueryOptions, queryOptions, useInfiniteQuery, useQueries } from "@tanstack/react-query"
import { useMemo } from "react"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import type { MediaSourceInput } from "@aov/ui/lib/media-credit"
import { backendRequest } from "@/app/auth/session"
import type { Asset, PageSlice } from "@/lib/hero-types"
import type { MediaUsageState, MediaUsageSummary, MediaUsageTotals } from "../model/media-usage"
import { mediaKeys } from "./media-cache"

/** One image of the library as the list shows it. */
export interface LibraryImage extends Asset {
  createdAt: string
  updatedAt: string
  /** Left out until the answer that asks every module is in. */
  usage?: MediaUsageSummary | null
}

export interface ImageFilter {
  type: string
  /** Only images without a complete source and owner. */
  missing: boolean
  usage: MediaUsageState | ""
  /** Part of the name of what uses the image. */
  q: string
}

export interface TypeCount {
  total: number
  needsCredit: number
}

/** A complete source some images already carry. */
export interface RecordedSource {
  type: string
  label: string
  ownerName: string
  images: number
}

/** An image with the version its editor saw. */
export interface CreditTarget {
  assetId: string
  versionId: string
}

interface CreditResult {
  saved: string[]
  /** Left alone: they show another version by now or are no longer active. */
  changed: string[]
}

const PAGE = 100
/** The most images one credit request takes. */
const CREDIT_BATCH = 200

function readPage(filter: ImageFilter, page: number, signal?: AbortSignal, withUsage = false) {
  const query = new URLSearchParams({ page: String(page), size: String(PAGE) })
  if (filter.type) query.set("semanticType", filter.type)
  if (filter.missing) query.set("needsCredit", "true")
  if (filter.usage) query.set("usage", filter.usage)
  if (filter.q) query.set("q", filter.q)
  if (withUsage) query.set("withUsage", "true")
  return backendRequest<PageSlice<LibraryImage>>(`/admin/media/assets?${query}`, { signal })
}

export const imageCounts = queryOptions({
  queryKey: mediaKeys.list("counts"),
  queryFn: ({ signal }) =>
    backendRequest<{ types: Record<string, TypeCount> }>("/admin/media/asset-counts", { signal }),
  select: (answer) => answer.types,
  staleTime: 30_000,
})

export const recordedSources = (semanticType: string) =>
  queryOptions({
    queryKey: mediaKeys.list("recorded-sources", semanticType),
    queryFn: ({ signal }) =>
      backendRequest<RecordedSource[]>(
        `/admin/media/recorded-sources?size=5${semanticType ? `&semanticType=${semanticType}` : ""}`,
        { signal },
      ),
    staleTime: 30_000,
  })

export const usageTotals = ({ type, missing }: ImageFilter) =>
  queryOptions({
    queryKey: mediaKeys.list("usage-totals", type, missing),
    queryFn: ({ signal }) =>
      backendRequest<MediaUsageTotals>(
        `/admin/media/usage-totals?needsCredit=${missing}${type ? `&semanticType=${type}` : ""}`,
        { signal },
      ),
    staleTime: 30_000,
  })

const imagePages = (filter: ImageFilter) =>
  infiniteQueryOptions({
    queryKey: mediaKeys.list("library", filter),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => readPage(filter, pageParam, signal),
    getNextPageParam: nextPageOf,
  })

/**
 * The images of a filter, page after page. They appear at once and where each is used follows, because that answer asks
 * every module; a filter by use or by name has asked already.
 */
export function useLibraryImages(filter: ImageFilter) {
  const pages = useInfiniteQuery(imagePages(filter))
  const asked = !!filter.usage || !!filter.q
  const usages = useQueries({
    queries: (asked ? [] : (pages.data?.pages ?? [])).map((_, page) => ({
      queryKey: mediaKeys.list("usage-page", filter.type, filter.missing, page),
      queryFn: ({ signal }: { signal: AbortSignal }) => readPage(filter, page, signal, true),
      staleTime: 30_000,
    })),
    combine: (answers) => new Map(answers.flatMap(({ data }) => data?.items.map((row) => [row.id, row.usage]) ?? [])),
  })
  const images = useMemo(() => {
    const unique = new Map<string, LibraryImage>()
    for (const page of pages.data?.pages ?? [])
      for (const row of page.items) unique.set(row.id, { ...row, usage: row.usage ?? usages.get(row.id) })
    return [...unique.values()]
  }, [pages.data, usages])
  return { pages, images, total: pages.data?.pages[0]?.totalElements }
}

/** Every image of a filter, for choosing all of them before they were scrolled to. */
export async function readAllImages(filter: ImageFilter) {
  const images: LibraryImage[] = []
  for (let page: number | undefined = 0; page !== undefined;) {
    const answer: PageSlice<LibraryImage> = await readPage(filter, page)
    images.push(...answer.items)
    page = nextPageOf(answer)
  }
  return images
}

/** Gives images one source with its owner. An image that already names where it came from only gets the owner. */
export async function creditImages(images: readonly CreditTarget[], source: MediaSourceInput): Promise<CreditResult> {
  const result: CreditResult = { saved: [], changed: [] }
  for (let at = 0; at < images.length; at += CREDIT_BATCH) {
    const { saved, changed } = await backendRequest<CreditResult>("/admin/media/credits", {
      method: "POST",
      body: JSON.stringify({ images: images.slice(at, at + CREDIT_BATCH), source }),
    })
    result.saved.push(...saved)
    result.changed.push(...changed)
  }
  return result
}
