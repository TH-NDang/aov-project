import { useEffect, useState } from "react"
import { pageLink } from "@aov/ui/components/share-link"
import { marketName } from "@aov/ui/lib/locale-text"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { WikiIcon, type WikiIconName } from "../../components/wiki-icon"
import { WikiShareButton } from "../../components/wiki-share-button"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  missingInMarket,
  setPath,
  setSections,
  setText,
  valueWords,
  type ReadSet,
} from "../../lib/game-settings/settings-set"
import { SetSectionList } from "./set-section-list"
import "./set-sheet.css"

/**
 * A set as whoever receives it sees it: where it was made and how many settings it holds, the ways to send it (its
 * code, the whole set as text for a chat, the Wiki's share panel), then each setting with the value picked. The
 * reader's own set opens here too before it is sent.
 */
export function SetSheet({
  read,
  own,
  onTake,
  onClose,
}: {
  read: ReadSet
  /** The set is the reader's own. */
  own: boolean
  /** Makes the set the reader's own, to change it. */
  onTake: () => void
  onClose: () => void
}) {
  const text = useWikiText()
  const { link, locale, region } = useWikiContext()
  const { set, code, unknown } = read
  const count = set.picks.size
  const market = marketName(set.market, locale)
  const title = `${text("Bộ cài đặt Liên Quân", "Arena of Valor setup")} (${market})`
  const address = () => new URL(link(setPath(code)), window.location.origin).href
  return (
    <section className="wiki-set-sheet" aria-labelledby="wiki-set-sheet-title">
      <header className="wiki-set-sheet-head">
        <div className="wiki-set-sheet-title">
          <h2 id="wiki-set-sheet-title">
            {own ? text("Bộ của bạn", "Your setup") : text("Bộ được gửi", "Shared setup")}
          </h2>
          <MetaFacts
            look="chips"
            facts={[
              { key: "market", value: market },
              { key: "count", value: text(`${count} mục`, count === 1 ? "1 setting" : `${count} settings`) },
            ]}
          />
        </div>
        <div className="wiki-set-sheet-send">
          <CopyButton icon="copy" label={text("Chép mã", "Copy code")} value={() => code} />
          <CopyButton
            icon="rows"
            label={text("Chép dạng chữ", "Copy as text")}
            value={() => setText(set, (words) => text(...words), title, address())}
          />
          <WikiShareButton
            className="wiki-set-share"
            worded
            size={16}
            disabled={!count}
            link={() => ({ ...pageLink(address()), title, description: summaryOf(read, text) })}
          />
        </div>
      </header>
      {unknown > 0 && (
        <p role="status" className="wiki-set-sheet-note">
          {text(
            `${unknown} mục trong mã này chưa có trên Wiki nên không hiện.`,
            `${unknown} of this code's settings are not on the Wiki yet, so they are not shown.`,
          )}
        </p>
      )}
      {count ? (
        <SetSectionList
          topics
          sections={setSections(set)}
          end={(setting) => (
            <span className="wiki-set-value">
              {text(...valueWords(setting, set.picks.get(setting.key)!))}
              {missingInMarket(region, setting.key) && (
                <small>{text("Không có ở khu vực bạn chọn", "Not in your market's game")}</small>
              )}
            </span>
          )}
        />
      ) : (
        <p className="wiki-set-sheet-note">{text("Bộ này chưa chọn mục nào.", "This setup picks nothing yet.")}</p>
      )}
      <footer className="wiki-set-sheet-ways">
        <button type="button" className="wiki-set-way" onClick={onClose}>
          <WikiIcon name="chevronLeft" size={16} />
          {own ? text("Chọn tiếp", "Keep picking") : text("Về bộ của bạn", "Back to your setup")}
        </button>
        {!own && (
          <button type="button" className="wiki-set-way" onClick={onTake}>
            {text("Lấy về để sửa", "Take it to change")}
          </button>
        )}
      </footer>
    </section>
  )
}

/** The line under the link's preview: how many settings, then the first few. */
function summaryOf({ set }: ReadSet, text: (vi: string, en: string) => string) {
  const names = setSections(set)
    .flatMap((section) => section.settings)
    .map((setting) => text(...setting.name))
  const first = names.slice(0, 4).join(", ")
  const more = names.length > 4 ? "…" : "."
  return text(`${names.length} cài đặt: ${first}${more}`, `${names.length} settings: ${first}${more}`)
}

/** A button that copies some text and says so for a moment. */
function CopyButton({ icon, label, value }: { icon: WikiIconName; label: string; value: () => string }) {
  const text = useWikiText()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])
  return (
    <button
      type="button"
      className="wiki-set-copy"
      onClick={() => {
        void navigator.clipboard.writeText(value()).then(() => setCopied(true))
      }}
    >
      <WikiIcon name={copied ? "check" : icon} size={16} />
      <span aria-live="polite">{copied ? text("Đã chép", "Copied") : label}</span>
    </button>
  )
}
