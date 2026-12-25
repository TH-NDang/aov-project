import { preloadPicture, resizedImageUrl } from "@aov/ui/lib/sized-image"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Link, useLocation, useNavigate } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useDragScroll } from "../lib/use-drag-scroll"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import { WikiImage } from "./wiki-image"
import { WikiImageCredit } from "./wiki-image-credit"
import { useWikiContext, wikiText, useWikiText } from "../context/wiki-context"
import { FeedbackDialog } from "./feedback-dialog"
import type { HeroMedia } from "../lib/hero-api"
import { SkinAcquisitionText } from "./hero-shop"
import { SkinFeatureLines } from "./skin-features"
import { OutdatedNotice } from "./videos/outdated-mark"
import { SkinVideoList, useSkinVideos } from "./videos/subject-videos"
import { VideoPlayer } from "./videos/video-player"
import type { SkinBadge, SkinEntry } from "../lib/skin-api"
import { badgePass } from "../lib/battle-pass"
import { SkinIcon } from "./skin-icon"
import { SkinMarketFacts } from "./skin-markets"
import { SkinNameMark } from "./skin-name-mark"
import { SkinPassReward, useSkinPassReward } from "./skin-pass-level"
import { releaseDateName } from "./release-names"
import { WikiIcon } from "./wiki-icon"
import "./skin-preview.css"
import { WikiTip } from "./wiki-tip"

export const skinId = (skin: SkinEntry) => `${skin.heroId}:${skin.skinKey}`

export function SkinBadgeImage({ badge, inline }: { badge?: SkinBadge; inline?: boolean }) {
  const [failed, setFailed] = useState(false)
  const image = badge?.icon?.currentVersion?.url
  if (!badge || !image || failed) return null

  return (
    <WikiImage
      className={inline ? "wiki-skin-badge wiki-skin-badge-inline" : "wiki-skin-badge"}
      placeholder={false}
      src={image}
      alt={badge.name}
      title={badge.name}
      width="72"
      height="36"
      onError={() => setFailed(true)}
    />
  )
}

/**
 * A skin's tier as the game labels it: the label's picture and name. A battle pass label (badge so-su-menh-95) is a link
 * to that pass on the Wiki's battle pass page.
 */
export function SkinTierLabel({
  badge,
  className,
  replace,
  inline,
  children,
}: {
  badge: SkinBadge
  className?: string
  /** For a link from a viewer that holds its own history entry: the page takes the entry's place. */
  replace?: boolean
  /** The label's picture sits in the line beside its name rather than over a picture's corner. */
  inline?: boolean
  /** Shown after the name, inside the label, such as an estimated rank. */
  children?: ReactNode
}) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const pass = badgePass(badge.code)
  const body = (
    <>
      <SkinBadgeImage key={badge.icon?.currentVersion?.url} badge={badge} inline={inline} />
      <span>{badge.name}</span>
    </>
  )
  if (pass === null) {
    return (
      <span className={className}>
        {body}
        {children}
      </span>
    )
  }
  return (
    <span className={className}>
      <Link
        className="wiki-skin-tier-link"
        to={href(`/battle-pass/${pass}`)}
        replace={replace}
        title={text(`Xem Sổ sứ mệnh ${pass}`, `See Battle Pass ${pass}`)}
      >
        {body}
      </Link>
      {children}
    </span>
  )
}

export function HeroHead({ skin }: { skin: SkinEntry }) {
  const [failedSource, setFailedSource] = useState<string>()
  const source = skin.heroHead?.currentVersion?.url
  if (!source || source === failedSource) return null

  return (
    <WikiImage
      className="wiki-skin-hero-head"
      src={source}
      alt=""
      width="20"
      height="20"
      onError={() => setFailedSource(source)}
    />
  )
}

export function SkinArtwork({
  skin,
  preview = false,
  card = false,
  eager = preview,
  credit = preview,
  onShown,
}: {
  skin: SkinEntry
  preview?: boolean
  /** A card is too large for the small head picture, so a skin without a portrait shows a part of its artwork. */
  card?: boolean
  eager?: boolean
  /** Whether the picture carries its own source button; off where the source is written out beside it. */
  credit?: boolean
  /** Reports which picture is on screen, as a later one takes over when the first cannot load. */
  onShown?: (media: HeroMedia | undefined) => void
}) {
  const { locale } = useWikiContext()
  const [failed, setFailed] = useState<string[]>([])
  const portrait = { kind: "portrait", media: skin.portrait }
  const head = { kind: "head", media: skin.head }
  const art = { kind: "art", media: skin.art }
  const candidates = preview ? [art, portrait, head] : card ? [portrait, art, head] : [portrait, head, art]
  const artwork = candidates.find(({ media }) => {
    const url = media?.currentVersion?.url
    return url && !failed.includes(url)
  })
  const shown = artwork?.media
  const source = shown?.currentVersion?.url
  useEffect(() => onShown?.(shown), [onShown, shown])

  if (artwork && source)
    return (
      <WikiImage
        className={
          preview
            ? `wiki-skin-preview-art wiki-skin-preview-art-${artwork.kind}`
            : `wiki-skin-art wiki-skin-art-${artwork.kind}`
        }
        src={source}
        frameWidth={preview ? 768 : card ? 128 : 96}
        focus={shown?.currentVersion?.focalPoint}
        media={credit ? shown : undefined}
        alt={preview ? `${skin.name} — ${skin.heroName}` : ""}
        width="278"
        height="436"
        loading={eager ? "eager" : "lazy"}
        onError={() => setFailed((current) => [...current, source])}
      />
    )

  // No picture is recorded: the hero's own face, dimmed, keeps the tile from reading as broken.
  return (
    <span className="wiki-skin-missing" data-preview={preview || undefined} aria-hidden={!preview || undefined}>
      {skin.heroHead?.currentVersion?.url ? (
        <HeroHead skin={skin} />
      ) : (
        <span className="wiki-skin-missing-initial" aria-hidden="true">
          {skin.name.charAt(0)}
        </span>
      )}
      {preview && <span>{wikiText(locale, "Chưa có ảnh của trang phục này", "No picture of this skin yet")}</span>}
    </span>
  )
}

/** The picture the viewer opens on. */
function previewMedia(skin: SkinEntry) {
  return [skin.art, skin.portrait, skin.head].find((media) => media?.currentVersion?.url)
}

/** The image the viewer opens first; fetched ahead of time so stepping through skins does not flash. */
export function previewSource(skin: SkinEntry) {
  return previewMedia(skin)?.currentVersion?.url
}

export function SkinPreview({
  skin,
  groups,
  open,
  onClose,
  onMove,
  heroLink = true,
}: {
  skin: SkinEntry | null
  /** The lists a reader can step through; stepping stays inside the list that holds the open skin. */
  groups: SkinEntry[][]
  open: boolean
  onClose: () => void
  onMove: (skin: SkinEntry) => void
  /** Off on the hero's own page, where the link would lead back to where the reader already is. */
  heroLink?: boolean
}) {
  const scope = useWikiContext()
  const text = useWikiText()
  const current = skin ? skinId(skin) : ""
  const list = useMemo(
    () => groups.find((group) => group.some((entry) => skinId(entry) === current)) ?? [],
    [groups, current],
  )
  const index = list.findIndex((entry) => skinId(entry) === current)
  const canStep = index >= 0 && list.length > 1
  const oneHero = list.every((entry) => entry.heroId === skin?.heroId)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const skinVideos = useSkinVideos(skin)
  // On a phone the list and its notice are a scroll away from the player; on a wide screen they stand beside it.
  const wide = usePageLayout() === "wide"
  const outdated = !wide && skinVideos.playing ? skinVideos.outdated(skinVideos.playing) : null
  const passReward = useSkinPassReward(skin)
  const [shown, setShown] = useState<{ skin: string; media?: HeroMedia }>()
  const reportShown = useCallback((media: HeroMedia | undefined) => setShown({ skin: current, media }), [current])
  const media = (shown?.skin === current ? shown.media : undefined) ?? (skin ? previewMedia(skin) : undefined)
  const sources = media?.currentVersion?.sources ?? []
  const owner = sources
    .filter((source) => !source.unverified)
    .map((source) => source.ownerName?.trim() || source.label.trim())
    .find(Boolean)

  const rail = useDragScroll<HTMLDivElement>("horizontal")

  // The open viewer is an entry of its own in the history, so the back button or gesture closes it.
  const location = useLocation()
  const navigate = useNavigate()
  const here = location.pathname + location.search + location.hash
  const inHistory = Boolean((location.state as { skinPreview?: boolean } | null)?.skinPreview)
  // idle: no entry of ours; pushing: asked for one; in: the current entry is ours.
  const entry = useRef<"idle" | "pushing" | "in">("idle")
  useEffect(() => {
    if (open && !inHistory && entry.current === "idle") {
      entry.current = "pushing"
      void navigate(here, { state: { skinPreview: true }, preventScrollReset: true })
    } else if (inHistory && entry.current === "pushing") {
      entry.current = "in"
    } else if (!inHistory && entry.current === "in") {
      // Back left the viewer's entry.
      entry.current = "idle"
      if (open) onClose()
    }
  }, [open, inHistory, here, navigate, onClose])
  /** Closes the viewer by leaving its history entry when it has one, so the history holds no stale entry. */
  const close = () => (entry.current === "in" ? void navigate(-1) : onClose())

  function step(delta: number) {
    if (canStep) onMove(list[(index + delta + list.length) % list.length])
  }

  useEffect(() => {
    if (!open || !canStep) return
    function onKey(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
      const target = event.target as HTMLElement
      // A nested feedback dialog keeps its own focus, and its text fields need the arrow keys.
      if (target !== document.body && !target.closest(".wiki-skin-preview")) return
      if (target.closest("input, textarea, select, [contenteditable='true']")) return
      event.preventDefault()
      onMove(list[(index + (event.key === "ArrowRight" ? 1 : -1) + list.length) % list.length])
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, canStep, index, list, onMove])

  useEffect(() => {
    if (!open || !canStep) return
    for (const delta of [1, -1, 2]) {
      const source = previewSource(list[(index + delta + list.length) % list.length])
      if (source) preloadPicture(source, 768)
    }
  }, [open, canStep, index, list])

  /**
   * Runs when the small picture of the skin on show enters the page or takes over from another one. The viewer's
   * content mounts a moment after it opens, which an effect on the open skin would miss.
   */
  const followThumb = useCallback((thumb: HTMLButtonElement | null) => {
    const rail = thumb?.parentElement
    if (!thumb || !rail) return
    // Only the rail moves, so choosing a skin never scrolls the viewer itself.
    rail.scrollTo({ left: thumb.offsetLeft - (rail.clientWidth - thumb.offsetWidth) / 2 })
    // The rail is one stop for the Tab key; while the focus is in it, the focus follows the skin on show.
    if (rail.contains(document.activeElement)) thumb.focus({ preventScroll: true })
  }, [])

  return (
    <Dialog
      open={open}
      // Its entry of the history is the one it opens through the router, above.
      historyEntry={false}
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent
        className={wide ? "wiki-skin-preview wiki-frame" : "wiki-skin-preview"}
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          // Return to the skin last viewed, which may be several cards away from the one that opened the viewer.
          const card = skin && document.querySelector<HTMLElement>(`[data-skin-card="${CSS.escape(skinId(skin))}"]`)
          if (card?.isConnected) {
            event.preventDefault()
            card.focus()
            card.scrollIntoView({ block: "nearest", inline: "center" })
          }
        }}
      >
        {skin && (
          <>
            <DialogClose
              className="wiki-skin-preview-close"
              aria-label={text("Đóng ảnh trang phục", "Close skin preview")}
            >
              <span className="wiki-frame-socket wiki-skin-preview-close-socket">
                <SkinIcon name="close" size={18} />
              </span>
            </DialogClose>
            <div
              className="wiki-skin-preview-image"
              onPointerDown={(event) => {
                swipe.current = event.pointerType === "mouse" ? null : { x: event.clientX, y: event.clientY }
              }}
              onPointerCancel={() => {
                swipe.current = null
              }}
              onPointerUp={(event) => {
                const start = swipe.current
                swipe.current = null
                if (!start) return
                const dx = event.clientX - start.x
                if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(event.clientY - start.y) * 1.5) step(dx < 0 ? 1 : -1)
              }}
            >
              {/* A skin with only a tall portrait leaves the stage's sides empty; a blurred copy fills them. */}
              {!skin.art?.currentVersion?.url && !skinVideos.playing && previewSource(skin) && (
                <span
                  className="wiki-skin-preview-backdrop"
                  style={{ backgroundImage: `url("${resizedImageUrl(previewSource(skin)!, 384)}")` }}
                  aria-hidden="true"
                />
              )}
              {skinVideos.playing ? (
                <VideoPlayer key={skinVideos.playing.id} video={skinVideos.playing} onEnded={skinVideos.onEnded} />
              ) : (
                <SkinArtwork key={current} skin={skin} preview credit={false} onShown={reportShown} />
              )}
              {canStep && !skinVideos.playing && (
                <>
                  <WikiTip title={text("Trang phục trước", "Previous skin")} line={text("Phím ←", "Key ←")}>
                    <button
                      type="button"
                      className="wiki-skin-preview-step"
                      data-side="previous"
                      aria-label={text("Trang phục trước", "Previous skin")}
                      onClick={() => step(-1)}
                    >
                      <span className="wiki-frame-socket wiki-skin-preview-step-socket">
                        <SkinIcon name="chevronLeft" size={22} />
                      </span>
                    </button>
                  </WikiTip>
                  <WikiTip title={text("Trang phục sau", "Next skin")} line={text("Phím →", "Key →")}>
                    <button
                      type="button"
                      className="wiki-skin-preview-step"
                      data-side="next"
                      aria-label={text("Trang phục sau", "Next skin")}
                      onClick={() => step(1)}
                    >
                      <span className="wiki-frame-socket wiki-skin-preview-step-socket">
                        <SkinIcon name="chevronRight" size={22} />
                      </span>
                    </button>
                  </WikiTip>
                </>
              )}
            </div>
            {list.length > 1 && (
              <div
                className="wiki-skin-preview-set"
                ref={rail.ref}
                {...rail.handlers}
                // The rail scrolls sideways; a drag on it never pulls the phone drawer down.
                data-vaul-no-drag=""
                role="group"
                aria-label={
                  oneHero
                    ? text(`Trang phục khác của ${skin.heroName}`, `Other skins of ${skin.heroName}`)
                    : text("Trang phục trong kết quả", "Skins in the results")
                }
              >
                {list.map((entry) => {
                  const active = skinId(entry) === current
                  const name = oneHero ? entry.name : `${entry.name} — ${entry.heroName}`
                  return (
                    <WikiTip key={skinId(entry)} title={entry.name} line={oneHero ? undefined : entry.heroName}>
                      <button
                        ref={active ? followThumb : undefined}
                        type="button"
                        className="wiki-skin-thumb"
                        aria-current={active || undefined}
                        aria-label={`${text("Xem", "View")} ${name}`}
                        tabIndex={active ? 0 : -1}
                        onClick={() => onMove(entry)}
                      >
                        <SkinArtwork skin={entry} />
                      </button>
                    </WikiTip>
                  )
                })}
              </div>
            )}
            <div className="wiki-skin-preview-info">
              {outdated && <OutdatedNotice reason={outdated} />}
              <div className="wiki-edit-heading wiki-skin-preview-heading">
                <div className="wiki-skin-preview-title">
                  <div className="wiki-skin-preview-name">
                    <DialogTitle>{skin.name}</DialogTitle>
                    <SkinNameMark skin={skin} />
                  </div>
                  {canStep && (
                    <span className="wiki-skin-preview-count" aria-live="polite">
                      <span className="sr-only">{skin.name}: </span>
                      {index + 1} / {list.length}
                    </span>
                  )}
                </div>
                <FeedbackDialog
                  target={[skin.heroName, skin.name]}
                  identity={`${skin.heroCode}/${skin.skinKey}`}
                  fields={[
                    { label: text("Tên trang phục", "Skin name"), value: skin.name },
                    { label: text("Bậc trang phục", "Skin tier"), value: skin.badge?.name ?? "" },
                  ]}
                />
              </div>
              <DialogDescription className="sr-only">
                {text("Trang phục của", "Skin for")} {skin.heroName}
              </DialogDescription>
              <dl className="wiki-skin-preview-facts">
                <div>
                  <dt>{text("Tướng", "Hero")}</dt>
                  <dd>
                    {heroLink ? (
                      <Link
                        className="wiki-skin-preview-hero"
                        to={scope.href(`/hero/${skin.heroCode}`)}
                        // The hero page takes the viewer's place in the history, so back returns to the skins.
                        replace={inHistory}
                      >
                        <HeroHead skin={skin} />
                        {skin.heroName}
                        <SkinIcon name="arrow" size={14} />
                      </Link>
                    ) : (
                      <span className="wiki-skin-preview-hero">
                        <HeroHead skin={skin} />
                        {skin.heroName}
                      </span>
                    )}
                  </dd>
                </div>
                {skin.badge && (
                  <div>
                    <dt>{text("Bậc", "Tier")}</dt>
                    <dd>
                      <SkinTierLabel className="wiki-skin-preview-tier" badge={skin.badge} replace={inHistory} />
                    </dd>
                  </div>
                )}
                {passReward && (
                  <div>
                    <dt>{text("Phần thưởng", "Reward")}</dt>
                    <dd>
                      <SkinPassReward reward={passReward} replace={inHistory} />
                    </dd>
                  </div>
                )}
                {skin.release && (
                  <div>
                    <dt>{text("Ra mắt", "Released")}</dt>
                    {/* An element, not bare text: rows whose value holds no element are hidden (see the stylesheet). */}
                    <dd>
                      <time dateTime={skin.release.releasedOn}>
                        {releaseDateName(skin.release, text, scope.locale)}
                      </time>
                      {/* The official page or video the date rests on, so a reader can check it. */}
                      {skin.release.sourceUrl && (
                        <a
                          className="wiki-skin-preview-source"
                          href={skin.release.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {text("Nguồn", "Source")}
                          <WikiIcon name="external" size={12} />
                        </a>
                      )}
                    </dd>
                  </div>
                )}
                {/* The row hides itself while no way to obtain the skin is recorded. */}
                <div>
                  <dt>{text("Cách sở hữu", "How to get it")}</dt>
                  <dd>
                    <SkinAcquisitionText
                      heroId={skin.heroId}
                      skinKey={skin.skinKey}
                      className="wiki-skin-preview-acquisition"
                    />
                  </dd>
                </div>
                <SkinMarketFacts markets={skin.markets} />
              </dl>
              <SkinFeatureLines heroId={skin.heroId} skinKey={skin.skinKey} label={text("Hiệu ứng", "Effects")} />
              {media?.currentVersion && (
                <p className="wiki-skin-preview-credit">
                  <span>
                    {text("Nguồn ảnh", "Picture source")}: {owner ?? text("chưa xác minh", "not verified yet")}
                  </span>
                  <WikiImageCredit
                    sources={sources}
                    contactHref={`/contact?assetId=${encodeURIComponent(media.assetId)}&versionId=${encodeURIComponent(media.currentVersion.versionId)}`}
                  />
                </p>
              )}
              <SkinVideoList
                videos={skinVideos.videos}
                outdated={skinVideos.outdated}
                playing={skinVideos.playing}
                onPlay={(video) => {
                  skinVideos.play(video)
                  // On a phone the list scrolls the player out of view, so bring it back.
                  document.querySelector(".wiki-skin-preview-image")?.scrollIntoView({ block: "nearest" })
                }}
                onStop={skinVideos.stop}
              />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
