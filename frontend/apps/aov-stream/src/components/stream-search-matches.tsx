import { Fragment, type CSSProperties, type ReactNode } from "react"
import { Link } from "react-router"
import { personRoleLabels, profileKindLabels } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { wikiPageUrl } from "@aov/ui/lib/wiki-routes"
import { CompetitionLogo, StatusBadge } from "./competition-card"
import { dayRange, hueOf, personRoleEnglish, profileKindEnglish, regionKey, regionName, TimeAgo } from "./community-ui"
import { MatchStatus } from "./match-card"
import { OfficialMark } from "./official-name"
import { PageMark, ProfileMark } from "./page-mark"
import { PlayerMark } from "./player-mark"
import { RegionMark } from "./region-mark"
import { StoredPicture } from "./stored-picture"
import { StreamIcon, type StreamIconName } from "./stream-icon"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { WIKI_URL } from "./stream-shell"
import { competitionStatus } from "../lib/competition-model"
import { officialOf } from "../lib/official"
import { pageRoleOf } from "../lib/people-lists"
import { videoThumbnail } from "../lib/post-media-model"
import { usePagePictures } from "../lib/page-pictures"
import { markMatch } from "../lib/search-model"
import type { SearchShortcutTarget } from "../lib/search-shortcuts"
import { shortCompetitionName } from "../lib/season-name"
import type { KindSection, SearchTab } from "../lib/use-search-kind-list"
import {
  tabbed,
  type Suggestion,
  type SuggestionGroup,
  type SuggestionKey,
  type useSearchSuggestions,
} from "../lib/use-search-suggestions"
import "./stream-search-matches.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

export const GROUP_NAMES: Record<SuggestionKey, readonly [string, string]> = {
  TEAM: ["Đội tuyển", "Teams"],
  PLAYER: ["Tuyển thủ", "Players"],
  PERSON: ["Nhân sự", "Staff"],
  COMPETITION: ["Giải đấu", "Tournaments"],
  PAGE: ["Trang", "Pages"],
  POST: ["Bài viết", "Posts"],
  MATCH: ["Trận đấu", "Matches"],
  SHORTCUT: ["Đi nhanh", "Go to"],
}

/** Where a suggestion that opens on the Wiki leads, in the reader's language; null for one that opens on Stream. */
export const wikiHref = (suggestion: Suggestion, languageTag: string) =>
  suggestion.wiki ? wikiPageUrl(WIKI_URL, suggestion.wiki, languageTag) : null

const SHORTCUT_ICONS: Record<SearchShortcutTarget["kind"], StreamIconName> = {
  SCHEDULE: "calendar",
  RESULTS: "table",
  LIVE: "spark",
  VIDEOS: "play",
  HERO: "sword",
  WIKI: "external",
}

/** What a shortcut row says: where it leads, then what the reader finds there. */
function useShortcutWords(shortcut: SearchShortcutTarget): [string, string] {
  const { text } = useStreamLocale()
  switch (shortcut.kind) {
    case "SCHEDULE":
      return [
        text("Lịch thi đấu", "Schedule"),
        shortcut.rest
          ? text(`Các trận của “${shortcut.rest}”`, `Matches of “${shortcut.rest}”`)
          : text("Các trận sắp tới và vừa đấu", "Upcoming and recent matches"),
      ]
    case "RESULTS":
      return [
        text("Kết quả", "Results"),
        shortcut.rest
          ? text(`Kết quả của “${shortcut.rest}”`, `Results of “${shortcut.rest}”`)
          : text("Các trận đã đấu, mới nhất trước", "Matches played, the latest first"),
      ]
    case "LIVE":
      return [
        text("Trận đang và sắp diễn ra", "Live and upcoming matches"),
        text("Trên lịch thi đấu", "On the schedule"),
      ]
    case "VIDEOS":
      return [
        text("Video", "Videos"),
        text("Highlight và video mới trên bảng tin", "Highlights and new videos in the feed"),
      ]
    case "HERO":
      return [text(`Tướng ${shortcut.name}`, `${shortcut.name}, the hero`), text("Trên Wiki", "On the Wiki")]
    case "WIKI":
      return [
        text(`Tìm “${shortcut.search}” trên Wiki`, `Search the Wiki for “${shortcut.search}”`),
        text("Bản cập nhật, trang bị, tướng và trang phục", "Patches, items, heroes and skins"),
      ]
  }
}

/** The part of a name that matches the search, drawn apart. */
function Marked({ name, search }: { name: string; search: string }) {
  return (
    <>
      {markMatch(name, search).map((part, index) =>
        part.hit ? <mark key={index}>{part.text}</mark> : <Fragment key={index}>{part.text}</Fragment>,
      )}
    </>
  )
}

/** A suggestion's picture: a team's or a competition's logo on its plate, a player's shirt, a page's mark. */
function SuggestionMark({ suggestion, size }: { suggestion: Suggestion; size: number }) {
  switch (suggestion.kind) {
    case "TEAM":
      return (
        <StreamImage
          src={suggestion.item.imageUrl}
          darkSrc={suggestion.item.imageDarkUrl}
          logo
          name={suggestion.item.shortName || suggestion.name}
        />
      )
    case "PLAYER":
    case "PERSON":
      return <PlayerMark name={suggestion.name} size={size} round={suggestion.kind === "PERSON"} />
    case "COMPETITION": {
      const { tournament } = suggestion.entry.content
      return (
        <CompetitionLogo
          name={tournament.name}
          url={tournament.logoUrl}
          darkUrl={tournament.logoDarkUrl}
          circuit={suggestion.entry.content.circuit}
          size={size > 40 ? "card" : undefined}
        />
      )
    }
    case "PAGE":
      return <ProfileMark profile={suggestion.profile} size={size} />
    case "MATCH": {
      const { tournament, circuit } = suggestion.match.competition.content
      return (
        <CompetitionLogo
          name={tournament.name}
          url={tournament.logoUrl}
          darkUrl={tournament.logoDarkUrl}
          circuit={circuit}
        />
      )
    }
    case "SHORTCUT":
      return (
        <span className="hub-match-icon">
          <StreamIcon name={SHORTCUT_ICONS[suggestion.shortcut.kind]} size={18} />
        </span>
      )
    case "POST": {
      const { post, page } = suggestion.feed
      const still = videoThumbnail(post.videoUrl) || post.imageUrls?.[0]
      if (still) return <img className="hub-match-still" src={still} alt="" loading="lazy" />
      return page ? (
        <PageMark kind={page.kind} code={page.code} name={page.name} url={page.avatarUrl} size={size} />
      ) : (
        <PlayerMark name={post.authorName} size={size} round />
      )
    }
  }
}

/** The second line of a suggestion: where a team plays, a player's team, a competition's state and dates. */
/** `named`: the part the row stands in already names its kind, so the row says only what sets it apart. */
function SuggestionMeta({ suggestion, named }: { suggestion: Suggestion; named?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  switch (suggestion.kind) {
    case "COMPETITION": {
      const { tournament } = suggestion.entry.content
      return (
        <>
          <StatusBadge status={competitionStatus(suggestion.entry.content)} size="small" />
          <span>{dayRange(tournament.startsOn, tournament.endsOn, text("Chờ lịch", "To be scheduled"))}</span>
        </>
      )
    }
    case "POST": {
      const { post, page } = suggestion.feed
      return (
        <>
          <span>{page?.name ?? post.authorName}</span>
          <TimeAgo value={post.createdAt} />
        </>
      )
    }
    case "MATCH":
      return (
        <>
          <MatchStatus entry={suggestion.match} />
          <span>{shortCompetitionName(suggestion.match.competition)}</span>
        </>
      )
    case "SHORTCUT":
      return null
    case "PAGE": {
      const { kind, content } = suggestion.profile
      const region = content?.country ? regionName(content.country, languageTag) : null
      const role = pageRoleOf(suggestion.profile)
      return (
        <MetaFacts
          oneLine
          facts={[
            role && !(named && role === "CREATOR")
              ? { key: "kind", value: text(personRoleLabels[role], personRoleEnglish[role]) }
              : !named &&
                officialOf(suggestion.profile) !== "CHANNEL" && {
                  key: "kind",
                  value: text(profileKindLabels[kind], profileKindEnglish[kind]),
                },
            region && {
              key: "region",
              icon: <RegionMark code={regionKey(content?.country)} size={14} />,
              value: region,
            },
            // Two pages of one name are told apart by their address.
            suggestion.twin && { key: "code", value: suggestion.profile.code },
          ]}
        />
      )
    }
    default: {
      const { item } = suggestion
      const region = regionName(item.country, languageTag)
      const detail =
        item.kind === "PERSON"
          ? item.roles.map((role) => text(personRoleLabels[role], personRoleEnglish[role])).join(", ")
          : item.kind === "PLAYER"
            ? item.team?.shortName || item.team?.name
            : text(
                `${item.competitions} giải`,
                `${item.competitions} ${item.competitions === 1 ? "tournament" : "tournaments"}`,
              )
      // Two of one name are told apart by the last competition each played.
      const last = suggestion.twin ? item.competitionName : null
      if (item.kind === "TEAM")
        return (
          <MetaFacts
            oneLine
            facts={[
              { key: "competitions", icon: <StreamIcon name="trophy" size={14} />, value: detail },
              item.country && { key: "region", icon: <RegionMark code={item.country} size={14} />, value: region },
              last && { key: "last", value: last },
            ]}
          />
        )
      return (
        <>
          {item.country && <RegionMark code={item.country} size={14} />}
          <span>{[detail, last].filter(Boolean).join(" · ")}</span>
        </>
      )
    }
  }
}

/** The picture a card washes its back with: the logo, blurred, or for those without one the colour of the name. */
function washOf(suggestion: Suggestion, pageAvatar: string | null) {
  switch (suggestion.kind) {
    case "TEAM":
      return suggestion.item.imageUrl || suggestion.item.imageDarkUrl
    case "COMPETITION":
      return suggestion.entry.content.tournament.logoUrl || suggestion.entry.content.tournament.logoDarkUrl
    case "PAGE":
      return pageAvatar
    case "POST":
    case "MATCH":
    case "SHORTCUT":
      return null
    default:
      return null
  }
}

type OptionProps = {
  id: string
  selected: boolean
  onPick: () => void
  onHover: () => void
}

/** The closest name, as a card: its picture large over a wash of it, what it is, and its second line. */
function TopMatch({
  suggestion,
  search,
  id,
  selected,
  onPick,
  onHover,
}: { suggestion: Suggestion; search: string } & OptionProps) {
  const { text } = useStreamLocale()
  const page = usePagePictures(suggestion.kind === "PAGE" ? suggestion.profile : null)
  const wash = washOf(suggestion, page.avatarUrl)
  const kind = suggestion.kind === "PAGE" ? suggestion.profile.kind : suggestion.kind
  const role = suggestion.kind === "PAGE" ? pageRoleOf(suggestion.profile) : null
  const channel = suggestion.kind === "PAGE" && officialOf(suggestion.profile) === "CHANNEL"
  const kindName =
    kind === "COMPETITION"
      ? text("Giải đấu", "Tournament")
      : kind === "MATCH" || kind === "SHORTCUT"
        ? text(...GROUP_NAMES[kind])
        : kind === "POST"
          ? text("Bài viết", "Post")
          : role
            ? text(personRoleLabels[role], personRoleEnglish[role])
            : text(profileKindLabels[kind], profileKindEnglish[kind])
  return (
    <Link
      id={id}
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      to={suggestion.to}
      className="hub-top-match"
      data-kind={suggestion.kind}
      style={{ "--hub-top-hue": hueOf(suggestion.name) } as CSSProperties}
      onClick={onPick}
      onMouseEnter={onHover}
    >
      {wash && <StoredPicture className="hub-top-match-wash" src={wash} alt="" aria-hidden="true" />}
      <span className="hub-top-match-mark">
        <SuggestionMark suggestion={suggestion} size={60} />
      </span>
      <span className="hub-top-match-text">
        {!channel && <small>{kindName}</small>}
        <strong>
          <SuggestionName suggestion={suggestion} search={search} />
        </strong>
        <span className="hub-match-meta">
          <SuggestionMeta suggestion={suggestion} />
        </span>
      </span>
      <StreamIcon name="arrow" size={18} />
    </Link>
  )
}

/** A row that leads to a page of Stream or of the Wiki the search asks for. */
function ShortcutRow({
  suggestion,
  shortcut,
  id,
  selected,
  onPick,
  onHover,
}: { suggestion: Suggestion; shortcut: SearchShortcutTarget } & OptionProps) {
  const { languageTag } = useStreamLocale()
  const [title, detail] = useShortcutWords(shortcut)
  const body = (
    <>
      <span className="hub-match-mark">
        <SuggestionMark suggestion={suggestion} size={36} />
      </span>
      <span className="hub-match-text">
        <strong>{title}</strong>
        <span className="hub-match-meta">
          <span>{detail}</span>
        </span>
      </span>
    </>
  )
  const props = {
    id,
    role: "option",
    "aria-selected": selected,
    tabIndex: -1,
    className: "hub-match",
    "data-kind": "SHORTCUT",
    onClick: onPick,
    onMouseEnter: onHover,
  } as const
  const href = wikiHref(suggestion, languageTag)
  return href ? (
    <a href={href} {...props}>
      {body}
    </a>
  ) : (
    <Link to={suggestion.to} {...props}>
      {body}
    </Link>
  )
}

/** The name a suggestion shows: a competition's in the words of the reader, which a search finds it by too. */
function SuggestionName({ suggestion, search }: { suggestion: Suggestion; search: string }) {
  const { eventName } = useStreamLocale()
  const { kind, name } = suggestion
  const official = kind === "PAGE" ? officialOf(suggestion.profile) : null
  return (
    <>
      <Marked name={kind === "COMPETITION" ? eventName(name) : name} search={search} />
      {official && <OfficialMark official={official} />}
    </>
  )
}

function MatchRow({
  suggestion,
  search,
  named,
  id,
  selected,
  onPick,
  onHover,
}: { suggestion: Suggestion; search: string; named?: boolean } & OptionProps) {
  if (suggestion.kind === "SHORTCUT")
    return (
      <ShortcutRow
        suggestion={suggestion}
        shortcut={suggestion.shortcut}
        id={id}
        selected={selected}
        onPick={onPick}
        onHover={onHover}
      />
    )
  return (
    <Link
      id={id}
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      to={suggestion.to}
      className="hub-match"
      data-kind={suggestion.kind}
      onClick={onPick}
      onMouseEnter={onHover}
    >
      <span className="hub-match-mark">
        <SuggestionMark suggestion={suggestion} size={36} />
      </span>
      <span className="hub-match-text">
        <strong>
          <SuggestionName suggestion={suggestion} search={search} />
        </strong>
        <span className="hub-match-meta">
          <SuggestionMeta suggestion={suggestion} named={named} />
        </span>
      </span>
    </Link>
  )
}

/**
 * One step of the arrow keys: a result to open on Stream, a page of the Wiki to open (`href`), or a kind of results
 * to show in full.
 */
export type SearchOption =
  | { to: string; href?: undefined; tab?: undefined }
  | { href: string; to?: undefined; tab?: undefined }
  | { tab: Exclude<SearchTab, "all">; to?: undefined; href?: undefined }

const optionOf = (item: Suggestion, languageTag: string): SearchOption => {
  const href = wikiHref(item, languageTag)
  return href ? { href } : { to: item.to }
}

/** The options of the panel in reading order, the same order the panel draws them in. */
export function searchOptions(
  groups: SuggestionGroup[],
  tab: SearchTab,
  sections: KindSection[],
  languageTag: string,
): SearchOption[] {
  if (tab !== "all") return sections.flatMap((section) => section.items.map((item) => optionOf(item, languageTag)))
  return groups.flatMap((group) => [
    ...group.items.map((item) => optionOf(item, languageTag)),
    ...(tabbed(group.key) && group.total > group.items.length ? [{ tab: group.key }] : []),
  ])
}

/**
 * The tabs over the results: every kind together, then each kind found with how many, so the counts say at once where
 * the search landed. A tab is a choice of what the panel shows, not a step of the arrow keys.
 */
export function SearchTabs({
  groups,
  value,
  onChange,
}: {
  groups: { key: SuggestionKey; total: number }[]
  value: SearchTab
  onChange: (tab: SearchTab) => void
}) {
  const { text, languageTag } = useStreamLocale()
  return (
    <div className="hub-search-tabs" role="group" aria-label={text("Loại kết quả", "Kind of results")}>
      <button type="button" tabIndex={-1} aria-pressed={value === "all"} onClick={() => onChange("all")}>
        {text("Tất cả", "All")}
      </button>
      {groups
        .flatMap(({ key, total }) => (tabbed(key) ? [{ key, total }] : []))
        .map((group) => (
          <button
            key={group.key}
            type="button"
            tabIndex={-1}
            aria-pressed={value === group.key}
            onClick={() => onChange(group.key)}
          >
            {text(...GROUP_NAMES[group.key])}
            {group.total > 0 && <small>{group.total.toLocaleString(languageTag)}</small>}
          </button>
        ))}
    </div>
  )
}

/**
 * What the search found. On "All", a name that is or starts with the search stands above the groups as a card; then
 * the groups, each drawn its own way, with the matching part of each name marked and, where there are more, a row that
 * opens the whole kind. On a kind, all of it, loading as the reader scrolls. Option ids follow `searchOptions`.
 */
export function StreamSearchMatches({
  listId,
  search,
  suggestions,
  tab,
  sections,
  marked,
  onHover,
  onPick,
  onTab,
}: {
  listId: string
  search: string
  suggestions: ReturnType<typeof useSearchSuggestions>
  tab: SearchTab
  sections: KindSection[]
  marked: number
  onHover: (index: number) => void
  onPick: () => void
  onTab: (tab: SearchTab) => void
}) {
  const { text, languageTag } = useStreamLocale()
  const { groups, pending, failed, retry } = suggestions
  let index = -1
  const option = (suggestion: Suggestion) => {
    index += 1
    const position = index
    return {
      suggestion,
      search,
      id: `${listId}-${position}`,
      selected: position === marked,
      onPick,
      onHover: () => onHover(position),
    }
  }
  const moreRow = (group: SuggestionGroup) => {
    index += 1
    const position = index
    return (
      <button
        id={`${listId}-${position}`}
        type="button"
        role="option"
        aria-selected={position === marked}
        tabIndex={-1}
        className="hub-matches-more"
        onClick={() => tabbed(group.key) && onTab(group.key)}
        onMouseEnter={() => onHover(position)}
      >
        {text(
          `Xem tất cả ${group.total.toLocaleString(languageTag)} ${GROUP_NAMES[group.key][0].toLowerCase()}`,
          `See all ${group.total.toLocaleString(languageTag)} ${GROUP_NAMES[group.key][1].toLowerCase()}`,
        )}
        <StreamIcon name="arrow" size={15} />
      </button>
    )
  }
  const state = (note: ReactNode) => (
    <p className="hub-matches-note" role="status">
      {note}
    </p>
  )

  if (tab !== "all") {
    const empty = sections.every((section) => !section.pending && !section.items.length)
    return (
      <div id={listId} role="listbox" className="hub-matches" aria-label={text(...GROUP_NAMES[tab])}>
        {sections.map((section) =>
          section.pending ? (
            <div
              key={section.key}
              className="hub-skeleton-rows"
              role="status"
              aria-label={text("Đang tìm…", "Searching…")}
            />
          ) : section.items.length ? (
            <div
              key={section.key}
              role="group"
              aria-labelledby={section.label ? `${listId}-${section.key}` : undefined}
              aria-label={section.label ? undefined : text(...GROUP_NAMES[tab])}
              className="hub-matches-group"
              data-kind={tab}
            >
              {section.label && <p id={`${listId}-${section.key}`}>{text(...section.label)}</p>}
              {section.items.map((item) => (
                <MatchRow key={`${item.kind}:${item.id}`} {...option(item)} named={!!section.label} />
              ))}
              {section.more && (
                <InfiniteScroll
                  query={section.more}
                  label={text("Đang tải thêm", "Loading more")}
                  retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
                />
              )}
            </div>
          ) : null,
        )}
        {empty &&
          state(
            search
              ? text(
                  `Không có ${GROUP_NAMES[tab][0].toLowerCase()} nào khớp “${search}”.`,
                  `No ${GROUP_NAMES[tab][1].toLowerCase()} match “${search}”.`,
                )
              : text("Chưa có gì ở đây.", "Nothing here yet."),
          )}
      </div>
    )
  }

  // The card is for a name: a team, a player, a competition or a page that is or starts with the search, or holds it
  // at the start of a word; matches, shortcuts and posts stay rows.
  const first = groups.find((group) => group.key !== "SHORTCUT")?.items[0]
  const named = first && first.kind !== "MATCH" && first.kind !== "POST" && first.kind !== "SHORTCUT"
  const top = named && first.rank <= 2 ? first : null
  return (
    <div id={listId} role="listbox" className="hub-matches" aria-label={text("Kết quả tìm kiếm", "Search results")}>
      {groups.map((group) => {
        const items = group.items.filter((item) => item !== top)
        return (
          <Fragment key={group.key}>
            {top && group.items[0] === top && <TopMatch {...option(top)} />}
            {items.length > 0 && (
              <div
                role="group"
                aria-labelledby={`${listId}-${group.key}`}
                className="hub-matches-group"
                data-kind={group.key}
              >
                <p id={`${listId}-${group.key}`} className={group.key === "SHORTCUT" ? "sr-only" : undefined}>
                  {text(...GROUP_NAMES[group.key])}
                </p>
                {items.map((item) => (
                  <MatchRow key={`${item.kind}:${item.id}`} {...option(item)} />
                ))}
                {tabbed(group.key) && group.total > group.items.length && moreRow(group)}
              </div>
            )}
            {!items.length && tabbed(group.key) && group.total > group.items.length && moreRow(group)}
          </Fragment>
        )
      })}
      {groups.length === 0 &&
        state(
          pending ? (
            text("Đang tìm…", "Searching…")
          ) : failed ? (
            <>
              {text("Chưa tải được kết quả.", "Results could not be loaded.")}{" "}
              <button type="button" onClick={retry}>
                {text("Thử lại", "Retry")}
              </button>
            </>
          ) : (
            text(`Không tìm thấy gì cho “${search}”.`, `Nothing found for “${search}”.`)
          ),
        )}
    </div>
  )
}
