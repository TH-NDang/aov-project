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

/** What a patch changed of one hero, as the Wiki's patch page reads it; a form names the hero holding it (ADR-024). */
export type WikiPatchHeroChange = {
  heroId?: string | null
  heroCode?: string | null
  holderId?: string | null
  holderCode?: string | null
  overallKind?: string | null
  introducesHero?: boolean | null
}

/** How a patch is known: by its Wiki id (a line of a competition's plan), or by its variant and code (a game's own). */
export type PatchKey = { id?: string | null; variantId?: string | null; code?: string | null }

/** How a change reads at a glance, as the Wiki colours it: new, stronger, weaker, remade, or any other touch. */
export type PatchTone = "new" | "up" | "down" | "rework" | "adjust"

export type PatchHeroGroup = {
  kind: string
  tone: PatchTone
  /** For a hero with forms, `forms` are the forms that took the kind, each shown in its own picture. */
  heroes: { id: string; code: string | null; forms: string[] }[]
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
 * The heroes a patch changed, grouped by what happened to them, in the order of the Wiki's patch page; each once. A
 * hero with forms is one hero: a kind that touched one of its forms names that form, one that touched several forms
 * (or the part they share) names the hero.
 */
export function patchHeroGroups(rows: readonly WikiPatchHeroChange[] | undefined): PatchHeroGroup[] {
  const seen = new Set<string>()
  const groups = new Map<string, PatchHeroGroup>()
  // Where each hero with forms stands in each kind, so its next form joins it instead of adding a hero.
  const placed = new Map<string, PatchHeroGroup["heroes"][number]>()
  for (const row of rows ?? []) {
    if (!row.heroId || seen.has(row.heroId)) continue
    seen.add(row.heroId)
    const kind = row.introducesHero ? "RELEASE" : row.overallKind || "UPDATED"
    const group = groups.get(kind) ?? { kind, tone: TONES[kind] ?? "adjust", heroes: [] }
    groups.set(kind, group)
    const holder = row.holderId ?? row.heroId
    const already = placed.get(`${kind}:${holder}`)
    if (already) {
      already.id = holder
      already.code = (row.holderId ? row.holderCode : row.heroCode) ?? already.code
      if (row.holderId) already.forms.push(row.heroId)
      continue
    }
    const hero = { id: row.heroId, code: row.heroCode ?? null, forms: row.holderId ? [row.heroId] : [] }
    placed.set(`${kind}:${holder}`, hero)
    group.heroes.push(hero)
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
