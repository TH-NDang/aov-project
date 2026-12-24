import { resizedImageUrl } from "@aov/ui/lib/sized-image"
import { useEffect, useMemo, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useLocation } from "react-router"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText, wikiText } from "../../../context/wiki-context"
import { heroSkinsQuery, type SkinEntry } from "../../../lib/skin-api"
import { groupSkins, skinPlace } from "../../../lib/skin-groups"
import { marketMark } from "../../../lib/skin-markets"
import { previewSource, SkinArtwork, SkinPreview, SkinTierLabel, skinId } from "../../../components/skin-preview"
import type { HeroDetail } from "../../../lib/hero-api"
import { currentScope } from "../../../lib/hero-forms"
import { SkinAcquisitionLabel, useSkinAcquisition } from "../../../components/hero-shop"
import { SkinMarketMark } from "../../../components/skin-markets"
import { SkinNameMark } from "../../../components/skin-name-mark"
import { SkinPassReward, useSkinPassReward } from "../../../components/skin-pass-level"
import { SKIN_RANK_LETTERS, SkinRankPlate } from "@aov/ui/components/skin-tier-marks"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { OutdatedNotice } from "../../../components/videos/outdated-mark"
import { OUTDATED_NAME } from "../../../components/videos/outdated-videos"
import { useSkinVideos } from "../../../components/videos/subject-videos"
import { canPlayHere, VideoPlayer } from "../../../components/videos/video-player"
import { videoThumbnail } from "../../../components/videos/video-model"
import { ArtVideoCard } from "../../../components/videos/art-video-card"
import { HeroSkinRail, HeroSkinRailSkeleton, preloadSkin } from "./hero-skin-rail"
import "./hero-skins.css"

function HeroSkinsSkeleton({ label }: { label: string }) {
  return (
    <div className="wiki-hero-skin-viewer" role="status" aria-label={label} aria-busy="true">
      <span className="wiki-hero-skin-stage wiki-skeleton" />
      <span className="wiki-hero-skin-caption wiki-hero-skin-caption-skeleton wiki-skeleton" aria-hidden="true" />
      <HeroSkinRailSkeleton className="wiki-hero-skin-viewer-rail" />
    </div>
  )
}

/**
 * The chosen skin in words: its name, then its tier, the battle pass level that gave it and how it is obtained on one
 * line. It stands under the picture, so a long name never pushes the other skins away from under the pointer.
 */
function SkinCaption({ skin, position, total }: { skin: SkinEntry; position: number; total: number }) {
  const text = useWikiText()
  const acquisition = useSkinAcquisition(skin.heroId, skin.skinKey)
  const reward = useSkinPassReward(skin)
  const market = marketMark(skin.markets, useWikiContext().region)
  const place = skinPlace(skin)
  const guess = place.guessed && place.rank ? SKIN_RANK_LETTERS[place.rank] : null
  return (
    <div className="wiki-hero-skin-caption">
      <span className="wiki-hero-skin-name">
        <strong aria-live="polite">{skin.name}</strong>
        <SkinNameMark skin={skin} />
      </span>
      {total > 1 && (
        <span className="wiki-hero-skin-count">
          {position}/{total}
        </span>
      )}
      {(skin.badge || reward || acquisition || market) && (
        <p className="wiki-hero-skin-facts">
          {skin.badge && (
            <SkinTierLabel className="wiki-hero-skin-tier" badge={skin.badge}>
              {/* A theme's skins stand at the rank estimated for the theme; the caption says so. */}
              {guess && place.rank && (
                <WikiTip
                  title={text(`Xếp ngang bậc ${guess}`, `Placed with ${guess}`)}
                  line={text("Ước lượng: nhãn không ghi bậc", "An estimate: the label names no rank")}
                >
                  <span className="wiki-hero-skin-guess">
                    ≈
                    <SkinRankPlate
                      rank={place.rank}
                      size={14}
                      title={text(`ước lượng ngang ${guess}`, `about ${guess}`)}
                    />
                  </span>
                </WikiTip>
              )}
            </SkinTierLabel>
          )}
          {reward && <SkinPassReward reward={reward} />}
          {acquisition && (
            <span className="wiki-hero-skin-acquisition">
              <SkinAcquisitionLabel acquisition={acquisition} />
            </span>
          )}
          <SkinMarketMark skin={skin} />
        </p>
      )}
    </div>
  )
}

/**
 * The hero's skins on the hero page itself: one picture in its own proportions, its caption, and every other skin a
 * tap away. The full viewer opens on demand.
 */
export function HeroSkins({ hero, owner }: { hero: HeroDetail; owner?: string }) {
  const scope = useWikiContext()
  const text = useWikiText()
  // A form shows the skins every form shares and its own, not those of the other forms (ADR-024).
  const library = owner ?? hero.code
  const query = useQuery(heroSkinsQuery(currentScope(scope), library))
  const skins = useMemo(
    () =>
      groupSkins(
        (query.data?.items ?? []).filter((skin) => !owner || skin.heroCode === owner || skin.heroCode === hero.code),
        scope.locale,
      )[0] ?? [],
    [query.data, scope.locale, owner, hero.code],
  )
  const groups = useMemo(() => [skins], [skins])
  // A link that names a skin (the battle pass page's peeks) arrives with it chosen and the section in view.
  const arrival = useLocation().state as { skin?: unknown } | null
  const named = typeof arrival?.skin === "string" ? arrival.skin : undefined
  const [selectedKey, setSelectedKey] = useState<string | undefined>(named)
  const section = useRef<HTMLElement>(null)
  const namedFound = !!named && skins.some((skin) => skin.skinKey === named)
  const [viewing, setViewing] = useState(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)
  const index = Math.max(
    0,
    skins.findIndex((skin) => skin.skinKey === selectedKey),
  )
  const selected: SkinEntry | undefined = skins[index]
  const move = (delta: number) => setSelectedKey(skins[(index + delta + skins.length) % skins.length].skinKey)
  // The chosen skin's videos play in its picture's place; another skin returns to its picture.
  const compact = usePageLayout() === "compact"
  const skinVideos = useSkinVideos(selected ?? null)
  const playing = skinVideos.playing
  const outdated = playing && skinVideos.outdated(playing)
  const firstVideo = skinVideos.videos.find(canPlayHere)

  useEffect(() => {
    // Nothing is chosen until the reader starts browsing, so a page they only pass through stays light.
    if (!selectedKey || skins.length < 2) return
    for (const delta of [1, -1]) preloadSkin(skins[(index + delta + skins.length) % skins.length])
  }, [selectedKey, index, skins])

  useEffect(() => {
    if (namedFound) section.current?.scrollIntoView({ block: "start" })
  }, [namedFound])

  if (!query.isPending && !query.isError && !skins.length) return null

  return (
    <section
      ref={section}
      id="wiki-hero-skins"
      className="wiki-hero-skins"
      tabIndex={-1}
      aria-labelledby="wiki-hero-skins-title"
    >
      <header className="wiki-hero-section-head">
        <h2 id="wiki-hero-skins-title">
          {text("Trang phục", "Skins")}
          {skins.length > 0 && <small>{skins.length}</small>}
        </h2>
        <Link className="wiki-hero-section-more" to={scope.href(`/skins?hero=${encodeURIComponent(library)}`)}>
          {text("Kho trang phục", "Skin library")}
          <WikiIcon name="arrow" size={14} />
        </Link>
      </header>
      {query.isPending ? (
        <HeroSkinsSkeleton label={text("Đang tải trang phục…", "Loading skins…")} />
      ) : !selected ? (
        <p className="wiki-handbook-notice" role="status">
          {text("Chưa tải được trang phục.", "The skins could not be loaded.")}{" "}
          <button type="button" onClick={() => void query.refetch()}>
            {wikiText(scope.locale, "Thử lại", "Retry")}
          </button>
        </p>
      ) : (
        <div className="wiki-hero-skin-viewer" data-single={skins.length < 2 || undefined}>
          <div
            className="wiki-hero-skin-stage"
            onPointerDown={(event) => {
              swiped.current = false
              swipe.current = event.pointerType === "mouse" ? null : { x: event.clientX, y: event.clientY }
            }}
            onPointerCancel={() => {
              swipe.current = null
            }}
            onPointerUp={(event) => {
              const start = swipe.current
              swipe.current = null
              if (!start || skins.length < 2) return
              const dx = event.clientX - start.x
              if (Math.abs(dx) <= 48 || Math.abs(dx) <= Math.abs(event.clientY - start.y) * 1.5) return
              swiped.current = true
              move(dx < 0 ? 1 : -1)
            }}
          >
            {playing ? (
              <div className="wiki-hero-skin-player">
                <VideoPlayer key={playing.id} video={playing} onEnded={skinVideos.onEnded} />
                <button
                  type="button"
                  className="wiki-hero-skin-player-close"
                  aria-label={text("Về ảnh trang phục", "Back to the skin art")}
                  onClick={skinVideos.stop}
                >
                  <WikiIcon name="close" size={16} />
                </button>
              </div>
            ) : (
              <>
                {/* Only a skin without wide artwork leaves room around its picture, which the blurred copy fills. */}
                {!selected.art?.currentVersion?.url && previewSource(selected) && (
                  <span
                    className="wiki-skin-preview-backdrop"
                    style={{ backgroundImage: `url("${resizedImageUrl(previewSource(selected)!, 384)}")` }}
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  className="wiki-hero-skin-open"
                  aria-label={`${text("Phóng to", "Enlarge")} ${selected.name}`}
                  onClick={() => {
                    if (!swiped.current) setViewing(true)
                    swiped.current = false
                  }}
                />
                <SkinArtwork key={skinId(selected)} skin={selected} preview eager={false} />
                <span className="wiki-hero-skin-expand" aria-hidden="true">
                  <WikiIcon name="expand" size={16} />
                </span>
                {skins.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="wiki-hero-skin-step"
                      data-side="previous"
                      aria-label={text("Trang phục trước", "Previous skin")}
                      onClick={() => move(-1)}
                    >
                      <WikiIcon name="chevronLeft" size={20} />
                    </button>
                    <button
                      type="button"
                      className="wiki-hero-skin-step"
                      data-side="next"
                      aria-label={text("Trang phục sau", "Next skin")}
                      onClick={() => move(1)}
                    >
                      <WikiIcon name="chevronRight" size={20} />
                    </button>
                  </>
                )}
                {/* The skin's video on its picture, like the hero spotlight on the hero's artwork. */}
                {firstVideo && (
                  <ArtVideoCard
                    className="wiki-hero-skin-video"
                    still={videoThumbnail(firstVideo, "mq")}
                    label={
                      skinVideos.outdated(firstVideo)
                        ? text(...OUTDATED_NAME)
                        : compact
                          ? "Video"
                          : text("Video trang phục", "Skin video")
                    }
                    title={firstVideo.title}
                    onPlay={() => skinVideos.play(firstVideo)}
                    // More than one video: the full viewer lists them all.
                    more={
                      !compact && skinVideos.videos.length > 1
                        ? {
                            label: text(`${skinVideos.videos.length} video`, `${skinVideos.videos.length} videos`),
                            onClick: () => setViewing(true),
                          }
                        : undefined
                    }
                    small={compact}
                  />
                )}
              </>
            )}
          </div>
          {outdated && <OutdatedNotice reason={outdated} />}
          <SkinCaption skin={selected} position={index + 1} total={skins.length} />
          {skins.length > 1 && (
            <HeroSkinRail
              className="wiki-hero-skin-viewer-rail"
              skins={skins}
              groups={query.data?.groups ?? []}
              selectedKey={selected.skinKey}
              browsed={!!selectedKey}
              onSelect={(skin) => setSelectedKey(skin.skinKey)}
              onMove={move}
            />
          )}
          <SkinPreview
            skin={selected}
            groups={groups}
            open={viewing}
            onClose={() => setViewing(false)}
            onMove={(skin) => setSelectedKey(skin.skinKey)}
            heroLink={false}
          />
        </div>
      )}
    </section>
  )
}
