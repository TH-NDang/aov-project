import { useMemo, useState, type CSSProperties } from "react"
import { useQuery } from "@tanstack/react-query"
import { HERO_HISTORY_TONES, heroHistoryFilled } from "@aov/ui/lib/hero-history"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import { heroHistoryQuery, type HeroDetail } from "../../../lib/hero-api"
import { currentScope } from "../../../lib/hero-forms"
import { heroSkinsQuery } from "../../../lib/skin-api"
import { usePatchOpener, type HeroVersion } from "./hero-version-changes"
import {
  heroTimeline,
  historyImageCaption,
  KIND_WORDS,
  momentHeading,
  momentImageShape,
  type Moment,
} from "../model/hero-history-timeline"
import "./hero-history.css"

function momentDate(moment: Moment, locale: string) {
  if (!moment.date) return null
  if (moment.precision === "YEAR") return moment.date.slice(0, 4)
  const options: Intl.DateTimeFormatOptions =
    moment.precision === "MONTH"
      ? { month: "2-digit", year: "numeric" }
      : { day: "2-digit", month: "2-digit", year: "numeric" }
  return formatCalendarDate(moment.date, options, locale)
}

function HistoryImages({ moment, onOpen }: { moment: Moment; onOpen: (index: number) => void }) {
  const text = useWikiText()
  return (
    <ul className="wiki-history-images">
      {moment.images.map((image, index) => (
        <li key={image.asset.assetId} data-shape={momentImageShape(image.asset)}>
          <button
            type="button"
            className="wiki-history-image-open"
            onClick={() => onOpen(index)}
            aria-label={`${text("Phóng to", "Enlarge")} ${image.label || moment.title}`}
          >
            {/* The source button would cover most of a small icon and cannot sit inside this button: the viewer shows it. */}
            <WikiImage
              src={image.asset.currentVersion?.url}
              alt=""
              frameWidth={momentImageShape(image.asset) === "wide" ? 224 : 96}
            />
          </button>
          {image.label && <span className="wiki-history-image-label">{image.label}</span>}
        </li>
      ))}
    </ul>
  )
}

/** The pictures of one moment, large, one at a time. */
function HistoryViewer({
  moment,
  index,
  onIndex,
  onClose,
}: {
  moment: Moment | null
  index: number
  onIndex: (index: number) => void
  onClose: () => void
}) {
  const text = useWikiText()
  const image = moment?.images[index]
  const count = moment?.images.length ?? 0
  return (
    <Dialog open={!!image} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="wiki-history-viewer" showCloseButton={false}>
        {moment && image && (
          <div className="wiki-history-viewer-body">
            <DialogTitle className="wiki-history-viewer-title">
              {image.label || moment.title}
              {count > 1 && (
                <small>
                  {index + 1}/{count}
                </small>
              )}
            </DialogTitle>
            <DialogClose className="wiki-history-viewer-close" aria-label={text("Đóng", "Close")}>
              <WikiIcon name="close" size={18} />
            </DialogClose>
            <div className="wiki-history-viewer-stage">
              <WikiImage
                key={image.asset.assetId}
                className="wiki-history-viewer-picture"
                src={image.asset.currentVersion?.url}
                media={image.asset}
                alt=""
              />
              {count > 1 && (
                <>
                  <button
                    type="button"
                    data-side="previous"
                    aria-label={text("Ảnh trước", "Previous picture")}
                    onClick={() => onIndex((index - 1 + count) % count)}
                  >
                    <WikiIcon name="chevronLeft" size={20} />
                  </button>
                  <button
                    type="button"
                    data-side="next"
                    aria-label={text("Ảnh sau", "Next picture")}
                    onClick={() => onIndex((index + 1) % count)}
                  >
                    <WikiIcon name="chevronRight" size={20} />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/**
 * The hero's story as a timeline (ADR-044): when it came out in the market read (ADR-053), the hero it replaced or its
 * former name, old looks, reworks and other moments worth remembering, oldest first. Hidden while the hero has none.
 */
export function HeroHistory({ hero, version }: { hero: HeroDetail; version: HeroVersion }) {
  const scope = useWikiContext()
  const text = useWikiText()
  const openPatch = usePatchOpener()
  const history = useQuery(heroHistoryQuery(hero.id, scope.locale, scope.region))
  const patches = useMemo(() => scope.options?.patches ?? [], [scope.options])
  // An old look that names a skin is called by that skin's name in the reader's language, from the same catalog
  // the Skins section reads, so it is asked for only when a picture names one.
  const namesSkin = !!history.data?.items.some((item) => item.images.some((image) => image.skinKey))
  const skins = useQuery({ ...heroSkinsQuery(currentScope(scope), hero.code), enabled: namesSkin })
  const moments = useMemo(() => {
    const names = new Map((skins.data?.items ?? []).map((skin) => [skin.skinKey, skin.name] as const))
    const defaultName = text("Mặc định", "Default")
    return heroTimeline(version.rows, history.data?.items ?? [], patches, history.data?.release).map((moment) =>
      moment.images.some((image) => image.skinKey)
        ? {
            ...moment,
            images: moment.images.map((image) => ({
              ...image,
              label: historyImageCaption(image, hero.code, names, defaultName),
            })),
          }
        : moment,
    )
  }, [version.rows, history.data, patches, skins.data, text, hero.code])
  const [viewing, setViewing] = useState<{ key: string; index: number } | null>(null)
  const name = hero.content.profile?.name ?? hero.code

  if (version.pending || history.isPending || !moments.length) return null

  const open = moments.find((moment) => moment.key === viewing?.key) ?? null
  return (
    <section
      id="wiki-hero-history"
      className="wiki-hero-history"
      tabIndex={-1}
      aria-labelledby="wiki-hero-history-title"
    >
      <header className="wiki-hero-section-head">
        <h2 id="wiki-hero-history-title">
          {text("Lịch sử", "History")}
          <small>{moments.length}</small>
        </h2>
      </header>
      <ol className="wiki-history-line">
        {moments.map((moment) => {
          const [vi, en] = KIND_WORDS[moment.kind]
          const date = momentDate(moment, scope.locale)
          // An old look kept without its date says so, rather than leave the stop looking unfinished.
          const undated = !date && !moment.patch ? text("Chưa rõ ngày", "Date unknown") : null
          const heading = momentHeading(moment.title, moment.kind)
          return (
            <li
              key={moment.key}
              className="wiki-history-moment"
              data-kind={moment.kind.toLowerCase()}
              data-filled={heroHistoryFilled(moment.kind) || undefined}
              style={{ "--moment-tone": HERO_HISTORY_TONES[moment.kind] } as CSSProperties}
            >
              {date && (
                <time className="wiki-history-date" dateTime={moment.date ?? undefined}>
                  {date}
                </time>
              )}
              {undated && (
                <span className="wiki-history-date" data-undated>
                  {undated}
                </span>
              )}
              <span className="wiki-history-node" aria-hidden="true" />
              <div className="wiki-history-card">
                <p className="wiki-history-meta">
                  {date && <time dateTime={moment.date ?? undefined}>{date}</time>}
                  {undated && <span className="wiki-history-meta-date">{undated}</span>}
                  <span className="wiki-history-kind">{text(vi, en)}</span>
                </p>
                {moment.formerName && (
                  <p className="wiki-history-swap">
                    <s>{moment.formerName}</s>
                    <WikiIcon name="arrow" size={14} />
                    <strong>{name}</strong>
                  </p>
                )}
                {heading && <h3>{heading}</h3>}
                {moment.body && <p className="wiki-history-body">{moment.body}</p>}
                {moment.images.length > 0 && (
                  <HistoryImages moment={moment} onOpen={(index) => setViewing({ key: moment.key, index })} />
                )}
                {(moment.patch || moment.sourceUrl) && (
                  <p className="wiki-history-links">
                    {moment.patch && moment.patch.published && (
                      <button type="button" onClick={() => openPatch(moment.patch!)}>
                        <WikiIcon name="patch" size={14} />
                        {text("Xem bản này", "Open this version")}
                      </button>
                    )}
                    {moment.sourceUrl && (
                      <a href={moment.sourceUrl} target="_blank" rel="noopener noreferrer">
                        <WikiIcon name="external" size={14} />
                        {text("Nguồn", "Source")}
                      </a>
                    )}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      <HistoryViewer
        moment={open}
        index={viewing?.index ?? 0}
        onIndex={(index) => setViewing((current) => current && { ...current, index })}
        onClose={() => setViewing(null)}
      />
    </section>
  )
}
