/** Reads the public API for the scripts that write or serve the Wiki's pages, with no credentials. */
import { STATIC_REGION } from "../src/lib/seo/static-pages.ts"
import type { WikiLocale } from "@aov/ui/lib/wiki-routes"

const PAGE_SIZE = 100
const ATTEMPTS = 3
const REQUEST_TIMEOUT_MS = 30_000
/** How the public API answers before any patch is live: a new system has no market data to read yet. */
const NO_GAMEPLAY_CONTEXT = "PATCH_CONTEXT_UNAVAILABLE"

/** The address answered 404: withdrawn, or never public. */
export class NotPublic extends Error {}

/** The API answered, with no hero at all: a new system, or a fault that must not wipe the pages already online. */
export class NothingPublished extends Error {}

export function apiReader(
  apiBase: string,
  retryDelayMs: number,
  locale: WikiLocale,
  service: "wiki" | "community" = "wiki",
) {
  const scope = { region: STATIC_REGION, locale }
  /** `scoped: false` for content that has no region variant, such as game modes, or no language variant either. */
  return async function read<T>(apiPath: string, params: Record<string, string> = {}, scoped = true): Promise<T> {
    const query = new URLSearchParams({ ...(scoped ? scope : {}), ...params })
    const url = `${apiBase.replace(/\/$/, "")}/api/${service}/v1${apiPath}${query.size ? `?${query}` : ""}`
    let failure: unknown
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      try {
        // No credentials: only what any anonymous reader can see may reach a static page.
        const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
        if (response.ok) return (await response.json()) as T
        if (response.status === 404) throw new NotPublic(url)
        if (response.status === 422) {
          const { code } = (await response.json().catch(() => ({}))) as { code?: string }
          if (code === NO_GAMEPLAY_CONTEXT) throw new NothingPublished(`The public API has no gameplay context: ${url}`)
        }
        failure = new Error(`${url} answered ${response.status}`)
        if (response.status !== 429 && response.status < 500) break
      } catch (error) {
        if (error instanceof NotPublic || error instanceof NothingPublished) throw error
        failure = error
      }
      if (attempt < ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt))
    }
    throw failure
  }
}

export type Reader = ReturnType<typeof apiReader>

export type Slice<T> = { items: T[]; totalElements: number }

/** The list of skins answers no longer page than this. */
const SKIN_PAGE_SIZE = 60

/** Every skin of the library, with its hero, in the language of the reader. */
export function readSkins<T>(read: Reader) {
  return readPages<T>(read, "/skins", (body) => (body as { page: Slice<T> }).page, { size: SKIN_PAGE_SIZE })
}

/**
 * Every row of a list; `sliceOf` finds the page in an answer that carries more than the page (GET /heroes), and
 * `params` narrows the list (the domain of a patch's changes).
 */
export async function readPages<T>(
  read: Reader,
  apiPath: string,
  sliceOf = (body: unknown) => body as Slice<T>,
  { size = PAGE_SIZE, params = {} }: { size?: number; params?: Record<string, string> } = {},
) {
  const items: T[] = []
  for (let page = 0; ; page++) {
    const slice = sliceOf(
      await read<unknown>(apiPath, {
        ...params,
        page: String(page),
        size: String(size),
      }),
    )
    items.push(...slice.items)
    if (!slice.items.length || items.length >= slice.totalElements) return items
  }
}

export async function mapLimit<T, R>(values: readonly T[], limit: number, map: (value: T) => Promise<R>) {
  const results: R[] = []
  let next = 0
  const worker = async () => {
    while (next < values.length) {
      const index = next++
      results[index] = await map(values[index])
    }
  }
  await Promise.all(Array.from({ length: limit }, worker))
  return results
}
