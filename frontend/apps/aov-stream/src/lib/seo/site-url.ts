// Imports nothing, so the prerender job can read its address even when the renderer cannot load (ADR-062, as ADR-022
// does for the Wiki).

/**
 * Stream's public address: an http(s) origin and the path Stream is served under, without a closing slash, such as
 * https://athahub.com/stream. Every canonical address is that and a router path.
 */
export function parseStreamUrl(value: string | null | undefined) {
  const raw = value?.trim()
  if (!raw) return null
  try {
    const url = new URL(raw)
    const plain = !url.search && !url.hash && !url.username && !url.password
    return plain && (url.protocol === "https:" || url.protocol === "http:")
      ? `${url.origin}${url.pathname.replace(/\/+$/, "")}`
      : null
  } catch {
    return null
  }
}

/** The base path of an address parseStreamUrl gave, with its closing slash: /stream/, or / at the root of a site. */
export const streamBasePath = (siteUrl: string) => `${new URL(siteUrl).pathname.replace(/\/+$/, "")}/`
