import { preloadPicture } from "@aov/ui/lib/sized-image"
import { useCallback, useEffect, useMemo, useState } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Dialog, DialogContent } from "@aov/ui/components/public-overlay"
import type { HeroMedia } from "../lib/hero-api"
import type { SkinEntry } from "../lib/skin-api"
import { previewMedia, previewSource, skinId } from "./skin-artwork"
import { SkinPreviewFacts } from "./skin-preview-facts"
import { SkinPreviewHead } from "./skin-preview-head"
import { SkinPreviewRail } from "./skin-preview-rail"
import { SkinPreviewStage } from "./skin-preview-stage"
import { usePlayingEntry, useViewerEntry } from "./use-viewer-entry"
import { OutdatedNotice } from "./videos/outdated-mark"
import { SkinVideoList, useSkinVideos } from "./videos/subject-videos"
import "./skin-preview.css"

/**
 * One skin in full: a title bar that stays in place, its picture with the skins beside it, and what is known about it.
 * On a wide screen the facts scroll in their own column beside the picture; on a phone the viewer is a bottom sheet.
 */
export function SkinPreview({
  skin,
  groups,
  open,
  onClose,
  onMove,
  heroLink = true,
  addressed = false,
}: {
  skin: SkinEntry | null
  /** The lists a reader can step through; stepping stays inside the list that holds the open skin. */
  groups: readonly SkinEntry[][]
  open: boolean
  onClose: () => void
  onMove: (skin: SkinEntry) => void
  /** Off on the hero's own page, where the link would lead back to where the reader already is. */
  heroLink?: boolean
  /** The page keeps the open skin in its address, whose entry of the history the viewer then stands on. */
  addressed?: boolean
}) {
  const current = skin ? skinId(skin) : ""
  const list = useMemo(
    () => groups.find((group) => group.some((entry) => skinId(entry) === current)) ?? [],
    [groups, current],
  )
  const index = list.findIndex((entry) => skinId(entry) === current)
  const canStep = index >= 0 && list.length > 1
  const skinVideos = useSkinVideos(skin)
  // On a phone the list and its notice are a scroll away from the player; on a wide screen they stand beside it.
  const wide = usePageLayout() === "wide"
  const outdated = !wide && skinVideos.playing ? skinVideos.outdated(skinVideos.playing) : null
  const [shown, setShown] = useState<{ skin: string; media?: HeroMedia }>()
  const reportShown = useCallback((media: HeroMedia | undefined) => setShown({ skin: current, media }), [current])
  const media = (shown?.skin === current ? shown.media : undefined) ?? (skin ? previewMedia(skin) : undefined)
  const { inHistory, close } = useViewerEntry({ open, held: !addressed, onClose })
  const leaveVideo = usePlayingEntry(open && !!skinVideos.playing, skinVideos.stop)

  function step(delta: number) {
    onMove(list[(index + delta + list.length) % list.length])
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
      // Each step may write the address, which a browser allows only so often: a key held down counts once.
      if (event.repeat) return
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

  return (
    <Dialog
      open={open}
      // Its entry of the history is the page's or the one it opens through the router (`useViewerEntry`).
      historyEntry={false}
      onOpenChange={(open) => {
        if (!open) leaveVideo(close)
      }}
    >
      <DialogContent
        className={wide ? "wiki-skin-preview wiki-frame" : "wiki-skin-preview"}
        showCloseButton={false}
        onEscapeKeyDown={(event) => {
          // From a video, Escape returns to the picture first, as the back button does.
          if (!skinVideos.playing) return
          event.preventDefault()
          skinVideos.stop()
        }}
        onOpenAutoFocus={(event) => {
          // The viewer itself takes the focus: on its first button, a tip would open over the name.
          event.preventDefault()
          const viewer = event.currentTarget as HTMLElement | null
          viewer?.focus({ preventScroll: true })
        }}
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
            <SkinPreviewHead
              skin={skin}
              position={canStep ? { index, total: list.length } : undefined}
              heroLink={heroLink}
              replace={inHistory}
            />
            <SkinPreviewStage
              skin={skin}
              videos={skinVideos}
              onStep={canStep ? step : undefined}
              onShown={reportShown}
            />
            {list.length > 1 && (
              <SkinPreviewRail
                skins={list}
                current={skin}
                oneHero={list.every((entry) => entry.heroId === skin.heroId)}
                // The skin on show returns to its picture when its video plays over it.
                onPick={(entry) => (skinId(entry) === current ? skinVideos.stop() : onMove(entry))}
              />
            )}
            <div className="wiki-skin-preview-info">
              {outdated && <OutdatedNotice reason={outdated} />}
              <SkinPreviewFacts skin={skin} media={media} replace={inHistory} />
              <SkinVideoList
                videos={skinVideos.videos}
                outdated={skinVideos.outdated}
                playing={skinVideos.playing}
                onPlay={(video) => {
                  skinVideos.play(video)
                  // On a phone the list scrolls the player out of view, so bring it back.
                  document.querySelector(".wiki-skin-stage")?.scrollIntoView({ block: "nearest" })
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
