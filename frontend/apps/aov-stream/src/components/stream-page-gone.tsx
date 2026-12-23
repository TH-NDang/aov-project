import { GoneFileBoundary } from "@aov/ui/components/gone-file-boundary"
import type { ReactNode } from "react"
import { STREAM_RELEASES } from "../lib/gone-file"
import { STREAM_SITE_NAME } from "../lib/stream-head"
import { useStreamLocale } from "./stream-locale"
import { StreamShell } from "./stream-shell"
import { watch } from "./watch-session"

/** Loading the page anew ends a video that is open, so that waits for the reader to ask. */
const videoOpen = () => watch.view().player !== "CLOSED"

/**
 * Keeps a page whose code left the server with a later release from emptying Stream: the page is loaded anew once, and
 * where a video would end with it or that did not bring the code either, the reader is offered to load it.
 */
export function StreamPageFiles({
  place,
  waiting,
  children,
}: {
  place: string
  waiting: ReactNode
  children: ReactNode
}) {
  return (
    <GoneFileBoundary
      storageKey={STREAM_RELEASES}
      place={place}
      holds={videoOpen}
      leaving={waiting}
      failed={(loadPageAnew) => <StreamPageGone loadPageAnew={loadPageAnew} />}
    >
      {children}
    </GoneFileBoundary>
  )
}

function StreamPageGone({ loadPageAnew }: { loadPageAnew: () => void }) {
  const { text } = useStreamLocale()
  return (
    <StreamShell>
      <div className="cp-container">
        <section className="hub-state" role="alert">
          <h1>{text("Không tải được trang", "The page did not load")}</h1>
          <p>
            {text(
              `${STREAM_SITE_NAME} vừa cập nhật hoặc mạng chập chờn. Tải lại trang để tiếp tục.`,
              `${STREAM_SITE_NAME} was just updated, or the network dropped. Reload the page to go on.`,
            )}
          </p>
          <div className="hub-state-actions">
            <button type="button" className="cp-button cp-primary" onClick={loadPageAnew}>
              {text("Tải lại trang", "Reload the page")}
            </button>
          </div>
        </section>
      </div>
    </StreamShell>
  )
}
