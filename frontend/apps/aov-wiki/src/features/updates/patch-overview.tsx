import type { CSSProperties, ReactNode } from "react"
import { changeKindLabel, changeKindRank, changeKindTone } from "@aov/ui/lib/change-kinds"
import { ChangeKindMark } from "../../components/change-tag"
import type { PublicVideo } from "../../components/videos/video-model"
import { VideoThumbnail } from "../../components/videos/video-player"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { PATCH_PART_NAMES, type PatchPart } from "../../lib/patch-address"
import { parseChangeSummary } from "../../lib/wiki-change-format"
import type { ArmoryEntry } from "./patch-armory"
import type { FixEntry } from "./patch-fixes"
import type { HeroEntry } from "./patch-hero-notes"
import { PatchKind } from "./patch-kind"
import { PlaceLink } from "./patch-place-link"
import { PatchPartIcon, type TabEntry } from "./patch-tabs"
import { OVERVIEW_ID, usePatchPlaces } from "./use-patch-place"
import "./patch-overview.css"

/** What a patch brings or makes anew leads the overview with its art; what it tunes follows as faces. */
const LEADS = new Set(["RELEASE", "NEW_FORM", "REWORK"])
/** This many leads or fewer stand beside the faces; more take a line of their own. */
const LEADS_BESIDE = 2
/** This many entries of the armory or fewer keep their names under them; more are sorted by kind, their names on hover. */
const NAMED = 10
/** How many stills lie on the pile of the videos. */
const PILE = 3
/** How much of a note the card of an icon holds. */
const NOTE = 150

type IconEntry = TabEntry & { note?: string }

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
                <ul className="wiki-patch-icons">
                  {group.map((entry) => (
                    <li key={entry.id}>
                      <EntryIcon entry={{ ...entry, note: entry.summary }} named />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </Zone>
  )
}

function Icons({ part, entries }: { part: PatchPart; entries: readonly IconEntry[] }) {
  const many = entries.length > NAMED
  const size = many ? "many" : entries.length > 4 ? "some" : "few"
  return (
    <Zone part={part} count={entries.length} size={size}>
      {many ? (
        <div className="wiki-patch-groups">
          {byKind(entries).map(([kind, group]) => (
            <div key={kind} className="wiki-patch-group">
              <PatchKind as="h4" kind={kind} count={group.length} />
              <ul className="wiki-patch-icons">
                {group.map((entry) => (
                  <li key={entry.id}>
                    <EntryIcon entry={entry} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <ul className="wiki-patch-icons">
          {[...entries]
            .sort((a, b) => changeKindRank(kindOf(a)) - changeKindRank(kindOf(b)))
            .map((entry) => (
              <li key={entry.id}>
                <EntryIcon entry={entry} named marked />
              </li>
            ))}
        </ul>
      )}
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
 * have in the game, what was fixed and the videos. An icon goes to its own notes, a part's name to its tab, and resting
 * on an icon says what happened to it.
 */
export function PatchOverview({
  heroes,
  armory,
  fixes,
  videos,
}: {
  heroes: readonly HeroEntry[]
  armory: readonly { part: PatchPart; entries: readonly ArmoryEntry[] }[]
  fixes: readonly FixEntry[]
  videos: readonly PublicVideo[]
}) {
  const text = useWikiText()
  const { open } = usePatchPlaces()
  const noted = <T extends TabEntry & { effect?: string; row: { summary?: string | null } }>(entry: T): IconEntry => ({
    ...entry,
    note: entry.effect ?? parseChangeSummary(entry.row.summary).text,
  })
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
      {armory.map(({ part, entries }) => (
        <Icons key={part} part={part} entries={entries.map(noted)} />
      ))}
      {fixes.length > 0 && <Icons part="fixes" entries={fixes.map(noted)} />}
      {videos.length > 0 && <VideoPile videos={videos} />}
    </section>
  )
}
