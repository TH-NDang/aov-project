import { useState } from "react"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { encodeSetup, readPastedSetup, type Setup } from "../../lib/game-settings/settings-setup"
import { SetupSummary } from "./setup-summary"
import "./setup-dialogs.css"

function DialogHead({ title }: { title: string }) {
  const text = useWikiText()
  return (
    <div className="wiki-setup-dialog-head">
      <DialogTitle>{title}</DialogTitle>
      <DialogClose className="wiki-setup-dialog-close" aria-label={text("Đóng", "Close")}>
        <WikiIcon name="close" size={18} />
      </DialogClose>
    </div>
  )
}

/** The whole setup in a sheet: its code, every setting picked, and the ways to copy it or start over. */
export function SetupSheet({
  open,
  onOpenChange,
  title,
  setup,
  to,
  onCopyText,
  onCopyLink,
  onClear,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  setup: Setup
  to: (path: string) => string
  onCopyText: () => void
  onCopyLink: () => void
  /** Clears the reader's own setup; left out for a shared one. */
  onClear?: () => void
}) {
  const text = useWikiText()
  const [clearing, setClearing] = useState(false)
  return (
    <Dialog open={open} onOpenChange={(next) => (setClearing(false), onOpenChange(next))}>
      <DialogContent className="wiki-setup-dialog" showCloseButton={false}>
        <DialogHead title={title} />
        <DialogDescription className="wiki-setup-dialog-note">
          {text("Mã bộ cài đặt", "Setup code")} <code>{encodeSetup(setup)}</code>
        </DialogDescription>
        <SetupSummary setup={setup} to={to} onFollow={() => onOpenChange(false)} />
        <div className="wiki-setup-dialog-actions">
          {onClear &&
            (clearing ? (
              <button type="button" data-tone="danger" onClick={() => (onClear(), onOpenChange(false))}>
                {text("Xóa thật", "Clear it")}
              </button>
            ) : (
              <button type="button" onClick={() => setClearing(true)}>
                <WikiIcon name="broom" size={16} />
                {text("Xóa hết", "Clear all")}
              </button>
            ))}
          <button type="button" onClick={onCopyText}>
            <WikiIcon name="clipboard" size={16} />
            {text("Chép chữ", "Copy as text")}
          </button>
          <button type="button" data-tone="accent" onClick={onCopyLink}>
            <WikiIcon name="copy" size={16} />
            {text("Chép link", "Copy link")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Where a reader pastes a setup someone sent: a link, the copied text or the bare code. */
export function SetupPaste({
  open,
  onOpenChange,
  onOpen,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Shows the setup found; false when it is the reader's own. */
  onOpen: (setup: Setup) => boolean
}) {
  const text = useWikiText()
  const [value, setValue] = useState("")
  const [problem, setProblem] = useState<string | null>(null)
  const canRead = typeof navigator !== "undefined" && typeof navigator.clipboard?.readText === "function"

  function submit(pasted: string) {
    const found = readPastedSetup(pasted)
    if (!found || !found.size) {
      setProblem(text("Không thấy bộ cài đặt nào trong nội dung này.", "No setup was found in this."))
      return
    }
    if (!onOpen(found)) {
      setProblem(text("Đây là bộ của bạn rồi.", "This is your own setup."))
      return
    }
    setValue("")
    setProblem(null)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (setProblem(null), onOpenChange(next))}>
      <DialogContent className="wiki-setup-dialog" showCloseButton={false}>
        <DialogHead title={text("Dán bộ cài đặt", "Paste a setup")} />
        <DialogDescription className="wiki-setup-dialog-note">
          {text("Link, mã hoặc đoạn chữ đã chép từ trang này.", "A link, a code or the text copied from this page.")}
        </DialogDescription>
        <form
          className="wiki-setup-paste"
          onSubmit={(event) => {
            event.preventDefault()
            submit(value)
          }}
        >
          <textarea
            value={value}
            rows={4}
            aria-label={text("Nội dung dán", "Pasted text")}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? "wiki-setup-paste-problem" : undefined}
            onChange={(event) => (setValue(event.currentTarget.value), setProblem(null))}
          />
          {problem && (
            <p id="wiki-setup-paste-problem" className="wiki-setup-paste-problem" role="alert">
              {problem}
            </p>
          )}
          <div className="wiki-setup-dialog-actions">
            {canRead && (
              <button
                type="button"
                onClick={() =>
                  void navigator.clipboard
                    .readText()
                    .then((pasted) => (setValue(pasted), submit(pasted)))
                    .catch(() =>
                      setProblem(text("Trình duyệt chưa cho đọc bộ nhớ tạm.", "The browser did not allow it.")),
                    )
                }
              >
                <WikiIcon name="paste" size={16} />
                {text("Dán từ bộ nhớ", "Paste from clipboard")}
              </button>
            )}
            <button type="submit" data-tone="accent" disabled={!value.trim()}>
              {text("Mở bộ này", "Open it")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
