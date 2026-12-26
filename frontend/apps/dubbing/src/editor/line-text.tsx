import { useRef, useState } from "react"
import "./line-text.css"

type Props = {
  value: string
  label: string
  field: "original" | "dub"
  lang: string
  placeholder: string
  className?: string
  onSave: (text: string) => void
  /** Enter, which keeps the words and goes on. */
  onNext?: () => void
  /** Ctrl+Enter, which keeps the words and has them said. */
  onSpeak?: () => void
  onFocus?: () => void
}

/** Words written over in place. They are kept on leaving the field; Escape puts the old ones back. */
export function LineText({ value, label, field, lang, placeholder, className, ...on }: Props) {
  const [draft, setDraft] = useState(value)
  const [kept, setKept] = useState(value)
  const area = useRef<HTMLTextAreaElement>(null)
  // New words from the program or an undo show at once, but never over words being written.
  if (value !== kept && (draft === kept || document.activeElement !== area.current)) {
    setKept(value)
    setDraft(value)
  }

  function save() {
    const text = draft.replace(/\s+/g, " ").trim()
    setDraft(text)
    setKept(text)
    if (text !== value) on.onSave(text)
  }

  return (
    <div className={`dub-text ${className ?? ""}`} data-words={draft || placeholder}>
      <textarea
        ref={area}
        rows={1}
        lang={lang}
        aria-label={label}
        placeholder={placeholder}
        data-field={field}
        data-kept={value}
        value={draft}
        maxLength={2000}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={on.onFocus}
        onBlur={save}
        onKeyDown={(event) => {
          // Enter also closes the candidate window of an input method, as when writing Chinese.
          if (event.nativeEvent.isComposing) return
          if (event.key === "Escape") {
            event.preventDefault()
            setDraft(value)
            requestAnimationFrame(() => area.current?.blur())
          } else if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault()
            save()
            if (event.ctrlKey || event.metaKey) on.onSpeak?.()
            else on.onNext?.()
          }
        }}
      />
    </div>
  )
}
