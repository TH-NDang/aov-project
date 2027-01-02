/** Reads the public API for the scripts that write or serve Stream's pages, with no credentials. */

const ATTEMPTS = 3

export interface ApiReaderOptions {
  /** The wait before the second attempt; the one before the third is twice as long. */
  retryDelayMs: number
  /** How long an attempt may take. */
  timeoutMs?: number
  service?: "community" | "wiki"
}

/** The address answered 404: withdrawn, or never public. */
export class NotPublic extends Error {}

export function apiReader(
  apiBase: string,
  { retryDelayMs, timeoutMs = 60_000, service = "community" }: ApiReaderOptions,
) {
  return async function read<T>(apiPath: string, params: Record<string, string> = {}): Promise<T> {
    const query = new URLSearchParams(params)
    const url = `${apiBase.replace(/\/$/, "")}/api/${service}/v1${apiPath}${query.size ? `?${query}` : ""}`
    let failure: unknown
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      try {
        // No credentials: only what any anonymous reader can see may reach a page or a picture.
        const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
        if (response.ok) return (await response.json()) as T
        if (response.status === 404) throw new NotPublic(`${url} answered 404`)
        failure = new Error(`${url} answered ${response.status}`)
        if (response.status !== 429 && response.status < 500) break
      } catch (error) {
        if (error instanceof NotPublic) throw error
        failure = error
      }
      if (attempt < ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt))
    }
    throw failure
  }
}

export type Reader = ReturnType<typeof apiReader>
