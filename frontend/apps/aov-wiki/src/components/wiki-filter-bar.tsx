import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode, type Ref } from "react"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { useWikiContext, wikiText } from "../context/wiki-context"
import { pinnedLine } from "../lib/pinned-line"
import { WikiIcon } from "./wiki-icon"
import "./wiki-filter-bar.css"

/**
 * Marks a pinned filter bar once the page has scrolled under it, so it takes the header's solid fill only while it
 * covers the list. The marker is an empty element placed right before the bar, or else the element before it: once
 * its foot has passed the bar's pinned line, the bar is pinned. A scroll listener rather than an intersection
 * observer, because a jump (a letter of a rail, a restored scroll) moves the marker from below the screen to above it
 * without ever crossing it.
 */
export function usePinnedFilterBar(
  active: boolean,
  onPinned?: (pinned: boolean) => void,
  /** Changes when the bar is drawn anew, such as on a switch of layout. */
  drawn?: unknown,
) {
  const bar = useRef<HTMLDivElement>(null)
  const marker = useRef<HTMLSpanElement>(null)
  const told = useRef(onPinned)
  useEffect(() => {
    told.current = onPinned
  })
  useEffect(() => {
    const element = bar.current
    const start = marker.current ?? element?.previousElementSibling
    if (!active || !element || !start) return
    let line = 0
    let frame = 0
    let pinned: boolean | undefined
    const update = () => {
      frame = 0
      const now = start.getBoundingClientRect().bottom < line
      if (now === pinned) return
      pinned = now
      element.toggleAttribute("data-stuck", now)
      told.current?.(now)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const measure = () => {
      line = pinnedLine(element)
      update()
    }
    measure()
    // Capture catches a scroll of any element, whichever box ends up scrolling the page.
    document.addEventListener("scroll", schedule, { capture: true, passive: true })
    window.addEventListener("resize", measure)
    return () => {
      document.removeEventListener("scroll", schedule, { capture: true })
      window.removeEventListener("resize", measure)
      cancelAnimationFrame(frame)
      if (pinned) told.current?.(false)
    }
  }, [active, drawn])
  return { bar, marker }
}

/**
 * The filters of a list on a phone, as one slim line of framed fields pinned under the header, over the list it
 * narrows (owner, 19/12/2026, on the hero library; 20/12/2026: the same bar on every list with filters). Each field
 * shows what is chosen and opens a short sheet from the bottom with only its own choices. The bar never moves itself:
 * the header slides it to the top of the screen and back as it tucks away (`data-under-header`). A row that belongs to
 * the filters, such as the letters of a list in sections, rides under the fields.
 */
export function WikiFilterBar({
  ref,
  label,
  children,
  below,
  tabs = false,
}: {
  ref?: Ref<HTMLDivElement>
  label: string
  /** The fields, `WikiFilterField` and `WikiFilterClear`. */
  children: ReactNode
  /** A row pinned with the fields, under them. */
  below?: ReactNode
  /** The bar holds a row of tabs rather than fields: they stand on its foot, from edge to edge. */
  tabs?: boolean
}) {
  return (
    <div ref={ref} className="wiki-filter-bar" data-tabs={tabs || undefined} data-under-header>
      <div className="wiki-filter-bar-plate" role="group" aria-label={label}>
        {children}
      </div>
      {below && <div className="wiki-filter-bar-below">{below}</div>}
    </div>
  )
}

/** The bar while the list's code loads: as many empty fields as it will hold, so nothing moves when they arrive. */
export function WikiFilterBarWaiting({ fields }: { fields: number }) {
  return (
    <div className="wiki-filter-bar" data-under-header aria-hidden="true">
      <div className="wiki-filter-bar-plate">
        {Array.from({ length: fields }, (_, index) => (
          <span key={index} className="wiki-filter-field" data-waiting="" />
        ))}
      </div>
    </div>
  )
}

/**
 * One field of the bar: a mark, the name of what it filters or of what is chosen, and how many are chosen when more
 * than one is. A field that holds a choice is lit with the accent. Other props go to the button, so it can be the
 * trigger of a picker of its own.
 */
export function WikiFilterField({
  ref,
  mark,
  name,
  count = 0,
  chosen = false,
  markOnly = false,
  ...button
}: {
  ref?: Ref<HTMLButtonElement>
  mark?: ReactNode
  name: ReactNode
  /** How many choices it holds; shown from two. */
  count?: number
  chosen?: boolean
  /** The mark says it all (a rank badge reads its rank), so the name is only read out. */
  markOnly?: boolean
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "name">) {
  return (
    <button
      ref={ref}
      type="button"
      className="wiki-filter-field"
      aria-haspopup="dialog"
      data-chosen={chosen || undefined}
      data-mark-only={(!!mark && markOnly) || undefined}
      {...button}
    >
      {mark && <span className="wiki-filter-field-mark">{mark}</span>}
      <span className={!!mark && markOnly ? "sr-only" : "wiki-filter-field-name"}>{name}</span>
      {count > 1 && <b className="wiki-filter-field-count">{count}</b>}
    </button>
  )
}

/** The way back to the whole list: a square field at the end of the row, only while a filter is on. */
export function WikiFilterClear({ onClick }: { onClick: () => void }) {
  const { locale } = useWikiContext()
  return (
    <button
      type="button"
      className="wiki-filter-field"
      data-clear=""
      aria-label={wikiText(locale, "Xóa bộ lọc", "Clear filters")}
      onClick={onClick}
    >
      <WikiIcon name="close" size={18} />
    </button>
  )
}

/**
 * The sheet of one field, from the bottom. Choices apply as they are tapped. A sheet of several choices ends with a
 * way to clear them and a button saying how much of the list they leave; a sheet of one choice closes as it is made.
 */
export function WikiFilterSheet({
  open,
  onOpenChange,
  title,
  children,
  onClear,
  canClear = false,
  show,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  /** Clears this sheet's choices; with it the sheet ends with its two buttons. */
  onClear?: () => void
  canClear?: boolean
  /** The closing button's words, saying how much of the list is left, such as "Show 12 skins". */
  show?: string
}) {
  const { locale } = useWikiContext()
  return (
    <PublicDrawer open={open} onOpenChange={onOpenChange}>
      <PublicDrawerContent title={title} aria-describedby={undefined}>
        <div className="public-filter-body">{children}</div>
        {onClear && (
          <div className="public-filter-actions">
            <button type="button" disabled={!canClear} onClick={onClear}>
              {wikiText(locale, "Bỏ chọn", "Clear")}
            </button>
            <button type="button" data-primary onClick={() => onOpenChange(false)}>
              {show ?? wikiText(locale, "Xong", "Done")}
            </button>
          </div>
        )}
      </PublicDrawerContent>
    </PublicDrawer>
  )
}

export type WikiFilterOption<T extends string> = { value: T; label: string; mark?: ReactNode; hint?: string }

/** One choice among a few, as full-width rows with their marks: the one in force lit and ticked. */
export function WikiFilterChoices<T extends string>({
  label,
  options,
  value,
  onChoose,
}: {
  label: string
  options: readonly WikiFilterOption<T>[]
  value: T | null
  onChoose: (value: T) => void
}) {
  return (
    <div className="wiki-filter-choices" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          className="wiki-filter-choice"
          onClick={() => onChoose(option.value)}
        >
          {option.mark && <span className="wiki-filter-choice-mark">{option.mark}</span>}
          <span className="wiki-filter-choice-name">
            {option.label}
            {option.hint && <small>{option.hint}</small>}
          </span>
          {option.value === value && <WikiIcon name="check" size={18} />}
        </button>
      ))}
    </div>
  )
}

/** A named group of choices inside a sheet that holds more than one. */
export function WikiFilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="wiki-filter-group">
      <legend>{label}</legend>
      {children}
    </fieldset>
  )
}
