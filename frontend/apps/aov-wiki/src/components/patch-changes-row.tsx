import { changeKindLabel, changeKindRank, changeKindTone } from "@aov/ui/lib/change-kinds"
import { Fragment, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router"
import { LocalTime } from "@aov/ui/components/local-time"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiContext, wikiText, type WikiPatch } from "../context/wiki-context"
import { changeShortWord } from "../lib/change-short-word"
import { patchAgo, patchDayLabel } from "../lib/patch-day-label"
import { patchNotesPath } from "../lib/test-build"
import { ChangeKindMark, ChangeTally } from "./change-tag"
import { WikiIcon } from "./wiki-icon"
import { WikiImage } from "./wiki-image"
import "./patch-changes-row.css"

export type ChangedSubject = {
  id: string
  name: string
  kind?: string
  image?: string
  href?: string
  open?: (button: HTMLButtonElement) => void
}
/** The changed subjects grouped by kind, in the order readers look for, each group by name. */
export function groupedChanges<T extends ChangedSubject>(entries: readonly T[], locale: string) {
  const byKind = new Map<string, T[]>()
  for (const entry of entries) byKind.set(entry.kind ?? "", [...(byKind.get(entry.kind ?? "") ?? []), entry])
  return [...byKind]
    .sort(([a], [b]) => changeKindRank(a) - changeKindRank(b) || a.localeCompare(b))
    .map(([kind, list]) => ({ kind, list: list.sort((a, b) => a.name.localeCompare(b.name, locale)) }))
}

/**
 * The title of a list of changes and the notes it leads to: the version on screen by its day, or the whole season when
 * a season is read without a version. `short` names only the version or the season, for a line that adds its count.
 */
export function PatchChangesTitle({ short = false }: { short?: boolean }) {
  const { locale, patchVariantId, seasonId, options, region, regions, shownPatch: patch } = useWikiContext()
  const wholeSeason = !!seasonId && !patchVariantId
  const season = options?.seasons.find((item) => item.id === seasonId)?.displayName
  const day = patch?.regionalDate
  if (wholeSeason && short)
    return season ? wikiText(locale, `Mùa ${season}`, `Season ${season}`) : wikiText(locale, "Mùa này", "This season")
  if (wholeSeason) return wikiText(locale, `Thay đổi trong mùa ${season ?? ""}`, `Changed in ${season ?? "the season"}`)
  if (patch?.onTest)
    return short
      ? wikiText(locale, "Bản thử nghiệm", "Test build")
      : wikiText(locale, "Thay đổi ở bản thử nghiệm", "Changed in the test build")
  if (!day && short) return wikiText(locale, "Bản này", "This version")
  if (!day) return wikiText(locale, "Thay đổi ở bản này", "Changed in this version")
  return (
    <>
      {short ? wikiText(locale, "Bản ", "Version ") : wikiText(locale, "Thay đổi ở bản ", "Changed in version ")}
      <LocalTime
        value={day}
        sourceTimeZone={regions.find((market) => market.code === region)?.timeZone}
        label={(zone) => {
          const year = patchDayLabel(day, zone, "year")
          // Alone on its line the day of another year needs its year.
          return patchDayLabel(day, zone) + (short && year !== String(new Date().getFullYear()) ? `/${year}` : "")
        }}
      />
    </>
  )
}

/** How long ago the version on screen came out, on the market's calendar; nothing for a season or a test build. */
export function PatchAgo({ patch }: { patch?: Pick<WikiPatch, "regionalDate" | "onTest"> }) {
  const { locale, region, regions } = useWikiContext()
  if (!patch?.regionalDate || patch.onTest) return null
  return patchAgo(patch.regionalDate, regions.find((market) => market.code === region)?.timeZone ?? "UTC", locale)
}

/** Where the full notes of the changes on screen are: the season's list of versions, or the version's own notes. */
export function usePatchNotesPath() {
  const { patchVariantId, seasonId, shownPatch } = useWikiContext()
  if (seasonId && !patchVariantId) return "/updates"
  return shownPatch && patchNotesPath(shownPatch)
}

/** A change kind as readers see it: its mark and its name. */
export function ChangeKindLabel({ kind, size = 18 }: { kind: string; size?: number }) {
  const { locale } = useWikiContext()
  return (
    <span className="inline-flex items-center gap-1.5">
      <ChangeKindMark kind={kind} size={size} />
      {changeKindLabel(kind, locale)}
    </span>
  )
}

/**
 * How many chips of a row fit before its closing link, and where the last of them ends, so the link can follow it.
 * Measured again whenever the row or the link changes size. The link reads longer once it has to count the chips left
 * out, so both of its lengths are taken into account.
 */
function useFittingChips(enabled: boolean, total: number, signature: string) {
  const row = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<{ fit: number; edge?: number }>({ fit: total })
  useLayoutEffect(() => {
    const node = row.current
    const track = node?.firstElementChild
    if (!enabled || !node || !track) return
    const measure = () => {
      const chips = [...node.querySelectorAll<HTMLElement>("[data-chip]")]
      if (!chips.length) return
      const tail = node.querySelector<HTMLElement>("[data-tail]")
      const count = node.querySelector<HTMLElement>("[data-rest]")
      const gap = Number.parseFloat(getComputedStyle(node).columnGap) || 0
      const start = node.getBoundingClientRect().left
      const end = (chip: HTMLElement) => chip.getBoundingClientRect().right - start
      const countWidth = count?.offsetWidth ?? 0
      const linkWidth = (tail?.offsetWidth ?? 0) - (count?.dataset.rest === "shown" ? countWidth : 0)
      const everyChipFits = end(chips[chips.length - 1]) <= node.clientWidth - (linkWidth ? linkWidth + gap : 0)
      const fitting = everyChipFits
        ? chips
        : chips.filter((chip) => end(chip) <= node.clientWidth - linkWidth - countWidth - gap)
      const fit = fitting.length
      const edge = everyChipFits || !fit ? undefined : Math.ceil(end(fitting[fit - 1]))
      setState((current) => (current.fit === fit && current.edge === edge ? current : { fit, edge }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    observer.observe(track)
    // Names are measured in the page's font, which can arrive after the first layout.
    void document.fonts?.ready.then(measure)
    return () => observer.disconnect()
  }, [enabled, signature])
  return enabled ? { row, fit: Math.min(state.fit, total), edge: state.edge } : { row, fit: total, edge: undefined }
}

/**
 * What the version on screen changed in this list, grouped by kind of change, with the link to the notes closing the
 * row. A wide page shows the chips that fit one row and counts the rest in that link; a compact page scrolls the row
 * sideways under the version's own line, which holds the link to the notes. A list that marks its changed entries
 * itself passes `children` to stand in for the chips.
 */
export function PatchChangesRow({
  entries,
  children,
  pending = false,
  failed = false,
  retry,
}: {
  entries: ChangedSubject[]
  /** What the row shows in place of the names of the changed entries, for a list that marks them in place. */
  children?: ReactNode
  /** Holds the row's place while the changes load, so the list below does not move when they arrive. */
  pending?: boolean
  failed?: boolean
  retry?: () => void
}) {
  const { locale, href } = useWikiContext()
  const wide = usePageLayout() === "wide"
  const titleId = useId()
  const notesPath = usePatchNotesPath()
  const groups = groupedChanges(entries, locale)
  const chips = groups.flatMap((group) => group.list)
  const place = new Map(chips.map((chip, index) => [chip.id, index]))
  // A row of the list's own has no chips to fit, so its link never counts any left out.
  const { row, fit, edge } = useFittingChips(
    wide && !children,
    chips.length,
    `${locale} ${chips.map((chip) => chip.id).join()}`,
  )
  if (!entries.length && !failed && !pending) return null

  const left = chips.length - fit
  // A season gathers the changes of several versions, so its notes are the whole list of them.
  const notes = wide && notesPath && (
    <Link className="wiki-changes-notes" to={href(notesPath)} data-tail="">
      {/* Kept measurable while unused, so the row knows how long the link gets before it has to cut a chip. */}
      <span data-rest={left ? "shown" : "spare"} aria-hidden={!left || undefined}>
        {wikiText(locale, `+${left || chips.length} khác`, `+${left || chips.length} more`)}
      </span>
      {wikiText(locale, "Xem ghi chú đầy đủ", "Read the full notes")}
      <WikiIcon name="arrow" size={16} />
    </Link>
  )

  // Every kind with its count, so the row's whole content is told even when its chips do not all fit.
  const tally = (
    <ChangeTally
      explain
      compact={!wide}
      kinds={new Map(groups.flatMap(({ kind, list }) => (kind ? [[kind, list.length] as const] : [])))}
    />
  )

  return (
    <section className="wiki-changes" aria-labelledby={titleId} aria-busy={pending || undefined}>
      {/* On a phone the version's own line stands right above (VersionHead), so the title is for screen readers. */}
      <header className={wide ? "wiki-changes-heading" : "sr-only"}>
        <h2 id={titleId}>
          <PatchChangesTitle />
        </h2>
        {chips.length > 0 && <small>{chips.length}</small>}
        {wide && tally}
      </header>
      {/* A phone has no heading line, so the tally stands on its own over the chips: a tap on it explains the tags. */}
      {!wide && chips.length > 0 && <div className="wiki-changes-tally">{tally}</div>}
      {chips.length > 0 && children ? (
        <div className="wiki-changes-row">
          {children}
          {notes}
        </div>
      ) : chips.length > 0 ? (
        <div ref={row} className="wiki-changes-row">
          {/* A wide row ends where its last whole chip ends, so the link follows the chips without a gap. */}
          <div className="wiki-changes-track" style={{ maxWidth: edge }}>
            {groups.map(({ kind, list }) => {
              const tone = kind ? changeKindTone(kind) : undefined
              return (
                <Fragment key={kind}>
                  {kind && (
                    <span
                      className="wiki-changes-kind"
                      data-tone={tone}
                      data-cut={place.get(list[0].id)! >= fit || undefined}
                      aria-hidden="true"
                    >
                      <ChangeKindMark kind={kind} size={18} />
                      {changeShortWord(kind, locale)}
                    </span>
                  )}
                  {list.map((entry) => {
                    const chip = {
                      className: "wiki-changes-chip",
                      "data-chip": "",
                      "data-tone": tone,
                      "data-cut": place.get(entry.id)! >= fit || undefined,
                    }
                    const body = (
                      <>
                        {entry.image && (
                          <span className="wiki-changes-art">
                            <WikiImage frameWidth={64} src={entry.image} alt="" />
                          </span>
                        )}
                        {entry.name}
                        {kind && <span className="sr-only">, {changeKindLabel(kind, locale)}</span>}
                      </>
                    )
                    return entry.href ? (
                      <Link key={entry.id} to={entry.href} {...chip}>
                        {body}
                      </Link>
                    ) : entry.open ? (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={(event) => entry.open?.(event.currentTarget)}
                        {...chip}
                      >
                        {body}
                      </button>
                    ) : (
                      <span key={entry.id} {...chip}>
                        {body}
                      </span>
                    )
                  })}
                </Fragment>
              )
            })}
          </div>
          {notes ||
            (wide && left > 0 && (
              <span className="wiki-changes-rest" data-tail="">
                <span data-rest="shown">{wikiText(locale, `+${left} khác`, `+${left} more`)}</span>
              </span>
            ))}
        </div>
      ) : (
        pending && (
          <div className="wiki-changes-loading" role="status">
            <span className="sr-only">{wikiText(locale, "Đang tải thay đổi", "Loading changes")}</span>
            <span />
            <span />
            <span />
            <span />
          </div>
        )
      )}
      {failed && (
        <p className="wiki-changes-failed" role="status">
          {wikiText(locale, "Chưa tải được hết ghi nhận thay đổi.", "Some patch changes could not be loaded.")}{" "}
          <button type="button" onClick={retry}>
            {wikiText(locale, "Thử lại", "Retry")}
          </button>
        </p>
      )}
    </section>
  )
}
