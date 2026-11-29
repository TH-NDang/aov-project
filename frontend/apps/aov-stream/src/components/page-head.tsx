import { useRef, useState, type ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { PlaceBar, PlaceTrail, type Place } from "./place-trail"
import { RegionMark } from "./region-mark"
import { Stage, type StageLight } from "./stage"
import { useStreamLocale } from "./stream-locale"
import "./page-head.css"

/** A number a page is known by and what it counts; a `title` is gold. */
export type HeadFigure = { value: string; label: string; title?: boolean }

/**
 * Who a page is, drawn like a member page: a cover across the top (the page's own, or a stage lit by its picture),
 * its channels at the cover's lower right, the mark over the cover's lower edge, the kicker, name, lines and the
 * page's introduction beside it with the page's buttons at the far end, then its figures under a thin line. On a phone the head runs from one edge
 * of the screen to the other, and the page's own bar (PageBar) names where it stands; on a computer the trail stands
 * above the head and a bar with the name stays in reach once the head scrolls away.
 */
export function PageHead({
  tint,
  lights,
  places,
  coverUrl,
  mark,
  smallMark,
  title,
  live = false,
  kicker,
  name,
  lines,
  figures = [],
  actions,
  aside,
  channels,
  description,
  descriptionLong = false,
  region,
}: {
  /** The name the stage takes a hue from when no logo lights it. */
  tint: string
  lights: StageLight[]
  /** The pages above this one. */
  places: Place[]
  coverUrl?: string | null
  mark: ReactNode
  /** The mark beside the name once the head is scrolled away. */
  smallMark?: ReactNode
  /** The page's name as plain text. */
  title: string
  live?: boolean
  /** What the page is and where it is from. */
  kicker: ReactNode
  name: ReactNode
  /** Rows under the name, such as a player's team. */
  lines?: ReactNode
  /** Already without the ones the page does not have. */
  figures?: HeadFigure[]
  actions?: ReactNode
  /** What the page is known for, under its name. */
  aside?: ReactNode
  channels?: ReactNode
  /** The page's introduction, a few lines under the name. */
  description?: ReactNode
  /** Long enough to fold behind "Show more". */
  descriptionLong?: boolean
  /** The page's country: its flag after the name, its name on hover. */
  region?: { code: string; name: string } | null
}) {
  const { text } = useStreamLocale()
  const wide = usePageLayout() === "wide"
  const compact = usePageLayout() === "compact"
  const head = useRef<HTMLElement>(null)
  return (
    <>
      {!compact && <PlaceTrail places={places} />}
      <header ref={head} className="ph" data-place-head="" data-cover={coverUrl ? "" : undefined}>
        <Stage tint={tint} lights={lights} className="ph-cover">
          {coverUrl && <img className="ph-cover-image" src={coverUrl} alt="" />}
          {channels && <div className="ph-channels">{channels}</div>}
        </Stage>
        <div className="ph-identity">
          <span className="ph-mark" data-place-mark="" data-live={live || undefined}>
            {mark}
          </span>
          <div className="ph-title">
            <p className="ph-kicker">
              <span>{kicker}</span>
              {live && <span className="tn-live">{text("Trực tiếp", "Live")}</span>}
            </p>
            <h1>
              <span>{name}</span>
              {region && (
                <span className="ph-flag" title={region.name} role="img" aria-label={region.name}>
                  <RegionMark code={region.code} size={22} />
                </span>
              )}
            </h1>
            {lines}
            {description && <HeadDescription long={descriptionLong}>{description}</HeadDescription>}
            {aside}
          </div>
          {actions && <div className="ph-actions">{actions}</div>}
        </div>
        {figures.length > 0 && (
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
      {wide && <PlaceBar head={head} places={places} name={title} mark={smallMark} />}
    </>
  )
}

/** The introduction under the name: three lines at most until the reader asks for the rest. */
function HeadDescription({ long, children }: { long: boolean; children: ReactNode }) {
  const { text } = useStreamLocale()
  const [open, setOpen] = useState(false)
  return (
    <div className="ph-description">
      <p data-folded={(long && !open) || undefined}>{children}</p>
      {long && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? text("Thu gọn", "Show less") : text("Xem thêm", "Show more")}
        </button>
      )}
    </div>
  )
}
