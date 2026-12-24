import { useState } from "react"
import { useSearchParams } from "react-router"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  decodeSet,
  encodeSet,
  readPastedSet,
  SET_PARAM,
  type ReadSet,
  type SettingsSet,
} from "../../lib/game-settings/settings-set"
import { SetEditor } from "./set-editor"
import { SetSheet } from "./set-sheet"
import { useOwnSet } from "./use-own-set"
import "./settings-set-view.css"

/**
 * The reader's own set (ADR-075): a field to paste someone's code or link, then either the set an address carries
 * (`?set=`), as its receiver sees it, or the reader's own set being picked. The reading topics stay a showcase; only
 * here does the reader pick.
 */
export function SettingsSetView() {
  const text = useWikiText()
  const { region } = useWikiContext()
  const [params, setParams] = useSearchParams()
  const shared = params.get(SET_PARAM)
  const opened = shared ? decodeSet(shared) : null
  const [own, setOwn] = useOwnSet(region)
  // The set the reader had before taking another, to put it back.
  const [before, setBefore] = useState<SettingsSet | null>(null)
  const open = (code: string | null) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (code) next.set(SET_PARAM, code)
      else next.delete(SET_PARAM)
      return next
    })
  const ownCode = encodeSet(own)
  return (
    <div className="wiki-set-view">
      <SetPaste onRead={(read) => open(read.code)} />
      {shared && !opened && (
        <p role="status" className="wiki-set-notice">
          {text("Link này không có bộ cài đặt đọc được.", "This link holds no setup the Wiki can read.")}
        </p>
      )}
      {before && !opened && (
        <p role="status" className="wiki-set-notice">
          {text("Bộ được gửi đã thành bộ của bạn.", "The shared setup is now yours.")}
          <button
            type="button"
            onClick={() => {
              setOwn(before)
              setBefore(null)
            }}
          >
            {text("Hoàn tác", "Undo")}
          </button>
        </p>
      )}
      {opened ? (
        <SetSheet
          read={opened}
          own={opened.code === ownCode}
          onTake={() => {
            setBefore(own.picks.size ? own : null)
            setOwn(opened.set)
            open(null)
          }}
          onClose={() => open(null)}
        />
      ) : (
        <SetEditor
          set={own}
          onChange={(next) => {
            setBefore(null)
            setOwn(next)
          }}
          onSend={() => open(ownCode)}
        />
      )}
    </div>
  )
}

/** The field to paste a set into: a link, the copied text or the bare code. A paste the field can read opens at once. */
function SetPaste({ onRead }: { onRead: (read: ReadSet) => void }) {
  const text = useWikiText()
  const [value, setValue] = useState("")
  const [wrong, setWrong] = useState(false)
  const read = (pasted: string) => {
    const found = readPastedSet(pasted)
    setWrong(!found)
    if (!found) return
    setValue("")
    onRead(found)
  }
  return (
    <form
      className="wiki-set-paste"
      onSubmit={(event) => {
        event.preventDefault()
        read(value)
      }}
    >
      <label className="wiki-set-paste-field">
        <WikiIcon name="paste" size={18} />
        <input
          className="wiki-input"
          value={value}
          placeholder={text("Dán mã hoặc link", "Paste a code or link")}
          aria-label={text("Mã hoặc link bộ cài đặt", "Setup code or link")}
          aria-invalid={wrong || undefined}
          aria-describedby={wrong ? "wiki-set-paste-wrong" : undefined}
          onChange={(event) => {
            setValue(event.target.value)
            setWrong(false)
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text")
            if (!readPastedSet(pasted)) return
            event.preventDefault()
            read(pasted)
          }}
        />
      </label>
      <button type="submit" className="wiki-button" disabled={!value.trim()}>
        {text("Xem", "Open")}
      </button>
      {wrong && (
        <p id="wiki-set-paste-wrong" role="alert" className="wiki-set-paste-wrong">
          {text("Không đọc được mã này.", "This code can't be read.")}
        </p>
      )}
    </form>
  )
}
