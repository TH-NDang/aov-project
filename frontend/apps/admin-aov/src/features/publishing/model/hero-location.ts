import { POSITIONS, ROLES, type Position, type Role, type Section } from "@/lib/hero-types"
import type { PublishBlockerKey } from "./publish-rules"

export type HeroContentTab = "overview" | "skills" | "evaluation" | "skins" | "media" | "moments" | "videos"
export type HeroWorkspaceView = "overview" | "translations" | "history"
/** What the address of a hero's page says about it. */
const heroParams = [
  "revision",
  "view",
  "tab",
  "skill",
  "skillLayout",
  "skin",
  "section",
  "translationKey",
  "translationField",
  "locale",
  "readLocale",
  "target",
  "source",
  "compare",
  "diff",
  "changes",
  "atPatch",
  "anchorRevision",
  "fix",
  "ruleset",
] as const
/** What the list beside the hero is narrowed to; it stays while going from hero to hero. */
const listParams = ["list", "q", "role", "position", "hasWarnings"] as const
/** Every hero, those the patch in play changed, those a later patch will change, or those not published yet. */
export const HERO_SCOPES = ["all", "patch", "coming", "editing"] as const
export type HeroScope = (typeof HERO_SCOPES)[number]
const contentTabs: HeroContentTab[] = ["overview", "skills", "evaluation", "skins", "media", "moments", "videos"]
const sections: Section[] = ["PROFILE", "OVERVIEW_RATINGS", "COMBAT_STATS", "SKILLS", "SKINS", "MEDIA_BINDINGS"]
const locales = ["vi-VN", "en-US", "th-TH", "zh-TW", "id-ID"]
const localeValue = (value: string | null, fallback: string) => (value && locales.includes(value) ? value : fallback)

export const heroLocationId = (value: string | null) =>
  value && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(value) ? value : ""

export function readHeroLocation(params: URLSearchParams, translationMode = false, defaultLocale = "vi-VN") {
  const view = params.get("view")
  const tab = params.get("tab")
  const section = params.get("section")
  // The content sections share one page now, so `view=skills` still opens that page on its section.
  const contentView = contentTabs.includes(view as HeroContentTab) ? (view as HeroContentTab) : null
  return {
    // The old by-patch and versions tabs now live in the history view, so their links still land there.
    view: (contentView || view === "translations" || view === "history" || view === "patch" || view === "versions"
      ? contentView
        ? "overview"
        : view === "patch" || view === "versions"
          ? "history"
          : view
      : translationMode
        ? "translations"
        : "overview") as HeroWorkspaceView,
    tab: (contentTabs.includes(tab as HeroContentTab) ? tab : (contentView ?? "overview")) as HeroContentTab,
    section: (sections.includes(section as Section) ? section : "PROFILE") as Section,
    readLocale: localeValue(
      params.get("readLocale") ?? (!translationMode ? params.get("locale") : null),
      defaultLocale,
    ),
    targetLocale: localeValue(params.get("target") ?? (translationMode ? params.get("locale") : null), "en-US"),
    sourceLocale: localeValue(params.get("source"), "vi-VN"),
  }
}

export function patchHeroLocation(params: URLSearchParams, patch: Record<string, string | null | undefined>) {
  const next = new URLSearchParams(params)
  for (const [key, value] of Object.entries(patch)) {
    if (value == null || value === "") next.delete(key)
    else next.set(key, value)
  }
  return next
}

/** The filters of the hero list, as the address holds them. */
export function readHeroListLocation(params: URLSearchParams) {
  const chosen = <T extends string>(key: string, options: Record<T, string>) => {
    const values = (params.get(key) ?? "").split(",")
    return (Object.keys(options) as T[]).filter((option) => values.includes(option))
  }
  return {
    scope: HERO_SCOPES.find((scope) => scope === params.get("list")) ?? ("all" as HeroScope),
    roles: chosen<Role>("role", ROLES),
    positions: chosen<Position>("position", POSITIONS),
    warnings: params.get("hasWarnings") === "true",
  }
}

/** The address of the list alone, narrowed as it is now. */
export function heroListLocation(params: URLSearchParams) {
  const next = new URLSearchParams()
  for (const key of listParams) if (params.has(key)) next.set(key, params.get(key)!)
  const query = next.toString()
  return query ? `/hero?${query}` : "/hero"
}

/** The address of a hero's page, with the part of it and the list beside it that `params` name. */
export function heroPageLocation(heroId: string, params: URLSearchParams) {
  const next = new URLSearchParams()
  for (const key of [...heroParams, ...listParams]) if (params.has(key)) next.set(key, params.get(key)!)
  const query = next.toString()
  return `/hero/${encodeURIComponent(heroId)}${query ? `?${query}` : ""}`
}

const fixTabs: Partial<Record<PublishBlockerKey, HeroContentTab>> = {
  SKILLS: "skills",
  SKINS: "skins",
  MEDIA_BINDINGS: "media",
}

const heroAddress = (heroId: string, values: Record<string, string | null | undefined>) =>
  heroPageLocation(heroId, patchHeroLocation(new URLSearchParams(), values))

/** A hero opened on one of its versions. */
export const heroRevisionLocation = (heroId: string, revisionId?: string) =>
  heroAddress(heroId, { revision: revisionId })

/** Opens a draft on the part a publish blocker points at; the workspace reads `fix` once and drops it. */
export const heroFixLocation = (heroId: string, revisionId: string, key: PublishBlockerKey) =>
  heroAddress(heroId, {
    revision: revisionId,
    view: "overview",
    tab: fixTabs[key],
    section: key === "PATCH" ? null : key,
    fix: key,
  })

/** Opens a hero where the data a missing source image would check is shown: a skill on its own, the rest on the overview. */
export const heroSourceLocation = (
  heroId: string,
  revisionId: string | undefined,
  item: { area: "OVERVIEW" | "STATS" | "SKILL"; skillKey?: string },
) =>
  heroAddress(heroId, {
    revision: revisionId,
    view: "overview",
    tab: item.area === "SKILL" ? "skills" : "overview",
    skill: item.area === "SKILL" ? heroLocationId(item.skillKey ?? null) : "",
  })

/** Keep the working context while dropping identities that belong to the previous hero. */
export function switchHeroLocation(params: URLSearchParams) {
  return patchHeroLocation(params, {
    revision: null,
    compare: null,
    diff: null,
    changes: null,
    skill: null,
    skin: null,
    fix: null,
    translationKey: null,
    translationField: null,
    anchorRevision: null,
  })
}
