import { useState, type ReactElement, type ReactNode } from "react"
import { PopoverPoint } from "@aov/ui/components/popover-point"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import "./build-set-picker.css"

/** One of the things a place of the build can take. */
export interface SetChoice {
  id: string
  art: ReactNode
  name: string
  /** A few words on it for the list. */
  line: ReactNode
  /** Everything about it. */
  card: ReactNode
  chosen: boolean
}

/** Takes a choice: the round tick at the end of a line in the list, with its word beside it where one is read. */
function Tick({ choice, worded, onPick }: { choice: SetChoice; worded?: boolean; onPick: () => void }) {
  const text = useWikiText()
  const word = choice.chosen ? text("Đang chọn", "Chosen") : text("Chọn", "Choose")
  return (
    <button
      type="button"
      className="wiki-build-picker-tick"
      aria-pressed={choice.chosen}
      aria-label={`${word}: ${choice.name}`}
      onClick={onPick}
    >
      {worded && word}
      <span>
        <WikiIcon name="check" size={16} />
      </span>
    </button>
  )
}

/**
 * What a place of the build can take, in a popover at the place or, on a phone, in a drawer from below: a list where a
 * press on a line reads that choice in full in the same popover, with a way back to the list. The tick takes a choice,
 * from its line as well as from its text.
 */
export function SetPicker({
  title,
  choices,
  open,
  onOpenChange,
  onPick,
  children,
}: {
  title: string
  choices: readonly SetChoice[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (id: string) => void
  /** The place, a button. */
  children: ReactElement
}) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  // The choice the reader opened last, and whether its text still stands in place of the list.
  const [read, setRead] = useState<{ id: string; open: boolean } | null>(null)
  const shown = read?.open ? choices.find((choice) => choice.id === read.id) : undefined

  function change(next: boolean) {
    if (next) setRead(null)
    onOpenChange(next)
  }

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        className="wiki-build-picker"
        drawerTitle={title}
        aria-label={title}
        side="bottom"
        sideOffset={2}
        arrowPadding={10}
        collisionPadding={{ top: 68, right: 12, bottom: 12, left: 12 }}
        onCloseAutoFocus={(event) => {
          // Closed by a press on another place, whose own list has the focus by now.
          if (document.activeElement !== document.body) event.preventDefault()
        }}
      >
        <div className="wiki-build-picker-body">
          {shown ? (
            <>
              <div className="wiki-build-picker-bar">
                <button
                  type="button"
                  className="wiki-build-picker-back"
                  autoFocus
                  onClick={() => setRead({ id: shown.id, open: false })}
                >
                  <WikiIcon name="chevronLeft" size={18} />
                  {text("Trở lại", "Back")}
                </button>
                <Tick choice={shown} worded onPick={() => onPick(shown.id)} />
              </div>
              <div className="wiki-build-picker-text">{shown.card}</div>
            </>
          ) : (
            <>
              {wide && <h3>{title}</h3>}
              <ul className="wiki-build-picker-list">
                {choices.map((choice) => (
                  <li key={choice.id}>
                    <button
                      type="button"
                      className="wiki-build-picker-line"
                      autoFocus={choice.id === read?.id}
                      onClick={() => setRead({ id: choice.id, open: true })}
                    >
                      {choice.art}
                      <strong>{choice.name}</strong>
                      <small>{choice.line}</small>
                    </button>
                    <Tick choice={choice} onPick={() => onPick(choice.id)} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        {wide && <PopoverPoint />}
      </PopoverContent>
    </Popover>
  )
}
