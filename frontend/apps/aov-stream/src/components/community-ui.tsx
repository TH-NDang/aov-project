import { infiniteQueryOptions } from "@tanstack/react-query"
import { profileKindLabels, type CommunityProfile, type PersonRole, type ProfileKind } from "@aov/community-contracts"
import { expectedMonthsText, type EventDates } from "@aov/community-contracts/event-dates"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { StreamIcon } from "./stream-icon"
import { streamLanguageTag, streamText, useStreamLocale } from "./stream-locale"
import type { CompetitionStatus } from "../lib/competition-model"
import { communityApi } from "../lib/community-api"
import { communityKeys } from "../lib/community-keys"
import { officialOf } from "../lib/official"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { LocalTime } from "@aov/ui/components/local-time"
import { knownCountryName } from "@aov/ui/lib/country-references"
import { currentTimeZone, formatCalendarDate, formatInZone } from "@aov/ui/lib/time-zone"

/** The English name of each page kind; `profileKindLabels` in the shared contracts holds the Vietnamese one. */
export const profileKindEnglish: Record<ProfileKind, string> = {
  CIRCUIT: "Tournament circuit",
  ORGANIZATION: "Organization",
  TEAM: "Team",
  PLAYER: "Player",
  PERSON: "Staff",
}

/** English names of the staff roles: `personRoleLabels` in the shared contracts carries the Vietnamese ones only. */
export const personRoleEnglish: Record<PersonRole, string> = {
  COACH: "Coach",
  TEAM_ANALYST: "Team analyst",
  HOST: "Host",
  INTERVIEWER: "Interviewer",
  CASTER: "Caster",
  GUEST_ANALYST: "Guest analyst",
  CREATOR: "Content creator",
}

const regionCode = /^[A-Z]{2}$/
const regionNamesByLocale = new Map<string, Intl.DisplayNames>()
function regionNamesIn(locale: string) {
  let names = regionNamesByLocale.get(locale)
  if (!names) {
    names = new Intl.DisplayNames([locale], { type: "region", style: "short" })
    regionNamesByLocale.set(locale, names)
  }
  return names
}

/**
 * The name of a two-letter country code in the reader's language. A country written out in words is kept as written,
 * except that English readers get the countries this app knows in English.
 */
export function regionName(country?: string | null, locale: string = streamLanguageTag()) {
  const value = country?.trim()
  if (!value) return null
  if (regionCode.test(value)) return regionNamesIn(locale).of(value) || value
  // Editors also type the name in Vietnamese; English readers get the countries this app knows in English.
  return locale.startsWith("en") ? (knownCountryName(value, locale) ?? value) : value
}

/**
 * Countries some pages spell out instead of giving their code, so both spellings count as one region. Pages store the
 * Vietnamese spelling, so the names are matched in Vietnamese whatever the reader's language.
 */
const regionCodesByName = new Map(
  ["VN", "TH", "TW", "HK", "MO", "ID", "SG", "MY", "PH", "JP", "KR", "CN", "LA", "KH", "MM", "IN", "US", "GB"].map(
    (code) => [regionNamesIn("vi").of(code)!.toLowerCase(), code],
  ),
)

/** What a page's country is filed under: its code when it has one, the written name otherwise, "" when unrecorded. */
export function regionKey(country?: string | null) {
  const value = country?.trim()
  if (!value) return ""
  return regionCode.test(value) ? value : (regionCodesByName.get(value.toLowerCase()) ?? value)
}

/** How the competition list is narrowed to one page: its seasons, what it organizes or what it took part in. */
export function profileCompetitionFilter(profile: CommunityProfile): Record<string, string> | null {
  if (profile.kind === "CIRCUIT") return { circuitPageId: profile.id }
  if (profile.kind === "ORGANIZATION") return { organizerPageId: profile.id }
  if (profile.kind === "TEAM" && profile.entityId) return { teamId: profile.entityId }
  if (profile.kind === "PLAYER" && profile.entityId) return { playerId: profile.entityId }
  return null
}

/** A stable hue per name, so pages and competitions without artwork still get distinct covers. */
export function hueOf(text: string) {
  let hash = 0
  for (const character of text) hash = (hash * 31 + character.charCodeAt(0)) | 0
  return Math.abs(hash) % 360
}

/** Formats an ISO calendar date (yyyy-mm-dd) without shifting it through the viewer's time zone. */
export function formatDay(value?: string | null) {
  if (!value) return ""
  return formatCalendarDate(value.slice(0, 10), undefined, streamLanguageTag())
}

export function dayRange(
  startsOn?: string | null,
  endsOn?: string | null,
  fallback = streamText("Chưa xác định lịch", "Schedule to be announced"),
) {
  const start = formatDay(startsOn)
  const end = formatDay(endsOn)
  if (!start && !end) return fallback
  if (start === end) return start
  const unknown = streamText("Chưa rõ", "Unknown")
  return `${start || unknown} – ${end || unknown}`
}

/** When a competition is played: its days, the months it is expected in while no day is set, or that it still waits. */
export const eventDays = (dates: EventDates) =>
  expectedMonthsText(dates, streamLanguageTag()) ??
  dayRange(dates.startsOn, dates.endsOn, streamText("Chờ lịch", "To be scheduled"))

const COMPETITION_STATUS_NAMES: Record<CompetitionStatus, readonly [string, string]> = {
  ONGOING: ["Đang diễn ra", "Ongoing"],
  UPCOMING: ["Sắp diễn ra", "Upcoming"],
  ANNOUNCED: ["Đã công bố", "Announced"],
  FINISHED: ["Đã kết thúc", "Finished"],
  CANCELLED: ["Đã hủy", "Cancelled"],
}

/** The status names in the reader's language. Call it while rendering so a language change shows at once. */
export function competitionStatusLabels() {
  return Object.fromEntries(
    Object.entries(COMPETITION_STATUS_NAMES).map(([status, names]) => [status, streamText(...names)]),
  ) as Record<CompetitionStatus, string>
}

/** Published competitions for a list that keeps loading as the reader scrolls. */
export function competitionsFeedQuery(filter: Record<string, string>, size = 12) {
  return infiniteQueryOptions({
    queryKey: communityKeys.competitionFeed(filter, size),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.competitions({ ...filter, page: String(pageParam), size: String(size) }),
    getNextPageParam: nextPageOf,
    staleTime: 60_000,
  })
}

export function followersLabel(count: number) {
  const value = count.toLocaleString(streamLanguageTag())
  return streamText(`${value} người theo dõi`, `${value} ${count === 1 ? "follower" : "followers"}`)
}

/**
 * The line under a page's name in a list: its kind (or that it is streaming now) and its followers, each apart from the
 * next. An official channel goes without its kind, which the mark after its name says. `zero` keeps a count of none,
 * for the pages a reader runs.
 */
export function ProfileFacts({
  profile,
  live,
  zero,
}: {
  profile: Pick<CommunityProfile, "kind" | "represented" | "content" | "followers">
  live?: boolean
  zero?: boolean
}) {
  const { text } = useStreamLocale()
  return (
    <MetaFacts
      facts={[
        live
          ? { key: "live", tone: "bad", value: text("Đang phát", "Live") }
          : officialOf(profile) !== "CHANNEL" && {
              key: "kind",
              value: text(profileKindLabels[profile.kind], profileKindEnglish[profile.kind]),
            },
        (zero || profile.followers > 0) && {
          key: "followers",
          icon: <StreamIcon name="users" size={13} />,
          value: followersLabel(profile.followers),
        },
      ]}
    />
  )
}

const relativeTimes = new Map<string, Intl.RelativeTimeFormat>()
function relativeTimeIn(locale: string) {
  let format = relativeTimes.get(locale)
  if (!format) relativeTimes.set(locale, (format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })))
  return format
}

/** Recent moments read as relative minutes, hours or days; anything older than a week shows its date. */
export function timeAgo(
  value: string,
  now = Date.now(),
  timeZone = currentTimeZone(),
  locale: string = streamLanguageTag(),
) {
  const seconds = Math.round((new Date(value).getTime() - now) / 1000)
  if (Number.isNaN(seconds)) return ""
  const relativeTime = relativeTimeIn(locale)
  if (seconds > -60) return locale.startsWith("en") ? "Just now" : "Vừa xong"
  if (seconds > -3600) return relativeTime.format(Math.round(seconds / 60), "minute")
  if (seconds > -86400) return relativeTime.format(Math.round(seconds / 3600), "hour")
  if (seconds > -7 * 86400) return relativeTime.format(Math.round(seconds / 86400), "day")
  return formatInZone(value, timeZone, { day: "2-digit", month: "2-digit", year: "numeric" }, locale)
}

/**
 * How long ago in round words, the way YouTube says it: minutes, hours and days, then weeks, months and years
 * ("1 week ago", "3 months ago", "2 years ago"). For lists where the exact day does not matter; the exact date stays
 * where one thing is open.
 */
export function roughAgo(value: string, now = Date.now(), locale: string = streamLanguageTag()) {
  const seconds = Math.round((new Date(value).getTime() - now) / 1000)
  if (Number.isNaN(seconds)) return ""
  const day = 86400
  if (seconds > -7 * day) return timeAgo(value, now, undefined, locale)
  const rounded = roundTimeIn(locale)
  if (seconds > -30 * day) return rounded.format(Math.trunc(seconds / (7 * day)), "week")
  if (seconds > -365 * day) return rounded.format(Math.trunc(seconds / (30 * day)), "month")
  return rounded.format(Math.trunc(seconds / (365 * day)), "year")
}

const roundTimes = new Map<string, Intl.RelativeTimeFormat>()
/** Always a number ("1 year ago"), since "last year" would name the calendar year rather than the distance. */
function roundTimeIn(locale: string) {
  let format = roundTimes.get(locale)
  if (!format) roundTimes.set(locale, (format = new Intl.RelativeTimeFormat(locale, { numeric: "always" })))
  return format
}

/** The relative time of a post or notification, which opens its exact time. These moments have no zone of their own. */
export function TimeAgo({ value, className }: { value: string; className?: string }) {
  const { languageTag } = useStreamLocale()
  return (
    <LocalTime
      value={value}
      className={className}
      locale={languageTag}
      label={(zone) => timeAgo(value, Date.now(), zone, languageTag)}
    />
  )
}
