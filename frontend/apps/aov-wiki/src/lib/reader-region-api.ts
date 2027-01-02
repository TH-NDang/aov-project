import { wikiRequest } from "./wiki-api"

/**
 * The region the reader's network address belongs to, for a device that tells none itself (ADR-106): Vietnam, Thailand
 * or Indonesia, else undefined. The page waits for it, so a slow or failed answer counts as none; the browser keeps an
 * answer for the next pages.
 */
export const readerRegion = () =>
  wikiRequest<{ code: string | null }>("/reader-region", { timeoutMs: 1500 }).then(
    ({ code }) => code ?? undefined,
    () => undefined,
  )
