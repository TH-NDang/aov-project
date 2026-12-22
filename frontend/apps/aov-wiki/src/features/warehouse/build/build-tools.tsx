import { useEffect, useState, type FormEvent } from "react"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { BuildQuery } from "../../../lib/build-address"
import { pastedBuild } from "./build-model"
import "./build-tools.css"

/** How long the copy button says the link was copied. */
const COPIED_FOR = 1800

/**
 * The build's own address carries the whole build, so sharing it is copying the link, and opening a shared one is
 * pasting it. Starting over keeps the hero.
 */
export function BuildTools({
  link,
  empty,
  onPaste,
  onReset,
}: {
  /** The full address of the build on screen. */
  link: string
  empty: boolean
  onPaste: (build: { hero: string | null; query: BuildQuery }) => void
  onReset: () => void
}) {
  const text = useWikiText()
  const [copied, setCopied] = useState<"done" | "failed" | null>(null)
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState("")
  const [wrong, setWrong] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), COPIED_FOR)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied("done")
    } catch {
      setCopied("failed")
    }
  }

  function open(event: FormEvent) {
    event.preventDefault()
    const build = pastedBuild(pasted)
    if (!build) return setWrong(true)
    onPaste(build)
    setPasting(false)
    setPasted("")
  }

  const copyLabel =
    copied === "done"
      ? text("Đã chép", "Copied")
      : copied === "failed"
        ? text("Không chép được", "Could not copy")
        : text("Chép link", "Copy link")
  const pasteLabel = text("Dán link", "Paste link")
  const resetLabel = text("Làm lại", "Start over")

  return (
    <div className="wiki-build-tools">
      <WikiTip title={copyLabel} side="bottom" cut>
        <button type="button" onClick={() => void copy()} disabled={empty} aria-live="polite">
          <WikiIcon name={copied === "done" ? "check" : "copy"} size={16} />
          <span className="wiki-build-tools-label" data-cut>
            {copyLabel}
          </span>
        </button>
      </WikiTip>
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
      <WikiTip title={resetLabel} side="bottom" cut>
        <button type="button" onClick={onReset} disabled={empty}>
          <WikiIcon name="broom" size={16} />
          <span className="wiki-build-tools-label" data-cut>
            {resetLabel}
          </span>
        </button>
      </WikiTip>
    </div>
  )
}
