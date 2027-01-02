import type {
  CommunityProfile,
  PageSlice,
  ProfileContent,
  ProfileKind,
  ChannelSuggestion,
  PageClaim,
  PageManager,
  PageHandover,
  PageLive,
  CommunityReport,
  PersonRoleFilter,
  SuggestedChannel,
  TeamAffiliation,
} from "@aov/community-contracts"
import { communityRequest } from "@/app/auth/session"

/** An answer to a suggested channel: `replace` takes the channel before away, `page` is the one to make. */
export interface ChannelAnswer {
  approve: boolean
  resolution: string
  replace?: boolean
  page?: { name: string; code: string; country: string | null }
}

const pages = ["community-pages"] as const
const directory = [...pages, "directory"] as const
/**
 * Every cache key of the community pages. A save invalidates `all`, which also refreshes the directory, kept under it;
 * most keys name whose session read them, since an editor sees unpublished pages that a reader does not.
 */
export const pageKeys = {
  all: pages,
  /** One page, read by an editor (`actorKey`) or as the public site shows it (`"public"`). */
  page: (actorKey: string, id: string | null | undefined) => [...pages, actorKey, id] as const,
  members: (pageId: string) => [...pages, pageId, "members"] as const,
  handover: (pageId: string) => [...pages, pageId, "handover"] as const,
  teams: (actorKey: string, pageId: string) => [...pages, actorKey, pageId, "teams"] as const,
  /** The team pages an organization owns. */
  ownedTeams: (actorKey: string, organizationId: string) =>
    [...pages, actorKey, organizationId, "owned-teams"] as const,
  claims: (actorKey: string) => [...pages, actorKey, "claims"] as const,
  reports: (actorKey: string) => [...pages, actorKey, "reports"] as const,
  channelSuggestions: (actorKey: string) => [...pages, actorKey, "channel-suggestions"] as const,
  /** What the channel of a suggestion is; the same whoever asks. */
  suggestedChannel: (id: string) => ["suggested-channel", id] as const,
  picker: (actorKey: string, search: string) => [...pages, actorKey, "picker", search] as const,
  referencePicker: (actorKey: string, kind: ProfileKind | "", search: string) =>
    [...pages, actorKey, "reference-picker", kind, search] as const,
  rosterPicker: (actorKey: string, group: string, search: string, teamPageId: string | undefined) =>
    [...pages, actorKey, "roster-picker", group, search, teamPageId] as const,
  directory: {
    all: directory,
    count: (actorKey: string, kind: ProfileKind) => [...directory, actorKey, "count", kind] as const,
    profilesOf: (actorKey: string, kind: ProfileKind, ids: readonly string[]) =>
      [...directory, actorKey, "profiles-of", kind, ids] as const,
    /** Every page of a kind that has few of them: the organizations or the circuits. */
    competitionPages: (actorKey: string, kind: ProfileKind) => [...directory, actorKey, "every", kind] as const,
    competitionPageStats: (actorKey: string) => [...directory, actorKey, "competition-page-stats"] as const,
    people: (actorKey: string, filters: object) => [...directory, actorKey, "people", filters] as const,
    playerFacets: (actorKey: string, filters: object) => [...directory, actorKey, "player-facets", filters] as const,
    teams: (actorKey: string, filters: object) => [...directory, actorKey, "teams", filters] as const,
    teamFacets: (actorKey: string, search: string) => [...directory, actorKey, "team-facets", search] as const,
    standing: (actorKey: string, kind: "teams" | "players", id: string) =>
      [...directory, actorKey, "standing", kind, id] as const,
  },
}
export const publicSite = import.meta.env?.VITE_STREAM_URL || "http://localhost:5174"
const send = <T>(path: string, method: string, body?: unknown) =>
  communityRequest<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })
export const pageApi = {
  readPublic: (id: string) => communityRequest<CommunityProfile>(`/pages/${id}`),
  /** Pages for a picker: an exact name, then those tied to `relatedPageId`, then whoever was active last. */
  list: (kind: ProfileKind | "", q: string, page = 0, personRole?: PersonRoleFilter, relatedPageId?: string) =>
    communityRequest<PageSlice<CommunityProfile>>(
      `/admin/pages?${new URLSearchParams({ ...(kind ? { kind } : {}), ...(personRole ? { personRole } : {}), ...(relatedPageId ? { relatedPageId } : {}), q, sort: "ACTIVE", page: String(page), size: "24" })}`,
    ),
  read: (id: string) => communityRequest<CommunityProfile>(`/admin/pages/${id}`),
  /** Team pages that name this organization as their owner, by name. */
  ownedTeams: (organizationId: string, page = 0) =>
    communityRequest<PageSlice<CommunityProfile>>(
      `/admin/pages?${new URLSearchParams({ kind: "TEAM", organizationId, sort: "NAME", page: String(page), size: "24" })}`,
    ),
  teams: (id: string) => communityRequest<TeamAffiliation[]>(`/admin/pages/${id}/teams`),
  /** `allowSameName` confirms a namesake after the server named players of the same country (spec 04). */
  create: (kind: ProfileKind, code: string, content: ProfileContent, entityId?: string, allowSameName = false) =>
    send<CommunityProfile>(allowSameName ? "/admin/pages?allowSameName=true" : "/admin/pages", "POST", {
      kind,
      code,
      content,
      entityId,
    }),
  save: (entry: CommunityProfile, content: ProfileContent) =>
    send<CommunityProfile>(`/admin/pages/${entry.id}`, "PUT", { version: entry.version, content }),
  publish: (entry: CommunityProfile, publish: boolean) =>
    send<CommunityProfile>(`/admin/pages/${entry.id}/${publish ? "publish" : "withdraw"}`, "POST", {
      version: entry.version,
    }),
  /** Only never-published drafts without representatives or activity can be deleted. */
  remove: (entry: CommunityProfile) =>
    send<void>(`/admin/pages/${entry.id}/delete`, "POST", { version: entry.version }),
  /** Requests for a page not yet decided. */
  claims: (size: number) => communityRequest<PageSlice<PageClaim>>(`/admin/page-claims?size=${size}`),
  decide: (entry: PageClaim, approve: boolean, resolution: string) =>
    send<PageClaim>(`/admin/page-claims/${entry.id}/decision`, "POST", { version: entry.version, approve, resolution }),
  /** YouTube channels readers suggested, for a page or for a person without one, not yet answered. */
  channelSuggestions: (size: number) =>
    communityRequest<PageSlice<ChannelSuggestion>>(`/admin/channel-suggestions?size=${size}`),
  suggestedChannel: (id: string) => communityRequest<SuggestedChannel>(`/admin/channel-suggestions/${id}/channel`),
  /** Puts the channel on the page, makes the page of a nominated person, or refuses with words the sender reads. */
  answerChannel: (id: string, answer: ChannelAnswer) =>
    send<ChannelSuggestion>(`/admin/channel-suggestions/${id}/decision`, "POST", answer),
  members: (id: string) => communityRequest<PageManager[]>(`/me/pages/${id}/members`),
  revoke: (id: string, memberId: string) => send<void>(`/me/pages/${id}/members/${memberId}/revoke`, "POST"),
  handover: (id: string) => communityRequest<PageHandover>(`/admin/pages/${id}/handover`),
  issueHandover: (id: string) => send<{ token: string; expiresAt: string }>(`/admin/pages/${id}/handover`, "POST"),
  cancelHandover: (id: string) => send<void>(`/admin/pages/${id}/handover/cancel`, "POST"),
  /** Announces or updates a live broadcast; followers hear about it once when it starts. */
  startLive: (id: string, url: string, title: string) =>
    send<PageLive>(`/admin/pages/${id}/live`, "PUT", { url, title }),
  endLive: (id: string) => send<void>(`/admin/pages/${id}/live/end`, "POST"),
  /** Reports not yet answered, the oldest first. */
  reports: (size: number) => communityRequest<PageSlice<CommunityReport>>(`/admin/community-reports?size=${size}`),
  /** Settles a report; `hide` also takes the reported post or comment off the site. */
  resolve: (id: string, resolution: string, hide: boolean) =>
    send<void>(`/admin/community-reports/${id}/resolve`, "POST", { resolution, hide }),
}

/** `conflict` replaces the default stale-version message for actions whose conflicts have other causes. */
export function pageError(error: unknown, conflict?: string): string {
  const code = (error as { code?: string })?.code
  if (code === "PAGE_CONFLICT") return conflict ?? "Hồ sơ vừa thay đổi. Hãy tải lại để xem bản mới trước khi lưu."
  if (code === "PAGE_ACTION_FORBIDDEN") return "Bạn chưa có quyền thực hiện thao tác này trên trang."
  if (code === "PAGE_NOT_FOUND") return "Không tìm thấy hồ sơ hoặc nội dung chưa được xuất bản."
  if (code === "DUPLICATE_RECORD") return "Mã hoặc hồ sơ liên kết đã tồn tại. Hãy kiểm tra lại danh sách."
  if (code === "PAGE_INVALID_CONTENT")
    return "Kiểm tra thông tin bắt buộc, đường dẫn nguồn, giải và hồ sơ được liên kết, tổ chức chủ quản và quyền đại diện. Yêu cầu phải do người khác xét duyệt."
  return "Chưa hoàn tất thao tác. Hãy kiểm tra kết nối và thử lại."
}
