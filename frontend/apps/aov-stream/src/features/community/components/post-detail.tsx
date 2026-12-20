import { useEffect, useRef, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { useNavigate, useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { hasPageBefore } from "../../../lib/page-history"
import { Tip } from "../../../components/stream-tip"
import "./post-detail.css"

/**
 * A post opened on a phone, as the page's `?post=` names it: `open` opens one from a list (missing on a wide layout,
 * where posts open in place), `openId` is the one open, and `back` closes it the way the browser's back would.
 */
export function usePostDetail() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const compact = usePageLayout() === "compact"
  const open = (postId: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set("post", postId)
      return next
    })
  const back = () => {
    if (hasPageBefore()) return void navigate(-1)
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete("post")
        return next
      },
      { replace: true },
    )
  }
  return { openId: compact ? params.get("post") : null, open: compact ? open : undefined, back }
}

/**
 * The page a phone opens for one post, over the list it came from: a bar with the way back (an arrow), its name and the
 * post's menu, then the whole post, and `footer` held at the screen's foot (the box to write a comment). The list keeps
 * its place underneath; Escape goes back too.
 */
export function PostDetail({
  menu,
  back,
  footer,
  children,
}: {
  menu: ReactNode
  back: () => void
  footer: ReactNode
  children: ReactNode
}) {
  const { text } = useStreamLocale()
  const layer = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = document.documentElement
    const overflow = root.style.overflow
    root.style.overflow = "hidden"
    // The page takes the focus, so keys reach it, without ringing the back arrow a finger did not choose.
    layer.current?.focus({ preventScroll: true })
    return () => {
      root.style.overflow = overflow
    }
  }, [])
  return createPortal(
    <div
      ref={layer}
      tabIndex={-1}
      className="ps-detail"
      role="dialog"
      aria-modal="true"
      aria-label={text("Bài viết", "Post")}
      onKeyDown={(event) => {
        // The menu's own Escape reaches here through React; it closes the menu only.
        if (event.key === "Escape" && event.currentTarget.contains(event.target as Node)) back()
      }}
    >
      <header className="ps-detail-bar">
        <Tip label={text("Trở lại", "Back")}>
          <button type="button" className="ps-detail-back" aria-label={text("Trở lại", "Back")} onClick={back}>
            <StreamIcon name="chevronLeft" size={24} />
          </button>
        </Tip>
        <strong>{text("Bài viết", "Post")}</strong>
        <span className="ps-detail-menu">{menu}</span>
      </header>
      <div className="ps-detail-body">{children}</div>
      <footer className="ps-detail-foot">{footer}</footer>
    </div>,
    document.body,
  )
}
