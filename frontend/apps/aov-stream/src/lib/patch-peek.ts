import { keepFormsTogether } from "@aov/ui/lib/hero-form-changes"
import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import { wikiPageUrl } from "@aov/ui/lib/wiki-routes"

/** A market's release of a patch: the exact moment where the hour is known, else the day on its calendar. */
export type WikiPatchMarket = {
  region: string
  timeZone: string
  effectiveAt?: string | null
  effectiveOn?: string | null
}

/** A patch as the Wiki lists it for Vietnam. `code` is its earliest day on any market, and names its page. */
export type WikiPatch = {
  id: string
  code: string
  variantId: string
  title: string | null
  summary: string | null
  effectiveAt: string | null
  markets?: WikiPatchMarket[]
}

/** What a patch changed of one hero, as the Wiki's patch page reads it. */
export type WikiPatchHeroChange = {
  heroId?: string | null
  heroCode?: string | null
  overallKind?: string | null
  introducesHero?: boolean | null
  /** The hero that holds this hero as a form (ADR-024); left out for a hero without a holder. */
  holderId?: string | null
}

/** How a patch is known: by its Wiki id (a line of a competition's plan), or by its variant and code (a game's own). */
export type PatchKey = { id?: string | null; variantId?: string | null; code?: string | null }

/** How a change reads at a glance, as the Wiki colours it: new, stronger, weaker, remade, or any other touch. */
export type PatchTone = "new" | "up" | "down" | "rework" | "adjust"

export type PatchHeroGroup = {
  kind: string
  tone: PatchTone
  /** `shared` marks the part a hero's forms share, which has no face of its own: the hero's is one form's. */
  heroes: { id: string; code: string | null; shared?: boolean }[]
}

const DAY = /^\d{4}-\d{2}-\d{2}$/
const VN_ZONE = "Asia/Ho_Chi_Minh"

/** The order the Wiki's patch page shows heroes in: new heroes first, fixes last. */
const KIND_ORDER = ["RELEASE", "ADDED", "REWORK", "BUFF", "NERF", "ADJUSTMENT", "BALANCE", "UPDATED", "REMOVED", "FIX"]

/** The Wiki's tones (its `patchChangeTone`): every kind without one of its own, a fix included, reads as an adjustment. */
const TONES: Record<string, PatchTone> = { RELEASE: "new", ADDED: "new", REWORK: "rework", BUFF: "up", NERF: "down" }

/** The Wiki's one short word for a change (its `changeShortWord`), the same in every language; a fix keeps its own. */
const SHORT_WORDS: Record<PatchTone, string> = {
  up: "Buff",
  down: "Nerf",
  rework: "Rework",
  new: "New",
  adjust: "Tweak",
}

export const patchChangeWord = (kind: string, tone: PatchTone) =>
  kind === "FIX" || kind === "BUG_FIX" ? "Fix" : SHORT_WORDS[tone]

export const patchKeyOf = (key: PatchKey | null | undefined) =>
  key && (key.id || key.variantId || key.code) ? key : null

/** The patch a key names in the Wiki's list; an id names it alone, a variant before a code. */
export function findWikiPatch(patches: readonly WikiPatch[] | undefined, key: PatchKey | null | undefined) {
  if (!patches || !key) return null
  if (key.id) return patches.find((patch) => patch.id === key.id) ?? null
  return (
    (key.variantId && patches.find((patch) => patch.variantId === key.variantId)) ||
    (key.code && patches.find((patch) => patch.code === key.code)) ||
    null
  )
}

/** The day a patch reached Vietnam (yyyy-mm-dd): its own day on that market, else its moment there, else its code. */
export function vietnamDay(patch: Pick<WikiPatch, "code" | "effectiveAt" | "markets">) {
  const market = patch.markets?.find((entry) => entry.region === "VN")
  if (market?.effectiveOn) return market.effectiveOn
  const at = market?.effectiveAt ?? patch.effectiveAt
  return (at && dayKeyInZone(at, market?.timeZone || VN_ZONE)) || (DAY.test(patch.code) ? patch.code : null)
}

/**
 * The heroes a patch changed, grouped by what happened to them, in the order of the Wiki's patch page; each once. Each
 * form of a hero with forms stands on its own (ADR-024); the part the forms share, when the patch shows it next to a
 * form, never brings the hero on its own.
 */
export function patchHeroGroups(rows: readonly WikiPatchHeroChange[] | undefined): PatchHeroGroup[] {
  const seen = new Set<string>()
  const groups = new Map<string, PatchHeroGroup>()
  const holders = new Set((rows ?? []).flatMap((row) => (row.holderId ? [row.holderId] : [])))
  // A hero's forms stand next to each other, the part they share after them.
  const ordered = keepFormsTogether(
    rows ?? [],
    (row) => row.holderId ?? (row.heroId && holders.has(row.heroId) ? row.heroId : null),
    (row) => (row.holderId ? 0 : 1),
  )
  for (const row of ordered) {
    if (!row.heroId || seen.has(row.heroId)) continue
    seen.add(row.heroId)
    const shared = holders.has(row.heroId)
    const own = row.overallKind && !(shared && row.overallKind === "RELEASE") ? row.overallKind : "UPDATED"
    const kind = row.introducesHero && !shared ? "RELEASE" : own
    const group = groups.get(kind) ?? { kind, tone: TONES[kind] ?? "adjust", heroes: [] }
    group.heroes.push(
      shared ? { id: row.heroId, code: row.heroCode ?? null, shared } : { id: row.heroId, code: row.heroCode ?? null },
    )
    groups.set(kind, group)
  }
  const rank = (kind: string) => {
    const at = KIND_ORDER.indexOf(kind)
    return at < 0 ? KIND_ORDER.indexOf("UPDATED") : at
  }
  return [...groups.values()].sort((a, b) => rank(a.kind) - rank(b.kind))
}

/** The page of a patch on the Wiki, in the reader's language. */
export const wikiPatchUrl = (wikiUrl: string, code: string, locale: string) =>
  wikiPageUrl(wikiUrl, `/updates/${encodeURIComponent(code)}`, locale)
