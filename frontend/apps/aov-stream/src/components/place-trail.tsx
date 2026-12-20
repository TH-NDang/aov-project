import { useEffect, useState, type ReactNode, type RefObject } from "react"
import { Link, type LinkProps } from "react-router"
import { GameIcon, type GameIconName } from "@aov/ui/components/game-icons"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { lastPeopleList, PEOPLE_PLACE_NAME } from "../lib/people-lists"
import { useWayUp } from "../lib/use-way-up"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./place-trail.css"

/** A page above the one being read, the nearest last. */
export type Place = { to: string; name: string; short?: string | null; mark?: ReactNode }

/** A page beside the one being read. */
export type Step = { to: string; name: string }

/** The sections of the bar, which every trail starts from. */
export function useSections() {
  const { text } = useStreamLocale()
  const section = (to: string, name: string, icon: GameIconName): Place => ({
    to,
    name,
    mark: <GameIcon name={icon} size={16} />,
  })
  return {
    tournaments: section("/competitions", text("Giải đấu", "Tournaments"), "trophy-cup"),
    feed: section("/", text("Bảng tin", "Feed"), "newspaper"),
    people: section(lastPeopleList(), text(...PEOPLE_PLACE_NAME), "three-friends"),
  }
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
 * Where a page stands: the pages above it, each of which it leads to, back to where the reader left it if they came
 * from it, then the page itself when its head does not name it or another one can be chosen in its place. `steps` lead
 * to the pages beside it. A phone has no trail of places: one way back, "‹" and the page just above, as the bar of a
 * page of its own has.
 */
export function PlaceTrail({ places, current, steps }: { places: Place[]; current?: ReactNode; steps?: ReactNode }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const up = places.at(-1)
  if (compact)
    return (
      <nav className="wy" aria-label={text("Vị trí của trang", "Where this page is")}>
        {up && (
          <Tip label={up.name}>
            <UpLink className="wy-back" to={up.to}>
              <StreamIcon name="chevronLeft" size={20} />
              {up.mark && <span className="wy-back-mark">{up.mark}</span>}
              <span>{up.short || up.name}</span>
            </UpLink>
          </Tip>
        )}
        {current && <span className="wy-back-current">{current}</span>}
        {steps}
      </nav>
    )
  return (
    <nav className="wy" aria-label={text("Vị trí của trang", "Where this page is")}>
      <ol className="wy-trail">
        {places.map((place, at) => (
          <li key={at}>
            <Tip label={place.short && place.short !== place.name ? place.name : undefined}>
              <UpLink to={place.to}>
                {place.mark}
                <span>{place.short || place.name}</span>
              </UpLink>
            </Tip>
          </li>
        ))}
        {current && <li aria-current="page">{current}</li>}
      </ol>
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
 * The head of a page once it has been scrolled away, on a wide layout: the way up, the page's own name, which goes back
 * to the top, its `tabs` and its `steps`. With tabs it stands under the head from the start and stays in reach; without
 * them it comes when the head goes.
 */
export function PlaceBar({
  head,
  places,
  name,
  whole,
  mark,
  tabs,
  steps,
}: {
  head: RefObject<HTMLElement | null>
  places: Place[]
  name: string
  /** The whole name, when `name` is a short form of it. */
  whole?: string
  mark?: ReactNode
  tabs?: ReactNode
  steps?: ReactNode
}) {
  const { text } = useStreamLocale()
  const passed = usePassed(head)
  const up = places.at(-1)
  // The foot of the dark head while the head is in view; on its own it takes the colours of the page.
  const foot = !!tabs && !passed
  return (
    <div
      className={foot ? "wy-bar tn-night" : "wy-bar"}
      data-foot={foot || undefined}
      data-passed={passed || undefined}
      data-tabs={!!tabs || undefined}
    >
      <div className="wy-bar-inner">
        <div className="wy-bar-place" inert={!passed}>
          {up && (
            <Tip label={up.name}>
              <UpLink className="wy-bar-up" to={up.to} aria-label={up.name}>
                {up.mark ?? (up.short || up.name)}
              </UpLink>
            </Tip>
          )}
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
