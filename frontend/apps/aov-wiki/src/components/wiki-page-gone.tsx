import { GoneFileBoundary } from "@aov/ui/components/gone-file-boundary"
import type { ReactNode } from "react"
import { useLocation } from "react-router"
import { useWikiText } from "../context/wiki-context"
import { WikiHeader } from "./wiki-header"
import "./wiki-page-gone.css"

/** Where the tab notes the releases of the Wiki it has loaded the page anew for. */
const WIKI_RELEASES = "wiki-releases"

/**
 * Keeps a page whose code left the server with a later release from emptying the Wiki: the page is loaded anew once,
 * and where that did not bring it either, the reader is told and offered to load it.
 */
export function WikiPageFiles({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <GoneFileBoundary
      storageKey={WIKI_RELEASES}
      place={pathname}
      leaving={<WikiHeader />}
      failed={(loadPageAnew) => <WikiPageGone loadPageAnew={loadPageAnew} />}
    >
      {children}
    </GoneFileBoundary>
  )
}

function WikiPageGone({ loadPageAnew }: { loadPageAnew: () => void }) {
  const text = useWikiText()
  return (
    <>
      <WikiHeader />
      <main id="main" tabIndex={-1} className="wiki-page-gone wiki-mascot-state">
        <h1>{text("Không tải được trang", "The page did not load")}</h1>
        <p role="alert">
          {text(
            "Wiki vừa cập nhật hoặc mạng chập chờn. Tải lại trang để tiếp tục.",
            "The Wiki was just updated, or the network dropped. Reload the page to go on.",
          )}
        </p>
        <div className="wiki-page-gone-actions">
          <button type="button" className="wiki-button" data-primary="" onClick={loadPageAnew}>
            {text("Tải lại trang", "Reload the page")}
          </button>
        </div>
      </main>
    </>
  )
}
