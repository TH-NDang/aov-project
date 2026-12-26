import type { CSSProperties, ReactNode } from "react"
import { changeKindLabel, changeKindRank, changeKindTone } from "@aov/ui/lib/change-kinds"
import { ChangeKindMark } from "../../components/change-tag"
import type { PublicVideo } from "../../components/videos/video-model"
import { VideoThumbnail } from "../../components/videos/video-player"
import { HeroGlyph } from "../../components/hero-glyph"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { HERO_ROLE_TONES, HERO_ROLES, localizedHeroOptions } from "../../lib/hero-classifications"
import { PATCH_PART_NAMES, type PatchPart } from "../../lib/patch-address"
import { armoryGroups } from "../../lib/patch-armory"
import { inRuns } from "../../lib/patch-order"
import { parseChangeSummary } from "../../lib/wiki-change-format"
import { ArmoryGroupMark } from "./armory-group-mark"
import { GroupRail } from "./group-rail"
import type { ArmoryEntry } from "./patch-armory"
import type { FixEntry } from "./patch-fixes"
import type { HeroEntry } from "./patch-hero-notes"
import { PatchKind } from "./patch-kind"
import { PlaceLink } from "./patch-place-link"
import { PatchPartIcon, type TabEntry } from "./patch-tabs"
import type { ArmoryGroup } from "./use-armory-groups"
import { TierMark } from "./tier-mark"
import { useTierName } from "./use-tier-name"
import { OVERVIEW_ID, usePatchPlaces } from "./use-patch-place"
import "./patch-overview.css"

/** What a patch brings or makes anew leads the overview with its art; what it tunes follows as faces. */
const LEADS = new Set(["RELEASE", "NEW_FORM", "REWORK"])
/** This many leads or fewer stand beside the faces; more take a line of their own. */
const LEADS_BESIDE = 2
/** This many entries of a part or fewer lie in one tray, each with the mark of its kind; more are sorted by kind. */
const TRAY = 4
/** This many entries of the armory or fewer keep their names under them; the names of more show on hover. */
const NAMED = 10
/** The most icons a kind asks to have side by side; more of them take another line. */
const ICONS_ACROSS = 7
/** This many entries of one kind or more take the whole width, as a table: a column for each group, a row for each tier. */
const PARTED = 20
/** The columns of that table: the names of the tiers, a long group and a small one. */
const COLUMNS = { names: "48px", long: "minmax(0, 1fr)", small: "108px" }
/** A group this small takes a narrow column of the table of tiers. */
const SMALL_SHELF = 6
/** How many stills lie on the pile of the videos. */
const PILE = 3
/** How much of a note the card of an icon holds. */
const NOTE = 150

type IconEntry = TabEntry & { note?: string; category?: string | null; tier?: number | null }

const kindOf = (entry: { kind?: string | null }) => entry.kind ?? "UPDATED"

function byKind<T extends { kind?: string | null }>(entries: readonly T[]) {
  const groups = new Map<string, T[]>()
  for (const entry of entries) groups.set(kindOf(entry), [...(groups.get(kindOf(entry)) ?? []), entry])
  return [...groups].sort(([a], [b]) => changeKindRank(a) - changeKindRank(b))
}

function brief(note: string | undefined) {
  const words = note?.replace(/\s+/g, " ").trim()
  if (!words || words.length <= NOTE) return words
  return `${words.slice(0, words.lastIndexOf(" ", NOTE))}…`
}

/** An entry as its picture alone, going to its notes; a card names it and says what the patch did to it. */
function EntryIcon({
  entry,
  named = false,
  marked = false,
}: {
  entry: IconEntry
  /** Its name under it. */
  named?: boolean
  /** The mark of its kind on its corner, where no heading around it says the kind. */
  marked?: boolean
}) {
  const { locale } = useWikiContext()
  const kind = kindOf(entry)
  const note = brief(entry.note)
  return (
    <WikiTip
      title={entry.name}
      line={
        <>
          <span className="wiki-patch-tip-kind">{changeKindLabel(kind, locale)}</span>
          {note && <span className="wiki-patch-tip-note">{note}</span>}
        </>
      }
    >
      <PlaceLink place={entry.spot} className="wiki-patch-icon" data-kind={kind}>
        <span className="wiki-patch-icon-art" aria-hidden="true">
          <span>{entry.image ? <WikiImage frameWidth={96} src={entry.image} alt="" /> : entry.name.charAt(0)}</span>
          {marked && (
            <span className="wiki-patch-icon-mark">
              <ChangeKindMark kind={kind} size={20} />
            </span>
          )}
        </span>
        <span className={named ? "wiki-patch-icon-name" : "sr-only"}>{entry.name}</span>
      </PlaceLink>
    </WikiTip>
  )
}

/** One part of the patch on the overview: its name, which opens its tab, over its icons. */
function Zone({ part, count, size, children }: { part: PatchPart; count: number; size?: string; children: ReactNode }) {
  const text = useWikiText()
  return (
    <section
      className="wiki-patch-zone"
      data-part={part}
      data-size={size}
      style={{ "--things": part === "video" ? 2 : Math.min(count, NAMED) } as CSSProperties}
    >
      <h3>
        <PlaceLink place={{ part }}>
          <PatchPartIcon part={part} size={18} />
          {text(...PATCH_PART_NAMES[part])}
          <small>{count}</small>
          <WikiIcon name="chevronRight" size={14} />
        </PlaceLink>
      </h3>
      {children}
    </section>
  )
}

/** A hero the patch brings or remakes: its art, clear, with its name and kind at the foot. */
function Lead({ entry }: { entry: HeroEntry }) {
  const art = entry.splash ?? entry.portrait ?? entry.image
  return (
    <PlaceLink place={entry.spot} className="wiki-patch-lead">
      {art && <WikiImage className="wiki-patch-lead-art" frameWidth={768} src={art} alt="" loading="eager" />}
      <span className="wiki-patch-lead-words">
        <strong>{entry.name}</strong>
        <PatchKind kind={kindOf(entry)} />
      </span>
    </PlaceLink>
  )
}

function Faces({ heroes }: { heroes: readonly HeroEntry[] }) {
  return (
    <ul className="wiki-patch-icons">
      {heroes.map((entry) => (
        <li key={entry.id}>
          <EntryIcon entry={{ ...entry, note: entry.summary }} named />
        </li>
      ))}
    </ul>
  )
}

/** The heroes of one kind by role: each role's name and line over its faces. */
function Roles({ heroes }: { heroes: readonly HeroEntry[] }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const roles = localizedHeroOptions(HERO_ROLES, locale)
  return (
    <div className="wiki-patch-runs">
      {inRuns(heroes, (entry) => entry.role).map(({ part, entries }) => {
        const role = roles.find(({ value }) => value === part)
        return (
          <div
            key={part ?? "other"}
            className="wiki-patch-shelf"
            style={{ "--faces": entries.length } as CSSProperties}
          >
            <GroupRail
              mark={role && <HeroGlyph name={role.glyph} />}
              name={role?.label ?? text("Khác", "Other")}
              count={entries.length}
              tone={part && HERO_ROLE_TONES[part]}
            />
            <Faces heroes={entries} />
          </div>
        )
      })}
    </div>
  )
}

function Heroes({ heroes }: { heroes: readonly HeroEntry[] }) {
  // Heroes that all came or were all remade are faces too: art for each would push the rest of the patch away.
  const leads = heroes.filter((entry) => LEADS.has(kindOf(entry)) && (entry.splash || entry.portrait))
  const tuned = heroes.filter((entry) => !leads.includes(entry))
  return (
    <Zone part="hero" count={heroes.length}>
      <div className="wiki-patch-board" data-leads={leads.length > LEADS_BESIDE ? "row" : leads.length || undefined}>
        {leads.length > 0 && (
          <ul className="wiki-patch-leads">
            {leads.map((entry) => (
              <li key={entry.id}>
                <Lead entry={entry} />
              </li>
            ))}
          </ul>
        )}
        {tuned.length > 0 && (
          <div className="wiki-patch-groups">
            {byKind(tuned).map(([kind, group]) => (
              <div
                key={kind}
                className="wiki-patch-group"
                data-tone={changeKindTone(kind)}
                style={{ "--faces": group.length } as CSSProperties}
              >
                <PatchKind as="h4" kind={kind} count={group.length} />
                <Roles heroes={group} />
              </div>
            ))}
          </div>
        )}
      </div>
    </Zone>
  )
}

/** Icons in a row, all of one tier when `tier` is given: the tier then stands beside them, or names their `row`. */
function IconRow({
  entries,
  tier,
  row,
  named,
}: {
  entries: readonly IconEntry[]
  /** Zero for entries whose tier is not known, among others whose tier is. */
  tier?: number
  /** The row of the tier where the groups make a table. */
  row?: number
  named?: boolean
}) {
  const nameOf = useTierName()
  const icons = (
    <ul className="wiki-patch-icons">
      {entries.map((entry) => (
        <li key={entry.id}>
          <EntryIcon entry={entry} named={named} />
        </li>
      ))}
    </ul>
  )
  if (tier === undefined) return icons
  return (
    <div
      className="wiki-patch-tier"
      data-tier={tier}
      style={{ "--row": row } as CSSProperties}
      role="group"
      aria-label={nameOf(tier)}
    >
      <TierMark tier={tier} />
      {icons}
    </div>
  )
}

/**
 * The entries of one kind by group, each group's name and line over its icons; in a group each tier has lines of its
 * own, the highest first and largest. A few groups stand side by side. When the kind holds very many and there is room,
 * they make a table: a column for each group and a row for each tier, named once at its start.
 */
function Shelves({
  part,
  entries,
  groups,
  tiered,
  named,
}: {
  part: PatchPart
  entries: readonly IconEntry[]
  groups: readonly ArmoryGroup[]
  /** Whether the entries are told apart by tier. */
  tiered: boolean
  named: boolean
}) {
  const text = useWikiText()
  const nameOf = useTierName()
  const shelves = armoryGroups(
    entries,
    groups.map((group) => group.code),
  )
  const tiers = tiered ? [...new Set(entries.map((entry) => entry.tier ?? 0))].sort((a, b) => b - a) : []
  // The groups' names stand in the first row.
  const rowOf = (tier: number) => tiers.indexOf(tier) + 2
  const shelf = ({ category, entries: held }: (typeof shelves)[number], index: number) => {
    const group = groups.find(({ code }) => code === category)
    return (
      <div
        key={category ?? "other"}
        className="wiki-patch-shelf"
        data-small={held.length <= SMALL_SHELF || undefined}
        style={{ "--faces": held.length, "--column": index + (tiered ? 2 : 1) } as CSSProperties}
      >
        <GroupRail
          mark={group && <ArmoryGroupMark part={part} group={group} />}
          name={group?.name ?? text("Khác", "Other")}
          count={held.length}
          tone={group?.tone}
        />
        <div className="wiki-patch-tiers">
          {inRuns(held, (entry) => (tiered ? (entry.tier ?? 0) : undefined)).map(({ part: tier, entries: level }) => (
            <IconRow
              key={tier ?? "all"}
              entries={level}
              tier={tier}
              row={tier === undefined ? undefined : rowOf(tier)}
              named={named}
            />
          ))}
        </div>
      </div>
    )
  }
  if (entries.length < PARTED) return <div className="wiki-patch-runs">{shelves.map(shelf)}</div>
  const columns = shelves.map(({ entries: held }) => (held.length > SMALL_SHELF ? COLUMNS.long : COLUMNS.small))
  return (
    <div
      className="wiki-patch-table"
      style={
        {
          "--columns": [...(tiered ? [COLUMNS.names] : []), ...columns].join(" "),
          "--rows": Math.max(tiers.length, 1) + 1,
        } as CSSProperties
      }
    >
      {tiers.map((tier) => (
        <span
          key={tier}
          className="wiki-patch-table-row"
          style={{ "--row": rowOf(tier) } as CSSProperties}
          aria-hidden="true"
        >
          {nameOf(tier)}
        </span>
      ))}
      {shelves.map(shelf)}
    </div>
  )
}

/** Whether a part changed so little that its icons stand in one tray, unsorted. */
const fitsTray = (entries: readonly unknown[], groups: readonly ArmoryGroup[]) =>
  entries.length <= TRAY || (entries.length <= NAMED && !groups.length)

function Icons({
  part,
  entries,
  groups = [],
}: {
  part: PatchPart
  entries: readonly IconEntry[]
  /** The groups this part is read by, for the armory. */
  groups?: readonly ArmoryGroup[]
}) {
  const named = entries.length <= NAMED
  if (fitsTray(entries, groups))
    return (
      <Zone part={part} count={entries.length} size={entries.length > TRAY ? "some" : "few"}>
        <ul className="wiki-patch-icons">
          {entries.map((entry) => (
            <li key={entry.id}>
              <EntryIcon entry={entry} named marked />
            </li>
          ))}
        </ul>
      </Zone>
    )
  // A part whose changed entries are all of one tier says nothing by naming it.
  const tiered = new Set(entries.map((entry) => entry.tier)).size > 1
  return (
    <Zone part={part} count={entries.length} size={named ? "sorted" : "many"}>
      <div className="wiki-patch-groups">
        {byKind(entries).map(([kind, group]) => (
          <div
            key={kind}
            className="wiki-patch-group"
            data-tone={kind === "REMOVED" ? "gone" : changeKindTone(kind)}
            data-parted={(groups.length > 0 && group.length >= PARTED) || undefined}
            style={{ "--faces": Math.min(group.length, ICONS_ACROSS) } as CSSProperties}
          >
            <PatchKind as="h4" kind={kind} count={group.length} />
            {groups.length > 0 ? (
              <Shelves part={part} entries={group} groups={groups} tiered={tiered} named={named} />
            ) : (
              <IconRow entries={group} named={named} />
            )}
          </div>
        ))}
      </div>
    </Zone>
  )
}

/** The videos as a pile of stills, the patch's own on top. */
function VideoPile({ videos }: { videos: readonly PublicVideo[] }) {
  const text = useWikiText()
  const pile = [...videos]
    .sort((a, b) => Number(b.subjectKind === "PATCH") - Number(a.subjectKind === "PATCH"))
    .slice(0, PILE)
  return (
    <Zone part="video" count={videos.length} size="few">
      <PlaceLink place={{ part: "video" }} className="wiki-patch-pile" aria-label={text("Xem video", "Watch videos")}>
        {pile.map((video, place) => (
          <span key={video.id}>
            <VideoThumbnail video={video} compact bare={place > 0} />
          </span>
        ))}
      </PlaceLink>
    </Zone>
  )
}

/**
 * The first tab of a patch: everything it changed on one board, as icons. Heroes come first, those it brings or remakes
 * as art and the others as faces sorted by what was done to them; then each part of the armory in the shape its things
 * have in the game, what was fixed and the videos. The entries of one kind are parted by role or by group, each named on
 * a line over its own, and a group by tier. Every list keeps the order of the patch (`inPatchOrder`). An icon goes to its own notes, a
 * part's name to its tab, and resting on an icon says what happened to it.
 */
export function PatchOverview({
  heroes,
  armory,
  fixes,
  videos,
}: {
  heroes: readonly HeroEntry[]
  armory: readonly { part: PatchPart; entries: readonly ArmoryEntry[]; groups: readonly ArmoryGroup[] }[]
  fixes: readonly FixEntry[]
  videos: readonly PublicVideo[]
}) {
  const text = useWikiText()
  const { open } = usePatchPlaces()
  const noted = <T extends TabEntry & { effect?: string; row: { summary?: string | null } }>(entry: T): IconEntry => ({
    ...entry,
    note: entry.effect ?? parseChangeSummary(entry.row.summary).text,
  })
  // Trays share lines, so they close the board together instead of standing alone between the parts with much to show.
  const parts = [...armory].sort(
    (a, b) => Number(fitsTray(a.entries, a.groups)) - Number(fitsTray(b.entries, b.groups)),
  )
  return (
    <section
      id={OVERVIEW_ID}
      tabIndex={-1}
      className="wiki-patch-panel wiki-patch-overview"
      hidden={open !== null}
      aria-labelledby={`${OVERVIEW_ID}-title`}
    >
      <h2 id={`${OVERVIEW_ID}-title`} className="sr-only">
        {text("Tổng quan", "Overview")}
      </h2>
      {heroes.length > 0 && <Heroes heroes={heroes} />}
      {parts.map(({ part, entries, groups }) => (
        <Icons
          key={part}
          part={part}
          entries={entries.map((entry) => ({ ...noted(entry), category: entry.category, tier: entry.tier }))}
          groups={groups}
        />
      ))}
      {fixes.length > 0 && <Icons part="fixes" entries={fixes.map(noted)} />}
      {videos.length > 0 && <VideoPile videos={videos} />}
    </section>
  )
}
