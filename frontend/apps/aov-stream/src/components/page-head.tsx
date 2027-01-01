import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import type { Official } from "../lib/official"
import { OfficialName } from "./official-name"
import { NameTag } from "./two-length-name"
import { useBarName } from "./page-bar"
import { PlaceBar } from "./place-trail"
import { RegionMark } from "./region-mark"
import { Stage, type StageLight } from "./stage"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./page-head.css"

/** A number a page is known by and what it counts; a `title` is gold. */
export type HeadFigure = { value: string; label: string; title?: boolean }

/**
 * Who a page is, drawn like a member page: a cover across the top (the page's own, or a stage lit by its picture),
 * its channels at the cover's lower right, the mark over the cover's lower edge, the kicker, name, lines and the
 * page's introduction beside it with the page's buttons at the far end, then its figures under a thin line. On a phone
 * the head runs from one edge of the screen to the other, the channels stand beside the buttons, the figures read as
 * one line of words, and the page's own bar (PageBar) names where it stands; on a computer the way back stands over
 * the name, and a bar with both stays in reach once the head scrolls away.
 */
export function PageHead({
  tint,
  lights,
  coverUrl,
  mark,
  smallMark,
  title,
  tag,
  live = false,
  kicker,
  official = null,
  lines,
  figures = [],
  figuresPending = false,
  actions,
  aside,
  channels,
  description,
  region,
}: {
  /** The name the stage takes a hue from when no logo lights it. */
  tint: string
  lights: StageLight[]
  coverUrl?: string | null
  mark: ReactNode
  /** The mark beside the name once the head is scrolled away. */
  smallMark?: ReactNode
  /** The page's name. */
  title: string
  /** The short name it goes by, beside the name. */
  tag?: string | null
  live?: boolean
  /** What the page is and where it is from; left out where the page's bar already says it. */
  kicker?: ReactNode
  /** Why the page carries the official mark, after its name. */
  official?: Official | null
  /** Rows under the name, such as a player's team. */
  lines?: ReactNode
  /** Already without the ones the page does not have. */
  figures?: HeadFigure[]
  /** Whether figures the page is sure to have are still being read: their row is held, so nothing under it moves. */
  figuresPending?: boolean
  actions?: ReactNode
  /** What the page is known for, under its name. */
  aside?: ReactNode
  channels?: ReactNode
  /** The page's introduction, a few lines under the name. */
  description?: ReactNode
  /** The page's country: its flag after the name, its name on hover. */
  region?: { code: string; name: string } | null
}) {
  const { text } = useStreamLocale()
  const wide = usePageLayout() === "wide"
  const compact = usePageLayout() === "compact"
  const head = useRef<HTMLElement>(null)
  const barName = useBarName()
  return (
    <>
      <header ref={head} className="ph" data-place-head="" data-cover={coverUrl ? "" : undefined}>
        <Stage tint={tint} lights={lights} className="ph-cover">
          {coverUrl && <img className="ph-cover-image" src={coverUrl} alt="" />}
          {channels && !compact && <div className="ph-channels">{channels}</div>}
        </Stage>
        <div className="ph-identity">
          <span className="ph-mark" data-place-mark="" data-live={live || undefined}>
            {mark}
          </span>
          <div className="ph-title">
            {(kicker || live) && (
              <p className="ph-kicker">
                {kicker && <span>{kicker}</span>}
                {live && <span className="tn-live">{text("Trực tiếp", "Live")}</span>}
              </p>
            )}
            <h1 ref={barName}>
              <OfficialName
                name={title}
                official={official}
                tail={
                  (tag || region) && (
                    <>
                      {tag && <NameTag>{tag}</NameTag>}
                      {region && (
                        <Tip label={region.name} cut>
                          <span className="ph-flag" role="img" aria-label={region.name}>
                            <RegionMark code={region.code} size={compact ? 18 : 22} />
                          </span>
                        </Tip>
                      )}
                    </>
                  )
                }
              />
            </h1>
            {lines}
            {description && <HeadDescription>{description}</HeadDescription>}
            {aside}
          </div>
          {(actions || (compact && channels)) && (
            <div className="ph-actions">
              {compact && channels && <div className="ph-links">{channels}</div>}
              {actions}
            </div>
          )}
        </div>
        {figuresPending && (
          <div className="ph-figures" aria-hidden="true">
            <span className="hub-skeleton ph-figures-ghost" />
          </div>
        )}
        {!figuresPending && figures.length > 0 && (
          <dl className="ph-figures">
            {figures.map(({ value, label, title }) => (
              <div key={label} data-title={title || undefined}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>
      {wide && <PlaceBar head={head} name={title} mark={smallMark} />}
    </>
  )
}

/**
 * The introduction under the name: two lines on a phone and three on a computer, with "Show more" only when the words
 * run past them. The fold is measured, so a short introduction in long words and a long one in short words both fold
 * where the reader sees the cut.
 */
function HeadDescription({ children }: { children: ReactNode }) {
  const { text } = useStreamLocale()
  const body = useRef<HTMLParagraphElement>(null)
  const [open, setOpen] = useState(false)
  const [cut, setCut] = useState(false)
  useLayoutEffect(() => {
    const words = body.current
    if (!words || open) return
    const measure = () => setCut(words.scrollHeight > words.clientHeight + 1)
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(words)
    return () => resize.disconnect()
  }, [open, children])
  return (
    <div className="ph-description">
      <p ref={body} data-folded={!open || undefined}>
        {children}
      </p>
      {(cut || open) && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? text("Thu gọn", "Show less") : text("Xem thêm", "Show more")}
        </button>
      )}
    </div>
  )
}
