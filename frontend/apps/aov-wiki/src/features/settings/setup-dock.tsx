import { useEffect, useState } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { setupText } from "../../lib/game-settings/settings-setup"
import type { GameSetup } from "./use-game-setup"
import { SetupPaste, SetupSheet } from "./setup-dialogs"
import "./setup-dock.css"

/**
 * The bar at the foot of the settings page that holds the setup on the page: how many settings it picks, and the ways
 * to look at it, copy it as text, share its link or paste one. A shared setup offers to become the reader's own instead.
 * It stays in view at the bottom of the screen while the page scrolls.
 */
export function SetupDock({
  game,
  shareUrl,
  to,
}: {
  game: GameSetup
  /** The full address that opens the setup on the page. */
  shareUrl: string
  to: (path: string) => string
}) {
  const text = useWikiText()
  const [sheet, setSheet] = useState(false)
  const [paste, setPaste] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(null), 2200)
    return () => window.clearTimeout(timer)
  }, [status])

  const { setup, shared } = game
  const count = setup.size
  const copy = (value: string, done: string) =>
    void navigator.clipboard
      ?.writeText(value)
      .then(() => setStatus(done))
      .catch(() => setStatus(text("Chưa chép được", "Could not copy")))
  const copyLink = () => copy(shareUrl, text("Đã chép link", "Link copied"))
  const copyText = () =>
    copy(
      setupText(setup, (words) => text(...words), shareUrl),
      text("Đã chép chữ", "Text copied"),
    )
  const share = () => {
    if (typeof navigator.share !== "function") return copyLink()
    void navigator
      .share({ title: text("Bộ cài đặt Liên Quân", "Arena of Valor settings"), url: shareUrl })
      .catch(() => {})
  }
  const title = shared ? text("Bộ được chia sẻ", "Shared setup") : text("Bộ của bạn", "Your setup")
  const counted = text(`${count} mục`, count === 1 ? "1 setting" : `${count} settings`)

  return (
    <div className="wiki-setup-dock" data-shared={shared ? "" : undefined} role="region" aria-label={title}>
      <button
        type="button"
        className="wiki-setup-dock-badge"
        disabled={!count}
        onClick={() => setSheet(true)}
        aria-label={count ? `${title}: ${counted}` : title}
      >
        <WikiIcon name={shared ? "share" : "rows"} size={18} />
        <span className="wiki-setup-dock-title">
          <strong>{title}</strong>
          <small>{count ? counted : text("Chọn như trong game để lưu lại", "Pick as in the game to keep them")}</small>
        </span>
      </button>
      <p className="wiki-setup-dock-status" role="status">
        {status}
      </p>
      <div className="wiki-setup-dock-actions">
        {shared ? (
          <>
            <button type="button" onClick={game.leave}>
              <WikiIcon name="back" size={16} />
              <span>{text("Về bộ của tôi", "Back to mine")}</span>
            </button>
            <button
              type="button"
              data-tone="accent"
              onClick={() => (game.adopt(), setStatus(text("Đã lưu thành bộ của bạn", "Saved as yours")))}
            >
              <WikiIcon name="check" size={16} />
              <span>{text("Dùng bộ này", "Use this setup")}</span>
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setPaste(true)} aria-label={text("Dán bộ cài đặt", "Paste a setup")}>
              <WikiIcon name="paste" size={16} />
              <span>{text("Dán", "Paste")}</span>
            </button>
            {count > 0 && (
              <>
                <button type="button" onClick={copyText} aria-label={text("Chép thành chữ", "Copy as text")}>
                  <WikiIcon name="clipboard" size={16} />
                  <span>{text("Chép chữ", "Copy text")}</span>
                </button>
                <button type="button" data-tone="accent" onClick={share}>
                  <WikiIcon name="share" size={16} />
                  <span>{text("Chia sẻ", "Share")}</span>
                </button>
              </>
            )}
          </>
        )}
      </div>

      <SetupSheet
        open={sheet}
        onOpenChange={setSheet}
        title={title}
        setup={setup}
        to={to}
        onCopyText={copyText}
        onCopyLink={copyLink}
        onClear={shared ? undefined : game.clearMine}
      />
      <SetupPaste open={paste} onOpenChange={setPaste} onOpen={game.open} />
    </div>
  )
}
