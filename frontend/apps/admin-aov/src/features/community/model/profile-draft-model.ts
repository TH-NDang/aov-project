import {
  isIndividualProfile,
  type CommunityProfile,
  type DocumentView,
  type PlayerContent,
  type ProfileContent,
  type ProfileKind,
  type TeamContent,
} from "@aov/community-contracts"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"

/**
 * A team or a player is kept twice: the page its fans read, and the record its tournaments read. Publishing the page
 * copies the name, short name, country and logo onto the record, so the editor shows one value of each, the record's,
 * and a save writes it to both.
 */
export type ProfileRecord = TeamContent | PlayerContent
/** What only the record holds, whichever of the two kinds it is of. */
export type RecordFields = Partial<Omit<TeamContent, "code" | "name"> & Omit<PlayerContent, "code" | "nickname">>
export type ProfileEdit = { page: Partial<ProfileContent>; record: RecordFields }

const isTeam = (record: ProfileRecord): record is TeamContent => "name" in record

/** The page as the editor shows it: what the tournaments call and draw it by comes from the record. */
export function openedProfile(page: ProfileContent, record?: ProfileRecord): ProfileContent {
  if (!record) return page
  return {
    ...page,
    name: (isTeam(record) ? record.name : record.nickname) || page.name,
    country: record.country || page.country,
    ...(isTeam(record) && {
      shortName: record.shortName || page.shortName,
      avatarUrl: record.logoUrl || page.avatarUrl,
    }),
  }
}

/** A record keeps no empty fields: one that was cleared goes. */
const filled = <T extends object>(fields: T) =>
  Object.fromEntries(
    Object.entries(fields).filter(
      ([, value]) => value !== null && value !== undefined && value !== "" && !(Array.isArray(value) && !value.length),
    ),
  )

const same = (a: object, b: object) => {
  const sorted = (value: object) => JSON.stringify(Object.entries(filled(value)).sort(([x], [y]) => (x < y ? -1 : 1)))
  return sorted(a) === sorted(b)
}

/** What a save has to write of each; null where the server already holds it. */
export function editedDocuments(page: ProfileContent, record: ProfileRecord | undefined, edit: ProfileEdit) {
  const content = { ...openedProfile(page, record), ...edit.page }
  const kept = record && { ...record, ...edit.record }
  const shared = { country: content.country?.trim() || undefined }
  const nextRecord =
    kept &&
    (filled(
      isTeam(record)
        ? {
            ...kept,
            ...shared,
            name: content.name.trim(),
            shortName: content.shortName?.trim(),
            logoUrl: content.avatarUrl,
          }
        : { ...kept, ...shared, nickname: content.name.trim() },
    ) as ProfileRecord)
  return {
    content: same(content, page) ? null : content,
    record: !nextRecord || same(nextRecord, record!) ? null : nextRecord,
  }
}

/** The parts of a profile a warning or an unfinished entry leads to. */
export type ProfileSpot =
  | "name"
  | "picture"
  | "roles"
  | "lane"
  | "careerStatus"
  | "country"
  | "links"
  | "aliases"
  | "biography"
  | "roster"
  | "history"
  | "achievements"
  | "sources"

const isUrl = (value?: string | null) => /^https?:\/\/\S+\.\S+/i.test(value?.trim() ?? "")

/** The first thing that keeps an edit from being saved, and where to put it right. */
export function profileIssue(
  kind: ProfileKind,
  content: ProfileContent,
  record?: RecordFields,
): { spot: ProfileSpot; message: string } | null {
  if (!content.name.trim()) return { spot: "name", message: "Hồ sơ cần có tên." }
  if (kind === "PERSON" && !content.personRoles?.length) return { spot: "roles", message: "Chọn ít nhất một vai trò." }
  const aliases = record?.aliases ?? []
  if (aliases.length > 20 || aliases.some((alias) => alias.length > 100))
    return { spot: "aliases", message: "Tên khác: tối đa 20 tên, mỗi tên không quá 100 ký tự." }
  if (content.links.some((link) => !link.label.trim() || !isUrl(link.url)))
    return { spot: "links", message: "Có kênh thiếu tên hoặc sai đường dẫn." }
  if (content.history.some((entry) => !entry.title.trim()))
    return { spot: "history", message: "Có mốc lịch sử chưa ghi sự kiện." }
  if (content.achievements.some((entry) => !entry.title.trim() || !entry.placement.trim()))
    return { spot: "achievements", message: "Có thành tích thiếu tên giải hoặc thứ hạng." }
  if (content.sources.some((source) => !source.label.trim() || !isUrl(source.url)))
    return { spot: "sources", message: "Có nguồn thiếu tên hoặc sai đường dẫn." }
  return null
}

/** What readers would miss on the page, each with the place that fills it in. */
export function profileGaps(
  { kind, published, code }: Pick<CommunityProfile, "kind" | "published" | "code">,
  content: ProfileContent,
  record?: DocumentView<ProfileRecord>["content"] | RecordFields,
): { spot: ProfileSpot; label: string }[] {
  const player = kind === "PLAYER" ? (record as PlayerContent | undefined) : undefined
  const gaps: [boolean, ProfileSpot, string][] = [
    // The service keeps no picture of a person, and some circuits are drawn by their mark.
    [!isIndividualProfile(kind) && !content.avatarUrl && !circuitMarkOf(code), "picture", "logo"],
    [!content.country && kind !== "CIRCUIT", "country", "quốc gia"],
    [!!player && !player.lane, "lane", "vị trí"],
    [!!player && (player.careerStatus ?? "UNKNOWN") === "UNKNOWN", "careerStatus", "trạng thái thi đấu"],
    [!content.links.length, "links", "mạng xã hội"],
    // A profile already on Stream has shown its source.
    [!published && !content.sources.length, "sources", "nguồn"],
  ]
  return gaps.filter(([missing]) => missing).map(([, spot, label]) => ({ spot, label }))
}
