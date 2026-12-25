import { Fragment, type CSSProperties, type ReactNode } from "react"
import { Link } from "react-router"
import { personRoleLabels, profileKindLabels } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { CompetitionLogo, StatusBadge } from "./competition-card"
import { dayRange, hueOf, personRoleEnglish, profileKindEnglish, regionKey, regionName, TimeAgo } from "./community-ui"
import { PageMark, ProfileMark } from "./page-mark"
import { PlayerMark } from "./player-mark"
import { RegionMark } from "./region-mark"
import { StoredPicture } from "./stored-picture"
import { StreamIcon } from "./stream-icon"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { competitionStatus } from "../lib/competition-model"
import { pageRoleOf } from "../lib/people-lists"
import { videoThumbnail } from "../lib/post-media-model"
import { usePagePictures } from "../lib/page-pictures"
import { markMatch } from "../lib/search-model"
import type { KindSection, SearchTab } from "../lib/use-search-kind-list"
import type { Suggestion, SuggestionGroup, SuggestionKey, useSearchSuggestions } from "../lib/use-search-suggestions"
import "./stream-search-matches.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

export const GROUP_NAMES: Record<SuggestionKey, readonly [string, string]> = {
  TEAM: ["Đội tuyển", "Teams"],
  PLAYER: ["Tuyển thủ", "Players"],
  PERSON: ["Nhân sự", "Staff"],
  COMPETITION: ["Giải đấu", "Tournaments"],
  PAGE: ["Trang", "Pages"],
  POST: ["Bài viết", "Posts"],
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
              : !named && { key: "kind", value: text(profileKindLabels[kind], profileKindEnglish[kind]) },
            region && {
              key: "region",
              icon: <RegionMark code={regionKey(content?.country)} size={14} />,
              value: region,
            },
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
      if (item.kind === "TEAM")
        return (
          <MetaFacts
            oneLine
            facts={[
              { key: "competitions", icon: <StreamIcon name="trophy" size={14} />, value: detail },
              item.country && { key: "region", icon: <RegionMark code={item.country} size={14} />, value: region },
            ]}
          />
        )
      return (
        <>
          {item.country && <RegionMark code={item.country} size={14} />}
          <span>{detail}</span>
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
  const kindName =
    kind === "COMPETITION"
      ? text("Giải đấu", "Tournament")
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
        <small>{kindName}</small>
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

/** The name a suggestion shows: a competition's in the words of the reader, which a search finds it by too. */
function SuggestionName({ suggestion: { kind, name }, search }: { suggestion: Suggestion; search: string }) {
  const { eventName } = useStreamLocale()
  return <Marked name={kind === "COMPETITION" ? eventName(name) : name} search={search} />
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

/** One step of the arrow keys: a result to open, or a kind of results to show in full. */
export type SearchOption = { to: string; tab?: undefined } | { tab: SuggestionKey; to?: undefined }

/** The options of the panel in reading order, the same order the panel draws them in. */
export function searchOptions(groups: SuggestionGroup[], tab: SearchTab, sections: KindSection[]): SearchOption[] {
  if (tab !== "all") return sections.flatMap((section) => section.items.map((item) => ({ to: item.to })))
  return groups.flatMap((group) => [
    ...group.items.map((item) => ({ to: item.to })),
    ...(group.total > group.items.length ? [{ tab: group.key }] : []),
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
      {groups.map((group) => (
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
        onClick={() => onTab(group.key)}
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

  const first = groups[0]?.items[0]
  const top = first && first.rank <= 1 ? first : null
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
                <p id={`${listId}-${group.key}`}>{text(...GROUP_NAMES[group.key])}</p>
                {items.map((item) => (
                  <MatchRow key={`${item.kind}:${item.id}`} {...option(item)} />
                ))}
                {group.total > group.items.length && moreRow(group)}
              </div>
            )}
            {!items.length && group.total > group.items.length && moreRow(group)}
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
