import { useEffect, useState, type ReactNode, type RefObject } from "react"
import { Link, useNavigate, type LinkProps } from "react-router"
import { useWayOut, useWayUp } from "../lib/use-way-up"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./place-trail.css"

/** The page above the one being read. */
export type Place = {
  to: string
  name: string
  short?: string | null
  mark?: ReactNode
}

/** A page beside the one being read. */
export type Step = { to: string; name: string }

/** The tournaments, the page above every competition and circuit. */
export function useTournamentsPlace(): Place {
  const { text } = useStreamLocale()
  return { to: "/competitions", name: text("Giải đấu", "Tournaments") }
}

/**
 * A link up to a page above: where the reader came down from it, a step back through the history, so that it stands
 * as they left it, scrolled where they were; otherwise it opens the page anew. A click that asks for another tab or
 * window opens it as any link does.
 */
export function UpLink({ to, ...props }: Omit<LinkProps, "to" | "onClick"> & { to: string }) {
  const wayUp = useWayUp()
  return (
    <Link
      {...props}
      to={to}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        const back = wayUp(to)
        if (!back) return
        event.preventDefault()
        back()
      }}
    />
  )
}

/**
 * The page above on a computer, by its mark and name, in a line the head has anyway. It says what the page belongs to and
 * leads there; it carries no arrow, since going back is the browser's own there and leads to the page before, which may be
 * another one. A page whose place the main tabs already show has none.
 */
export function PlaceLink({ up }: { up: Place }) {
  const name = up.short || up.name
  return (
    <Tip label={name !== up.name ? up.name : undefined}>
      <UpLink className="wy-up" to={up.to}>
        {up.mark && <span className="wy-back-mark">{up.mark}</span>}
        <span>{name}</span>
      </UpLink>
    </Tip>
  )
}

/** The head of a list under a section, on a computer: its name and its first filters on one line. */
export function PlaceTitle({ name, children }: { name: string; children?: ReactNode }) {
  return (
    <div className="wy-titled">
      <h1>{name}</h1>
      <div className="wy-titled-filters">{children}</div>
    </div>
  )
}

/** "‹" of a phone: the page the reader came from, as they left it, or the page above where the visit began here. */
export function PhoneBack({ up, className = "wy-arrow" }: { up: Place; className?: string }) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const wayOut = useWayOut()
  const label = text("Trở lại", "Back")
  return (
    <Tip label={label}>
      <button
        type="button"
        className={className}
        aria-label={label}
        onClick={() => (wayOut() ?? (() => void navigate(up.to)))()}
      >
        <StreamIcon name="chevronLeft" size={22} />
      </button>
    </Tip>
  )
}

/**
 * The line over the head on a phone: "‹" back to the page before, then the page above by its mark and name. `steps` lead
 * to the pages beside this one.
 */
export function PhoneWayBack({ up, steps }: { up: Place; steps?: ReactNode }) {
  const { text } = useStreamLocale()
  return (
    <nav className="wy" aria-label={text("Vị trí của trang", "Where this page is")}>
      <span className="wy-lead">
        <PhoneBack up={up} />
        <Tip label={up.name}>
          <UpLink className="wy-back" to={up.to}>
            {up.mark && <span className="wy-back-mark">{up.mark}</span>}
            <span>{up.short || up.name}</span>
          </UpLink>
        </Tip>
      </span>
      {steps}
    </nav>
  )
}

/** The pages before and after this one, in the order their list gives them. */
export function PlaceSteps({ label, before, after }: { label: string; before?: Step | null; after?: Step | null }) {
  const { text } = useStreamLocale()
  if (!before && !after) return null
  return (
    <div className="wy-steps" role="group" aria-label={label}>
      {before ? (
        <Tip label={before.name} cut>
          <Link to={before.to} rel="prev" aria-label={text(`Trước: ${before.name}`, `Previous: ${before.name}`)}>
            <StreamIcon name="chevronLeft" size={16} />
            <span>{before.name}</span>
          </Link>
        </Tip>
      ) : (
        <i aria-hidden="true">
          <StreamIcon name="chevronLeft" size={16} />
        </i>
      )}
      {after ? (
        <Tip label={after.name} cut>
          <Link to={after.to} rel="next" aria-label={text(`Sau: ${after.name}`, `Next: ${after.name}`)}>
            <span>{after.name}</span>
            <StreamIcon name="chevronRight" size={16} />
          </Link>
        </Tip>
      ) : (
        <i aria-hidden="true">
          <StreamIcon name="chevronRight" size={16} />
        </i>
      )}
    </div>
  )
}

/** Whether `head` has been scrolled away above the bar of the app, or above `reach` from the top of the window. */
export function usePassed(head: RefObject<HTMLElement | null>, reach?: number) {
  const [passed, setPassed] = useState(false)
  useEffect(() => {
    const element = head.current
    if (!element) return
    const bar = reach ?? (Number.parseFloat(getComputedStyle(element).getPropertyValue("--hub-topbar")) || 56)
    const watch = new IntersectionObserver(
      ([entry]) => setPassed(!entry!.isIntersecting && entry!.boundingClientRect.bottom <= bar + 1),
      { rootMargin: `-${bar + 1}px 0px 0px 0px` },
    )
    watch.observe(element)
    return () => watch.disconnect()
  }, [head, reach])
  return passed
}

/**
 * The head of a page once it has been scrolled away, on a wide layout: the page's own name, which goes back to the
 * top, its `tabs` and its `steps`. With tabs it stands under the head from the start and stays in reach; without
 * them it comes when the head goes.
 */
export function PlaceBar({
  head,
  name,
  whole,
  mark,
  tabs,
  steps,
}: {
  head: RefObject<HTMLElement | null>
  name: string
  /** The whole name, when `name` is a short form of it. */
  whole?: string
  mark?: ReactNode
  tabs?: ReactNode
  steps?: ReactNode
}) {
  const { text } = useStreamLocale()
  const passed = usePassed(head)
  // The foot of the head while the head is in view, in the head's ground; on its own it takes the bar's.
  const foot = !!tabs && !passed
  return (
    <div
      className="wy-bar"
      data-foot={foot || undefined}
      data-passed={passed || undefined}
      data-tabs={!!tabs || undefined}
    >
      <div className="wy-bar-inner">
        <div className="wy-bar-place" inert={!passed}>
          <Tip label={text("Về đầu trang", "Back to the top")}>
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
              {mark}
              <Tip label={whole && whole !== name ? whole : undefined}>
                <span>{name}</span>
              </Tip>
            </button>
          </Tip>
        </div>
        {tabs}
        {steps && (
          <div className="wy-bar-steps" inert={!passed}>
            {steps}
          </div>
        )}
      </div>
    </div>
  )
}
