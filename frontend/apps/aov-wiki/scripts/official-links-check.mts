/**
 * The daily check of the official links page: opens every page it lists and writes down the last day each one opened,
 * in a file of the published site that the page reads (docs/official-links.md). On the server infra/scripts/scheduled.sh
 * runs it with WIKI_SITE_DIR set and mails the owner what it prints: a line for each broken link. Without WIKI_SITE_DIR
 * it prints every visit and writes nothing.
 */
import { readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import {
  allOfficialLinks,
  OFFICIAL_LINKS_STATUS,
  type LinkStatus,
  type OfficialLink,
  type OfficialLinksStatus,
} from "../src/lib/official-links.ts"
import { registeredDomain } from "../src/lib/site-address.ts"

const TIMEOUT_MS = 12_000
const PARALLEL = 8
/** A server that does not answer may be at work; only this many days in a row of silence make its page broken. */
const SILENT_DAYS = 3

/**
 * What one visit says. "gone": the address no longer leads to that site, whoever asks. "silent": no answer, or a fault
 * of the server. "guarded": the server answers but turns a program away, which says nothing about the page.
 */
export type Visit = { found: "open" | "guarded" } | { found: "gone" | "silent"; reason: string }

/** The name is gone, or its certificate is not that site's or has run out: a browser would stop the reader too. */
const GONE_CODES =
  /^(ENOTFOUND|CERT_HAS_EXPIRED|ERR_TLS_CERT_ALTNAME_INVALID|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN)$/
/** A server that leaves out part of its certificate chain: browsers find the missing part, Node does not. */
const INCOMPLETE_CHAIN = /^UNABLE_TO_/
const isGarena = (domain: string) => domain.startsWith("garena.")

export async function visit(url: string, fetcher: typeof fetch = fetch, timeoutMs = TIMEOUT_MS): Promise<Visit> {
  let response: Response
  try {
    response = await fetcher(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; LinkCheck/1.0)",
        Accept: "text/html,*/*",
        "Accept-Language": "vi,en",
      },
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (error) {
    const cause = error instanceof Error ? (error.cause as { code?: string } | undefined) : undefined
    const reason = cause?.code ?? (error instanceof Error ? error.name : String(error))
    if (INCOMPLETE_CHAIN.test(reason)) return { found: "guarded" }
    return { found: GONE_CODES.test(reason) ? "gone" : "silent", reason }
  }
  await response.body?.cancel()

  const asked = registeredDomain(new URL(url).hostname)
  const reached = registeredDomain(new URL(response.url || url).hostname)
  // Garena moves its sites between its own domains; anywhere else is someone else's page.
  if (reached !== asked && !isGarena(reached)) return { found: "gone", reason: `leads to ${reached}` }
  if (response.status === 404 || response.status === 410) return { found: "gone", reason: `HTTP ${response.status}` }
  if (response.status >= 500) return { found: "silent", reason: `HTTP ${response.status}` }
  return { found: response.ok ? "open" : "guarded" }
}

const day = (time: number) => new Date(time).toISOString().slice(0, 10)
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000

/** A link's row after one more visit. */
export function nextStatus(
  link: OfficialLink,
  known: LinkStatus | undefined,
  visited: Visit,
  today: string,
): LinkStatus {
  const openedOn = known && known.openedOn > link.openedOn ? known.openedOn : link.openedOn
  if (!("reason" in visited)) return { openedOn: visited.found === "open" ? today : openedOn }
  const since = known?.failing?.since ?? today
  const broken = visited.found === "gone" || daysBetween(since, today) >= SILENT_DAYS
  return { openedOn, failing: { since, reason: visited.reason, broken } }
}

/** Opens every listed page, twice when the first try fails; nothing when no page opened, so the network is at fault. */
export async function checkOfficialLinks(
  known: OfficialLinksStatus | undefined,
  { fetcher = fetch, now = Date.now(), retryDelayMs = 5_000, links = allOfficialLinks() } = {},
): Promise<OfficialLinksStatus | undefined> {
  const today = day(now)
  const rows: OfficialLinksStatus["links"] = {}
  let opened = 0
  const queue = [...links]
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let link = queue.shift(); link; link = queue.shift()) {
        let visited = await visit(link.url, fetcher)
        if ("reason" in visited) {
          await new Promise((resolve) => setTimeout(resolve, retryDelayMs))
          visited = await visit(link.url, fetcher)
        }
        if (visited.found === "open") opened++
        rows[link.url] = nextStatus(link, known?.links[link.url], visited, today)
      }
    }),
  )
  return opened ? { checkedAt: new Date(now).toISOString(), links: rows } : undefined
}

/** One line for each listed page that is broken, for the mail to the owner; the same lines while nothing changes. */
export const brokenLinks = (status: OfficialLinksStatus | undefined) =>
  allOfficialLinks().flatMap((link) => {
    const failing = status?.links[link.url]?.failing
    return failing?.broken ? [`${link.url} (${failing.reason}, since ${failing.since})`] : []
  })

async function main() {
  const siteDir = process.env.WIKI_SITE_DIR
  if (!siteDir) {
    const visits = allOfficialLinks().map(async ({ url }) => ({ url, reason: "", ...(await visit(url)) }))
    console.table(await Promise.all(visits))
    return
  }

  const file = path.join(siteDir, OFFICIAL_LINKS_STATUS)
  const known = await readFile(file, "utf8").then(
    (text) => JSON.parse(text) as OfficialLinksStatus,
    () => undefined,
  )
  const status = await checkOfficialLinks(known)
  if (!status) throw new Error("No official link opened, so the network of this machine is at fault. Nothing changed.")
  await writeFile(`${file}.incoming`, JSON.stringify(status))
  await rename(`${file}.incoming`, file)
  for (const line of brokenLinks(status)) console.log(line)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
