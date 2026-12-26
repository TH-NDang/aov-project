import { backendRequest } from "@/app/auth/session"
import type { MediaSourceInput } from "@aov/ui/lib/media-credit"
import { uploadHeroImage, type Request } from "@/lib/api/publishing-api"
import type { PageSlice } from "@/lib/hero-types"
import type { MapContent } from "@aov/ui/lib/battle-map"
import type { ModeItemTier, ModeTranslations } from "@aov/ui/lib/game-mode"

export type ModeGroup = "PVP" | "ENTERTAINMENT"
export type AvailabilityStatus = "ALWAYS_OPEN" | "LIMITED" | "SPECIAL" | "CLOSED" | "LOCKED" | "UNKNOWN"

export interface RuleSection {
  group?: string | null
  title: string
  body?: string | null
  /** The picture the game explains the rule with. */
  imageAssetId?: string | null
}

/** A hero the mode lists; `group` is the side or the list the mode puts the hero in. */
export interface ModeHero {
  heroCode?: string | null
  name: string
  note?: string | null
  group?: string | null
}

/** An entry only the mode has: an item, an enchantment card, an ability. */
export interface ModeItem {
  name: string
  description?: string | null
  iconAssetId?: string | null
  /** The list the entry belongs to, as the game names it; none for the mode's plain items. */
  section?: string | null
  /** The game's own group inside the list. */
  group?: string | null
  tier?: ModeItemTier | null
}

export interface ModeContent {
  name: string
  group: ModeGroup | null
  summary?: string | null
  playersLabel?: string | null
  duration?: { minMinutes?: number | null; maxMinutes?: number | null } | null
  availability?: {
    status: AvailabilityStatus | null
    gameLabel?: string | null
    startsOn?: string | null
    endsOn?: string | null
    observedOn?: string | null
    note?: string | null
  } | null
  artAssetId?: string | null
  guideKind: "NONE" | "AUTO_CHESS"
  rules: RuleSection[]
  heroes: ModeHero[]
  specialItems: ModeItem[]
  sources: { label: string; url?: string | null; observedOn?: string | null }[]
  translations?: ModeTranslations
}

export interface Revision {
  id: string
  revisionNo: number
  state: "DRAFT" | "PUBLISHED" | "DISCARDED"
  version: number
  sourceRevisionId?: string | null
  changeNote?: string | null
  publishedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminImage {
  assetId: string
  versionId: string
  url: string
  width: number
  height: number
}

export interface AdminSummary {
  id: string
  code: string
  name: string
  group: ModeGroup | null
  order?: number | null
  guideKind: "NONE" | "AUTO_CHESS"
  art?: AdminImage | null
  published?: Revision | null
  draft?: Revision | null
  guide?: { published?: Revision | null; draft?: Revision | null } | null
  map?: { published?: Revision | null; draft?: Revision | null } | null
}

/** One version of a mode, its guide or its map: what it says, what it still lacks and the pictures it names. */
export interface Versioned<C> {
  revision: Revision
  hasPublished: boolean
  content: C
  missingFields: string[]
  images: Record<string, AdminImage>
}

export interface AdminMode extends Versioned<ModeContent> {
  id: string
  code: string
}

export interface TraitTier {
  count: number
  effect: string
}

export interface GuideContent {
  edition?: string | null
  observedOn?: string | null
  summary?: string | null
  rules: RuleSection[]
  traits: {
    code: string
    kind: "FACTION" | "CLASS"
    name: string
    description?: string | null
    iconAssetId?: string | null
    tiers: TraitTier[]
    note?: string | null
  }[]
  units: {
    code: string
    name: string
    cost: number
    traitCodes: string[]
    portraitAssetId?: string | null
    heroCode?: string | null
    skill?: {
      name?: string | null
      description?: string | null
      iconAssetId?: string | null
      valueLabel?: string | null
      values: string[]
    } | null
    stats?: { health: number[]; physicalAttack: number[]; armor: number[]; magicResistance: number[] } | null
    complete: boolean
    note?: string | null
  }[]
  itemGroups: { code: string; name: string; slotCount?: number | null; iconAssetId?: string | null }[]
  items: {
    code: string
    name: string
    effect?: string | null
    groupCode?: string | null
    slot?: number | null
    iconAssetId?: string | null
  }[]
  blessings: {
    code: string
    tier: "NORMAL" | "EPIC" | "LEGENDARY"
    name: string
    description?: string | null
    iconAssetId?: string | null
  }[]
  quests: { code: string; task: string; reward?: string | null }[]
  lineups: GuideLineup[]
  sources: { label: string; url?: string | null; observedOn?: string | null }[]
  translations?: ModeTranslations
}

export interface GuideLineup {
  id?: string | null
  code: string
  name: string
  tier?: "S" | "A" | "B" | "C" | null
  difficulty?: "EASY" | "MEDIUM" | "HARD" | null
  summary?: string | null
  units: {
    unitCode: string
    carry: boolean
    row?: "FRONT" | "MIDDLE" | "BACK" | null
    /** Column 1–7 on the three-by-seven board, with a row. */
    column?: number | null
    itemCodes: string[]
  }[]
  emblems: string[]
  blessingCodes: string[]
  notes?: string | null
  /** Early and mid game boards; the lineup's own units are its late game. */
  stages?: { stage: "EARLY" | "MID"; unitCodes: string[]; note?: string | null }[]
  /** Items to build first, in order. */
  priorityItemCodes?: string[]
}

export interface AdminGuide extends Versioned<GuideContent> {
  modeId: string
  modeCode: string
}

/** The battlefield map of a mode, saved and published as a whole like the auto-chess guide. */
export interface AdminMap extends Versioned<MapContent> {
  modeId: string
  modeCode: string
  /** Texts of the draft the game changed since the published map; publishing waits for their new wording. */
  outdatedWordings?: OutdatedWording[]
}

/** A text whose Vietnamese wording was written for what the game said before. */
export interface OutdatedWording {
  path: string
  text: string
  before: string
  wording: string
}

export interface AdminLineup {
  id: string
  name: string
  note?: string | null
  units: GuideLineup["units"]
  emblems: string[]
  status: "VISIBLE" | "HIDDEN"
  hiddenReason?: string | null
  authorSubject: string
  version: number
  likes: number
  createdAt: string
  updatedAt: string
}

export const gameModeKeys = {
  all: ["admin-game-modes"] as const,
  list: ["admin-game-modes", "list"] as const,
  mode: (id: string) => ["admin-game-modes", "mode", id] as const,
  history: (id: string) => ["admin-game-modes", "history", id] as const,
  revision: (id: string, revisionId: string) => ["admin-game-modes", "history", id, revisionId] as const,
  guide: (id: string) => ["admin-game-modes", "guide", id] as const,
  map: (id: string) => ["admin-game-modes", "map", id] as const,
  /** The game icons of the objectives a match records, taken from a mode's map (esports recorder). */
  objectiveArt: (code: string) => ["admin-game-modes", "objective-art", code] as const,
  community: (id: string, status: string) => ["admin-game-modes", "community", id, status] as const,
  communities: (id: string) => ["admin-game-modes", "community", id] as const,
}

/** The steps every versioned part of a mode goes through; the server answers each with the version it leads to. */
export interface RevisionCalls<C, V extends Versioned<C>> {
  createDraft: (changeNote?: string) => Promise<V>
  update: (revisionId: string, expectedVersion: number, content: C, changeNote?: string) => Promise<V>
  publish: (revisionId: string, expectedVersion: number, changeNote?: string) => Promise<V>
  discard: (revisionId: string, expectedVersion: number) => Promise<V>
}

export function createGameModeApi(request: Request = backendRequest) {
  const send = <T>(path: string, method: string, body?: unknown) =>
    request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })
  const base = "/admin/game-modes"
  const revisions = <C, V extends Versioned<C>>(path: string): RevisionCalls<C, V> => ({
    createDraft: (changeNote) => send(`${path}/drafts`, "POST", { changeNote }),
    update: (revisionId, expectedVersion, content, changeNote) =>
      send(`${path}/drafts/${revisionId}`, "PUT", { expectedVersion, content, changeNote }),
    publish: (revisionId, expectedVersion, changeNote) =>
      send(`${path}/drafts/${revisionId}/publish`, "POST", { expectedVersion, changeNote }),
    discard: (revisionId, expectedVersion) => send(`${path}/drafts/${revisionId}/discard`, "POST", { expectedVersion }),
  })
  return {
    list: (signal?: AbortSignal) => request<AdminSummary[]>(base, { signal }),
    create: (body: { code: string; name: string; group: ModeGroup; content?: ModeContent }) =>
      send<AdminMode>(base, "POST", body),
    /** Places the modes of a group in this order, for readers at once. */
    reorder: (ids: string[]) => send<AdminSummary[]>(`${base}/order`, "PUT", { ids }),
    current: (id: string, signal?: AbortSignal) => request<AdminMode>(`${base}/${id}`, { signal }),
    history: (id: string, signal?: AbortSignal) => request<Revision[]>(`${base}/${id}/revisions`, { signal }),
    revision: (id: string, revisionId: string, signal?: AbortSignal) =>
      request<AdminMode>(`${base}/${id}/revisions/${revisionId}`, { signal }),
    modeRevisions: (id: string) => revisions<ModeContent, AdminMode>(`${base}/${id}`),
    guide: (id: string, signal?: AbortSignal) => request<AdminGuide>(`${base}/${id}/auto-chess`, { signal }),
    guideRevisions: (id: string) => revisions<GuideContent, AdminGuide>(`${base}/${id}/auto-chess`),
    /** The first draft of a guide, which may come with its content. */
    startGuide: (id: string, changeNote: string, content?: GuideContent) =>
      send<AdminGuide>(`${base}/${id}/auto-chess/drafts`, "POST", { content, changeNote }),
    map: (id: string, signal?: AbortSignal) => request<AdminMap>(`${base}/${id}/map`, { signal }),
    mapRevisions: (id: string) => revisions<MapContent, AdminMap>(`${base}/${id}/map`),
    startMap: (id: string, changeNote: string, content: MapContent) =>
      send<AdminMap>(`${base}/${id}/map/drafts`, "POST", { content, changeNote }),
    community: (id: string, status: string | null, page: number, signal?: AbortSignal) => {
      const params = new URLSearchParams({ page: String(page), size: "30" })
      if (status) params.set("status", status)
      return request<PageSlice<AdminLineup>>(`${base}/${id}/auto-chess/community-lineups?${params}`, { signal })
    },
    visibility: (id: string, lineupId: string, expectedVersion: number, hidden: boolean, reason?: string) =>
      send<AdminLineup>(`${base}/${id}/auto-chess/community-lineups/${lineupId}/visibility`, "POST", {
        expectedVersion,
        hidden,
        reason,
      }),
  }
}

export const gameModeApi = createGameModeApi()

/** Credit of images taken from the game, as for other game art in the project. */
export const GAME_CREDIT = "Garena / Liên Quân Mobile"

export function uploadModeImage(
  file: File,
  semanticType: "GAME_MODE_ART" | "AUTO_CHESS_ICON" | "MAP_ICON",
  source: MediaSourceInput,
  request: Request = backendRequest,
) {
  return uploadHeroImage(request, file, semanticType, { ownerName: GAME_CREDIT, ...source })
}
