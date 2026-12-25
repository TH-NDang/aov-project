import type { HeroRankingReading } from "@aov/ui/lib/hero-ranking"
import {
  type Asset,
  type AssetDetail,
  type Cause,
  type Content,
  type HeroNotes,
  type HeroRow,
  type MediaRole,
  type PageSlice,
  type Preview,
  type Region,
  type Revision,
  type Ruleset,
  type Section,
  type Trait,
  SECTIONS,
} from "@/lib/hero-types"
import { isUploadableImage } from "@/lib/image-types"
import type { SkillTextDraft, SkillTextView } from "@/lib/skill-text"
import type { components } from "@/features/publishing/generated/hero-api"
export type Request = <T>(path: string, init?: RequestInit) => Promise<T>

/** Where to send the bytes of one upload: a presigned address that stays valid until `expiresAt`. */
export interface UploadTicket {
  uploadId: string
  assetId: string
  method: string
  uploadUrl: string
  headers: Record<string, string>
  expiresAt: string
}

export type HeroPublishReadiness = Omit<components["schemas"]["HeroPublishReadiness"], "revisions"> & {
  revisions: Revision[]
}
export type HeroForms = components["schemas"]["HeroForms"]
export type ReplaceHeroForms = components["schemas"]["ReplaceHeroForms"]

const sectionKeys = {
  PROFILE: "profile",
  OVERVIEW_RATINGS: "overviewRatings",
  COMBAT_STATS: "combatStats",
  SKILLS: "skills",
  SKINS: "skins",
  MEDIA_BINDINGS: "mediaBindings",
} as const
type WirePreview = {
  revision: Omit<Revision, "sections"> & { sections: Record<string, string> }
  content: Record<string, unknown>
}
export type HeroComparison = Omit<components["schemas"]["HeroComparison"], "from" | "to"> & {
  from: Revision | null
  to: Revision
}
export interface HeroDraftChangeSet {
  source: Revision | null
  startedAt: string
  before: Partial<Record<Section, unknown>>
  after: Partial<Record<Section, unknown>>
}
const contentFromWire = (content: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(sectionKeys).map(([key, wire]) => [key, content[wire] ?? content[key]]),
  ) as HeroDraftChangeSet["before"]
type Maybe = string | null | undefined

/**
 * Every query key of hero publishing. Reads and invalidations build their keys here; a key without its last parts is
 * the prefix that refreshes all of them.
 */
export const publishingKeys = {
  heroes: ["publishing-heroes"] as const,
  /** Under the heroes' key, so saving or publishing a hero refreshes it with the other lists. */
  publishReadiness: ["publishing-heroes", "publish-readiness"] as const,
  heroWarnings: ["publishing-heroes", "warnings"] as const,
  heroByCode: (code: string) => ["publishing-hero-code", code] as const,
  allRevisions: ["publishing-revisions"] as const,
  revisions: (heroId: string) => ["publishing-revisions", heroId] as const,
  allPreviews: ["publishing-preview"] as const,
  previews: (heroId: string) => ["publishing-preview", heroId] as const,
  preview: (heroId: string, revisionId: string) => ["publishing-preview", heroId, revisionId] as const,
  allComparisons: ["hero-comparison"] as const,
  comparisons: (heroId: string) => ["hero-comparison", heroId] as const,
  comparison: (heroId: string, revisionId: string, version: number, sourceId: Maybe) =>
    ["hero-comparison", heroId, revisionId, version, sourceId] as const,
  draftChanges: (heroId: string) => ["hero-draft-changes", heroId] as const,
  draftChange: (heroId: string, revisionId: Maybe, version: number | undefined) =>
    ["hero-draft-changes", heroId, revisionId, version] as const,
  allPatchChanges: ["patch-changes"] as const,
  patchChanges: (variantId: Maybe, locale: string) => ["patch-changes", variantId, locale] as const,
  overview: ["publication-overview"] as const,
  rulesets: ["publishing-rulesets"] as const,
  regions: ["publishing-regions"] as const,
  allAuthoringSeasons: ["authoring-seasons"] as const,
  authoringSeasons: (regionId: Maybe) => ["authoring-seasons", regionId] as const,
  allAuthoringContexts: ["authoring-contexts"] as const,
  authoringContexts: (regionId: Maybe, seasonId: Maybe) => ["authoring-contexts", regionId, seasonId] as const,
  allRankedSeasons: ["ranked-seasons"] as const,
  rankedSeasons: (region: Maybe) => ["ranked-seasons", region] as const,
  uploadSessions: ["hero-upload-sessions"] as const,
  allImportJobs: ["hero-import-jobs"] as const,
  importJobs: (issuer: Maybe, subject: Maybe) => ["hero-import-jobs", issuer, subject] as const,
  importFields: ["hero-import-fields"] as const,
  importRelationFields: ["hero-import-relation-fields"] as const,
  baselineContexts: ["baseline-contexts"] as const,
  allBaselineMigrations: ["baseline-migration"] as const,
  baselineMigration: (contextId: Maybe) => ["baseline-migration", contextId] as const,
  heroStatRules: ["hero-stat-rules"] as const,
  allForms: ["hero-forms"] as const,
  forms: (heroId: string) => ["hero-forms", heroId] as const,
  formCandidates: (code: string) => ["hero-form-candidates", code] as const,
  patchViews: (heroId: string) => ["hero-patch-view", heroId] as const,
  /** Every skill-text report of a hero, refreshed when a revision is saved or published. */
  skillTexts: (heroId: string) => ["hero-skill-text", heroId] as const,
  skillText: (heroId: string, revisionId: Maybe) => ["hero-skill-text", heroId, revisionId] as const,
  patchView: (heroId: string, variantId: Maybe, anchorRevisionId: Maybe) =>
    ["hero-patch-view", heroId, variantId, anchorRevisionId] as const,
  allStatSamples: ["hero-stat-samples"] as const,
  statSamples: (variantId: Maybe) => ["hero-stat-samples", variantId] as const,
  skillImages: (heroId: Maybe) => ["hero-skill-images", heroId] as const,
  rankingReading: (heroId: Maybe) => ["hero-ranking-reading", heroId] as const,
  gallery: (heroId: string) => ["hero-gallery", heroId] as const,
  galleryView: (heroId: string, locale: string, reload: string) => ["hero-gallery", heroId, locale, reload] as const,
  /** The hero's memorable moments (ADR-044), read and changed at once like the gallery. */
  moments: (heroId: string) => ["hero-moments", heroId] as const,
  /** The hero's patch changes as the Wiki reads them, for the releases and reworks its History section adds. */
  wikiChanges: (heroId: string, locale: string) => ["hero-wiki-changes", heroId, locale] as const,
  captureHeroCode: (heroId: string) => ["patch-capture-hero-codes", heroId] as const,
  captures: (patchCode: string, heroCode: Maybe) => ["patch-captures", patchCode, heroCode] as const,
  shopCaptures: (heroCode: Maybe) => ["shop-captures", heroCode] as const,
  captureSets: ["patch-capture-sets"] as const,
  shop: (heroId: string, region: string) => ["hero-shop", heroId, region] as const,
  /** The hero's shop in every market: a price saved in one shows beside the others. */
  shops: (heroId: string) => ["hero-shop", heroId] as const,
  /** When the hero and each of its skins came out in a market (ADR-053). */
  releases: (heroId: string, region: string) => ["hero-releases", heroId, region] as const,
  marketReleases: (region: string) => ["hero-releases", "market", region] as const,
  /** The start of every release read, hero and market alike, for one invalidation after a change. */
  allReleases: ["hero-releases"] as const,
  /** The lines of the hero's skin panels in a market (ADR-064). */
  skinFeatures: (heroId: string, region: string) => ["skin-features", heroId, region] as const,
  additionalNotes: (variantId: string, locale: string) => ["patch-additional-notes", variantId, locale] as const,
  patchSources: (variantId: string) => ["patch-sources", variantId] as const,
  /** The sources of every patch, for a change that can touch several. */
  allPatchSources: ["patch-sources"] as const,
  sourceCoverage: ["source-coverage"] as const,
  sourceCoverageSets: ["source-coverage", "sets"] as const,
  sourceCoveragePatch: (patchCode: string) => ["source-coverage", "patch", patchCode] as const,
}
/** Translate the API's camelCase section keys at the boundary, keeping editor keys internal. */
function previewFromApi(value: WirePreview): Preview {
  return {
    revision: {
      ...value.revision,
      sections: Object.fromEntries(
        Object.entries(sectionKeys).map(([key, wire]) => [
          key,
          value.revision.sections[wire] ?? value.revision.sections[key],
        ]),
      ) as Revision["sections"],
    },
    content: Object.fromEntries(
      Object.entries(sectionKeys).map(([key, wire]) => [key, value.content[wire] ?? value.content[key] ?? null]),
    ) as unknown as Content,
  }
}

/** `NOT_RELEASED` says the market never got the hero, unlike `NOT_OPEN`, which only stops selling it (ADR-072). */
export type HeroAvailability = "ON_SALE" | "NOT_OPEN" | "COMING_SOON" | "NOT_RELEASED" | "UNKNOWN"
/** `NOT_RELEASED` says the market never got the skin; `UNKNOWN` says it has the skin, however it is obtained. */
export type SkinMethod = "VOUCHER" | "EVENT" | "NOT_OPEN" | "OTHER" | "NOT_RELEASED" | "UNKNOWN"
export interface HeroShopPrice {
  availability: HeroAvailability
  goldPrice: number | null
  voucherPrice: number | null
  capturedOn: string | null
  needsReview: boolean
  note: string | null
  /** The page the step was read from; none for a step read in the game. */
  sourceUrl: string | null
}
export interface SkinAcquisition {
  skinKey: string
  method: SkinMethod
  voucherPrice: number | null
  eventName: string | null
  capturedOn: string | null
  needsReview: boolean
  note: string | null
  sourceUrl: string | null
}
export interface HeroShop {
  region: string
  at: string
  price: HeroShopPrice | null
  skins: SkinAcquisition[]
  /** What the hero costs in the other markets today, those with a recorded price only. */
  otherMarkets: { region: string; price: HeroShopPrice }[]
  /** Every dated step, newest first. */
  priceHistory: HeroShopPrice[]
  skinHistory: SkinAcquisition[]
}

/** How much of a release date is known; a month or a year is stored as its first day (ADR-053). */
export type ReleasePrecision = "DAY" | "MONTH" | "YEAR"
/**
 * What a source of a release date is: the market's own patch notes, another official post or an official video can
 * carry the date; a cross-check (another market, a fan wiki) is only kept to compare (ADR-053).
 */
export type ReleaseSourceKind = "PATCH_NOTE" | "OFFICIAL_POST" | "OFFICIAL_VIDEO" | "CROSS_CHECK" | "OTHER"
/** A place a release date was read, with a short note of what it shows. */
export interface ReleaseSource {
  kind: ReleaseSourceKind
  url: string
  note?: string | null
}
/** When the hero (no skin key) or one of its skins came out in a market. */
export interface ReleaseDate {
  heroId: string
  skinKey?: string | null
  releasedOn: string
  datePrecision: ReleasePrecision
  /** The source the date rests on first, then those that only confirm or contradict it. */
  sources: ReleaseSource[]
  note?: string | null
  /** When an editor checked it against its sources; none while it waits for review. */
  reviewedAt?: string | null
  version: number
  updatedAt: string
}
export interface HeroReleases {
  region: string
  hero?: ReleaseDate | null
  skins: ReleaseDate[]
}
/** Every recorded release of a market, for the review list. */
export interface MarketReleases {
  region: string
  items: ReleaseDate[]
}
/** The glyph in front of a line of a skin's panel in the game, as the backend names it (ADR-064). */
export type SkinFeatureKindCode =
  | "SKILL"
  | "SOUND"
  | "VOICE"
  | "SCENE"
  | "RECALL"
  | "FRAME"
  | "SPARKLE"
  | "DANCER"
  | "MASKS"
  | "LOOK"
  | "STAR"
  | "SHADES"
  | "BURST"
  | "POSE"
  | "WINGS"
  | "MONSTER"
/** One line of a skin's panel; a line without a kind is a heading the game writes without a glyph. */
export interface SkinFeatureLine {
  kind?: SkinFeatureKindCode | null
  text: string
  /** The words another market's game shows, when the Wiki translated the line itself; empty for the game's own words. */
  translatedFrom?: string | null
}
/** The lines recorded for one skin in a market, none when the game shows no panel for it, with the version to send back. */
export interface SkinFeatures {
  heroId: string
  skinKey: string
  lines: SkinFeatureLine[]
  /** The Wiki says above the lines that the skin has almost no effects. */
  almostNone?: boolean
  version: number
  updatedAt: string
}
export interface HeroSkinFeatures {
  region: string
  skins: SkinFeatures[]
}
export interface SaveReleaseDate {
  releasedOn: string
  datePrecision: ReleasePrecision
  sources: ReleaseSource[]
  note: string | null
  /** Whether the editor checked the date against its sources; it waits for review otherwise. */
  reviewed: boolean
  /** The version read; none for a first date. */
  expectedVersion: number | null
}

/** The hero in the latest confirmed ranked snapshot readers see (ADR-025, ADR-029); `null` parts were not found. */
export type { HeroRankingReading }

type AssetResponse = Omit<AssetDetail, "currentUrl" | "width" | "height"> & {
  versions: { id: string; url: string; width?: number | null; height?: number | null }[]
}

const assetDetail = (detail: AssetResponse): AssetDetail => {
  const current = detail.versions.find((version) => version.id === detail.currentVersionId)
  return {
    ...detail,
    provenance: detail.provenance ?? [],
    currentUrl: current?.url ?? null,
    width: current?.width ?? null,
    height: current?.height ?? null,
  }
}

/** A link to the official notes of a patch, shared by every change recorded from them. */
export interface PatchSource {
  url: string
  label: string
  /** BCP 47 tag of the page's language, when the editor gave one. */
  locale: string | null
  /** Code of the market that published the page, when the editor gave one. */
  region?: string | null
}

const releasePath = (heroId: string, skinKey: string | null) =>
  `/admin/heroes/${heroId}/releases/${skinKey ? `skins/${encodeURIComponent(skinKey)}` : "hero"}`

export function createPublishingApi(request: Request) {
  const send = <T>(path: string, method: string, value?: unknown) =>
    request<T>(path, { method, body: value === undefined ? undefined : JSON.stringify(value) })
  return {
    heroes: (page = 0, { q = "" }: { q?: string } = {}, signal?: AbortSignal) => {
      const params = new URLSearchParams({ page: String(page), size: "20" })
      if (q.trim()) params.set("q", q.trim())
      return request<PageSlice<HeroRow>>(`/admin/heroes?${params}`, signal ? { signal } : undefined)
    },
    /** The heroes with a warning left from their import that nobody has checked. */
    heroesWithWarnings: async (signal?: AbortSignal) => {
      const found = new Set<string>()
      for (let page = 0; ; page++) {
        const slice = await request<PageSlice<HeroRow>>(
          `/admin/heroes?page=${page}&size=100&hasWarnings=true`,
          signal ? { signal } : undefined,
        )
        for (const { id } of slice.items) found.add(id)
        if (!slice.items.length || (page + 1) * slice.size >= slice.totalElements) return found
      }
    },
    publishReadiness: (signal?: AbortSignal) =>
      request<HeroPublishReadiness[]>("/admin/heroes/publish-readiness", signal ? { signal } : undefined),
    forms: (heroId: string) => request<HeroForms>(`/admin/heroes/${heroId}/forms`),
    patchSources: (variantId: string, signal?: AbortSignal) =>
      request<PatchSource[]>(`/admin/patch-variants/${variantId}/sources`, signal ? { signal } : undefined),
    savePatchSources: (variantId: string, sources: PatchSource[]) =>
      send<PatchSource[]>(`/admin/patch-variants/${variantId}/sources`, "PUT", { sources }),
    /** Sets or clears the day the game's test server opened the patch (ADR-052). */
    savePatchTestServer: (variantId: string, openedOn: string | null) =>
      send<void>(`/admin/patch-variants/${variantId}/test-server`, "PUT", { openedOn }),
    replaceForms: (heroId: string, value: ReplaceHeroForms) =>
      send<HeroForms>(`/admin/heroes/${heroId}/forms`, "PUT", value),
    shop: (heroId: string, region: string) => request<HeroShop>(`/admin/heroes/${heroId}/shop?region=${region}`),
    saveShopPrice: (heroId: string, region: string, value: HeroShopPrice) =>
      send<HeroShopPrice>(`/admin/heroes/${heroId}/shop?region=${region}`, "PUT", value),
    saveSkinAcquisition: (heroId: string, skinKey: string, region: string, value: Omit<SkinAcquisition, "skinKey">) =>
      send<SkinAcquisition>(
        `/admin/heroes/${heroId}/shop/skins/${encodeURIComponent(skinKey)}?region=${region}`,
        "PUT",
        value,
      ),
    releases: (heroId: string, region: string) =>
      request<HeroReleases>(`/admin/heroes/${heroId}/releases?region=${region}`),
    /** Saves when the hero came out, or one of its skins when a skin key is given. */
    saveRelease: (heroId: string, skinKey: string | null, region: string, value: SaveReleaseDate) =>
      send<ReleaseDate>(`${releasePath(heroId, skinKey)}?region=${region}`, "PUT", value),
    marketReleases: (region: string, signal?: AbortSignal) =>
      request<MarketReleases>(`/admin/hero-releases?region=${region}`, signal ? { signal } : undefined),
    /** Marks a release checked against its sources, or sends it back to wait for review. */
    reviewRelease: (
      heroId: string,
      skinKey: string | null,
      region: string,
      reviewed: boolean,
      expectedVersion: number,
    ) =>
      send<ReleaseDate>(`${releasePath(heroId, skinKey)}/review?region=${region}`, "PUT", {
        reviewed,
        expectedVersion,
      }),
    deleteRelease: (heroId: string, skinKey: string | null, region: string, expectedVersion: number) =>
      send<void>(`${releasePath(heroId, skinKey)}?region=${region}&expectedVersion=${expectedVersion}`, "DELETE"),
    skinFeatures: (heroId: string, region: string) =>
      request<HeroSkinFeatures>(`/admin/heroes/${heroId}/skin-features?region=${region}`),
    /** Replaces every line of a skin's panel, or records that it has none; a first list sends no version. */
    saveSkinFeatures: (
      heroId: string,
      skinKey: string,
      region: string,
      lines: SkinFeatureLine[],
      almostNone: boolean,
      expectedVersion: number | null,
    ) =>
      send<SkinFeatures>(
        `/admin/heroes/${heroId}/skin-features/${encodeURIComponent(skinKey)}?region=${region}`,
        "PUT",
        { lines, almostNone, expectedVersion },
      ),
    deleteSkinFeatures: (heroId: string, skinKey: string, region: string, expectedVersion: number) =>
      send<void>(
        `/admin/heroes/${heroId}/skin-features/${encodeURIComponent(skinKey)}?region=${region}&expectedVersion=${expectedVersion}`,
        "DELETE",
      ),
    deleteShopPrice: (heroId: string, region: string, capturedOn: string) =>
      send<void>(`/admin/heroes/${heroId}/shop/prices/${capturedOn}?region=${region}`, "DELETE"),
    deleteSkinAcquisition: (heroId: string, skinKey: string, region: string, capturedOn: string) =>
      send<void>(
        `/admin/heroes/${heroId}/shop/skins/${encodeURIComponent(skinKey)}/${capturedOn}?region=${region}`,
        "DELETE",
      ),
    /** The ranked figures readers see for the hero, the basis of the notes' machine draft. */
    ranking: (heroId: string, region = "VN") =>
      request<HeroRankingReading>(`/heroes/${heroId}/ranking?region=${encodeURIComponent(region)}`),
    /** Replaces the confirmed traits of a draft; the rest of its skills stay as saved (ADR-029). */
    saveTraits: (revision: Revision, traits: Trait[], changeNote: string) =>
      send<Revision>(`/admin/heroes/${revision.heroId}/drafts/${revision.id}/traits`, "PUT", {
        expectedDraftVersion: revision.version,
        traits,
        changeNote,
      }),
    /** Takes collected image options off a draft; saving a section always keeps them, main images included. */
    removeImages: (
      revision: Revision,
      images: { skinKey?: string | null; role: MediaRole; assetId: string }[],
      changeNote: string,
    ) =>
      send<Revision>(`/admin/heroes/${revision.heroId}/drafts/${revision.id}/image-removals`, "POST", {
        expectedDraftVersion: revision.version,
        images,
        changeNote,
      }),
    /** Replaces the notes of one language of a draft's profile; blank text clears a note. */
    saveNotes: (revision: Revision, locale: string, notes: HeroNotes, changeNote: string) =>
      send<Revision>(`/admin/heroes/${revision.heroId}/drafts/${revision.id}/notes`, "PUT", {
        expectedDraftVersion: revision.version,
        locale,
        strengths: notes.strengths ?? null,
        weaknesses: notes.weaknesses ?? null,
        counterTips: notes.counterTips ?? null,
        changeNote,
      }),
    revisions: (heroId: string) => request<Revision[]>(`/admin/heroes/${heroId}/revisions`),
    read: async (heroId: string, revisionId: string) =>
      previewFromApi(await request<WirePreview>(`/admin/heroes/${heroId}/revisions/${revisionId}`)),
    comparison: (heroId: string, revisionId: string, fromRevisionId?: string) =>
      request<HeroComparison>(
        `/admin/heroes/${heroId}/revisions/${revisionId}/comparison${fromRevisionId ? `?fromRevisionId=${encodeURIComponent(fromRevisionId)}` : ""}`,
      ),
    draftChanges: async (heroId: string, revisionId: string): Promise<HeroDraftChangeSet> => {
      const changes = await request<
        Omit<HeroDraftChangeSet, "before" | "after"> & {
          before: Record<string, unknown>
          after: Record<string, unknown>
        }
      >(`/admin/heroes/${heroId}/revisions/${revisionId}/draft-changes`)
      return { ...changes, before: contentFromWire(changes.before), after: contentFromWire(changes.after) }
    },
    rulesets: () => request<Ruleset[]>("/admin/rulesets"),
    regions: () => request<Region[]>("/regions"),
    create: (code: string, name: string, locale: string, rulesetId: string, contextId: string) =>
      send<Revision>("/admin/heroes", "POST", { code, name, initialLocale: locale, rulesetId, contextId }),
    fork: (revision: Revision, cause: Cause, effectiveFromPatchVariantId: string | null) =>
      send<Revision>(`/admin/heroes/${revision.heroId}/drafts`, "POST", {
        rulesetId: revision.rulesetId,
        sourceRevisionId: revision.id,
        cause,
        effectiveFromPatchVariantId,
      }),
    save: (revision: Revision, section: Section, content: NonNullable<Content[Section]>, changeNote: string) =>
      send<Revision>(
        `/admin/heroes/${revision.heroId}/drafts/${revision.id}/${SECTIONS.find((s) => s[0] === section)![1]}`,
        "PUT",
        { expectedDraftVersion: revision.version, ...content, changeNote },
      ),
    /** The later patches whose recorded numbers a published revision's skill text misses (ADR-016). */
    skillText: (heroId: string, revisionId: string) =>
      request<SkillTextView>(`/admin/heroes/${heroId}/revisions/${revisionId}/skill-text`),
    /** A game-patch draft of the revision at a later patch, with the recorded numbers written into its skills. */
    skillTextDraft: (revision: Revision, patchVariantId: string, changeNote?: string) =>
      send<SkillTextDraft>(`/admin/heroes/${revision.heroId}/revisions/${revision.id}/skill-text/draft`, "POST", {
        patchVariantId,
        ...(changeNote ? { changeNote } : {}),
      }),
    publish: (revision: Revision, changeNote: string) =>
      send<Revision>(`/admin/heroes/${revision.heroId}/drafts/${revision.id}/publish`, "POST", {
        expectedVersion: revision.version,
        changeNote,
      }),
    discard: (revision: Revision) =>
      send<Revision>(`/admin/heroes/${revision.heroId}/drafts/${revision.id}/discard`, "POST", {
        expectedVersion: revision.version,
      }),
    assets: (semanticType: string, page = 0) =>
      request<PageSlice<Asset>>(`/admin/media/assets?semanticType=${semanticType}&page=${page}&size=20`),
    asset: async (id: string) => assetDetail(await request<AssetResponse>(`/admin/media/assets/${id}`)),
    /** Leaves out ids the backend does not know. Screens of images read through `createAssetLoader`. */
    assetsById: async (ids: readonly string[]) => {
      const { items } = await request<{ items: AssetResponse[] }>(`/admin/media/assets/batch?ids=${ids.join(",")}`)
      return items.map(assetDetail)
    },
    send,
  }
}

/** The storage upload intentionally uses a separate fetch without API authorization. */
export async function uploadHeroImage(
  request: Request,
  file: File,
  semanticType: string,
  source: import("@aov/ui/lib/media-credit").MediaSourceInput,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  if (!isUploadableImage(file)) throw new Error("Chọn ảnh PNG, JPEG hoặc WebP tối đa 25 MB.")
  const api = createPublishingApi(request)
  const asset = await api.send<{ id: string }>("/admin/media/assets", "POST", { semanticType, source })
  const ticket = await api.send<UploadTicket>(`/admin/media/assets/${asset.id}/version-uploads`, "POST", {
    source,
    fileName: file.name,
    contentType: file.type,
    sizeBytes: file.size,
  })
  const response = await fetcher(ticket.uploadUrl, {
    method: ticket.method,
    headers: ticket.headers,
    body: file,
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(120000),
  })
  if (!response.ok) throw new Error("Tải ảnh thất bại. Ảnh chưa được gắn vào tướng.")
  const result = await api.send<{ assetId: string; current: boolean }>(
    `/admin/media/uploads/${ticket.uploadId}/complete`,
    "POST",
  )
  if (!result.current) throw new Error("Phiên bản ảnh chưa được kích hoạt.")
  return result.assetId
}

/** Upgrade bytes on the same asset; Hero section references must remain unchanged. */
export async function upgradeHeroImage(
  request: Request,
  assetId: string,
  file: File,
  fetcher: typeof fetch = fetch,
  source?: import("@aov/ui/lib/media-credit").MediaSourceInput,
): Promise<void> {
  if (!isUploadableImage(file)) throw new Error("Chọn ảnh PNG, JPEG hoặc WebP tối đa 25 MB.")
  const api = createPublishingApi(request)
  const ticket = await api.send<UploadTicket>(`/admin/media/assets/${assetId}/version-uploads`, "POST", {
    source,
    fileName: file.name,
    contentType: file.type,
    sizeBytes: file.size,
  })
  const uploaded = await fetcher(ticket.uploadUrl, {
    method: ticket.method,
    headers: ticket.headers,
    body: file,
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(120000),
  })
  if (!uploaded.ok) throw new Error("Tải phiên bản ảnh chưa thành công.")
  const result = await api.send<{ versionId: string; current: boolean }>(
    `/admin/media/uploads/${ticket.uploadId}/complete`,
    "POST",
  )
  if (!result.current) {
    const asset = await request<{ version: number }>(`/admin/media/assets/${assetId}`)
    await api.send(`/admin/media/assets/${assetId}/versions/${result.versionId}/activate`, "POST", {
      expectedVersion: asset.version,
    })
  }
}
