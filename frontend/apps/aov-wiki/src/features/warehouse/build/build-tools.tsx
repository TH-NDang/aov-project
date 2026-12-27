import { useState, type FormEvent } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { DialogTrigger, Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { BuildQuery } from "../../../lib/build-address"
import { BUILD_PANEL_ID, PART_NAMES } from "./build-board"
import { pastedBuild } from "./build-model"
import { BuildShare, type BuildShareSource } from "./build-share"
import "./build-tools.css"

/**
 * The build's own address carries the whole build, so sharing it is passing the link on, and opening a shared one is
 * pasting it. The share sheet shows the picture the link gets (ADR-066, ADR-092). The page without a build is shared
 * from its own head. Starting over keeps the hero. A phone's line has room for one of the two: pasting onto an empty board,
 * starting over on any other; its share button keeps its words, as the page's own stands right above it.
 */
export function BuildTools({
  sharing,
  empty,
  whole,
  onPaste,
  onReset,
}: {
  /** The build on screen, and how it is shown to others. */
  sharing: BuildShareSource
  empty: boolean
  /** The way to the overview of the whole build, where no stats stand beside the board to hold it. */
  whole?: { open: boolean; onToggle: () => void }
  onPaste: (build: { hero: string | null; query: BuildQuery }) => void
  onReset: () => void
}) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState("")
  const [wrong, setWrong] = useState(false)
  function open(event: FormEvent) {
    event.preventDefault()
    const build = pastedBuild(pasted)
    if (!build) return setWrong(true)
    onPaste(build)
    setPasting(false)
    setPasted("")
  }

  const shareLabel = text("Chia sẻ build", "Share the build")
  const pasteLabel = text("Dán link", "Paste link")
  const resetLabel = text("Làm lại", "Start over")

  return (
    <div className="wiki-build-tools">
      {whole && (
        <WikiTip title={text(...PART_NAMES.overview)} side="bottom" cut>
          <button type="button" aria-pressed={whole.open} aria-controls={BUILD_PANEL_ID} onClick={whole.onToggle}>
            <WikiIcon name="overview" size={16} />
            <span className="wiki-build-tools-label" data-cut>
              {text(...PART_NAMES.overview)}
            </span>
          </button>
        </WikiTip>
      )}
      <BuildShare {...sharing}>
        <WikiTip title={shareLabel} side="bottom" cut>
          <DialogTrigger className="wiki-build-tools-trigger" data-share="" disabled={empty}>
            <WikiIcon name="share" size={16} />
            <span className="wiki-build-tools-label" data-cut>
              {shareLabel}
            </span>
            <span className="wiki-build-tools-short" aria-hidden="true">
              {text("Chia sẻ", "Share")}
            </span>
          </DialogTrigger>
        </WikiTip>
      </BuildShare>
      {(wide || empty) && (
        <Popover
          open={pasting}
          onOpenChange={(next) => {
            setPasting(next)
            setWrong(false)
          }}
        >
          <WikiTip title={pasteLabel} side="bottom" cut disabled={pasting}>
            <PopoverTrigger className="wiki-build-tools-trigger">
              <WikiIcon name="paste" size={16} />
              <span className="wiki-build-tools-label" data-cut>
                {pasteLabel}
              </span>
            </PopoverTrigger>
          </WikiTip>
          <PopoverContent
            className="wiki-build-paste"
            drawerTitle={text("Dán link build", "Paste a build link")}
            align="end"
            sideOffset={8}
          >
            <form className="wiki-build-paste-form" onSubmit={open}>
              <label>
                <span>
                  {text("Link build, bảng ngọc hoặc bộ phù hiệu", "A build, arcana page or enchantment set link")}
                </span>
                <input
                  type="url"
                  inputMode="url"
                  value={pasted}
                  placeholder="https://athahub.com/vi/kho/build/…"
                  aria-invalid={wrong || undefined}
                  onChange={(event) => {
                    setPasted(event.target.value)
                    setWrong(false)
                  }}
                />
              </label>
              {wrong && <p role="alert">{text("Link này không có build nào.", "This link holds no build.")}</p>}
              <button type="submit" disabled={!pasted.trim()}>
                {text("Mở build", "Open the build")}
              </button>
            </form>
          </PopoverContent>
        </Popover>
      )}
      {(wide || !empty) && (
        <WikiTip title={resetLabel} side="bottom" cut>
          <button type="button" onClick={onReset} disabled={empty}>
            <WikiIcon name="broom" size={16} />
            <span className="wiki-build-tools-label" data-cut>
              {resetLabel}
            </span>
          </button>
        </WikiTip>
      )}
    </div>
  )
}
