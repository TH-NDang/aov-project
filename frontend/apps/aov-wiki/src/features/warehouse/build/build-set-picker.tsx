import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { PopoverAnchor } from "@aov/ui/components/popover"
import { PopoverPoint } from "@aov/ui/components/popover-point"
import { Popover, PopoverContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiText } from "../../../context/wiki-context"
import "./build-set-picker.css"

/** One of the things a place of the build can take. */
export interface SetChoice {
  id: string
  art: ReactNode
  name: string
  /** A few words on it. */
  line?: ReactNode
  /** Everything about it, for one that a few words do not say in full. */
  text?: ReactNode
  chosen: boolean
}

interface ChoicesProps {
  title: string
  choices: readonly SetChoice[]
  onPick: (id: string) => void
  /** Empties the place, when something stands in it. */
  onClear?: () => void
}

const hasTexts = (choices: readonly SetChoice[]) => choices.some((choice) => choice.text != null)

/** A choice in a line: its picture, its name with a few words, and a ring with a dot in the chosen one. */
function ChoiceLine({ choice }: { choice: SetChoice }) {
  return (
    <>
      {choice.art}
      <strong>{choice.name}</strong>
      {choice.line && <small>{choice.line}</small>}
      <span className="wiki-build-picker-ring" data-chosen={choice.chosen || undefined} />
    </>
  )
}

/** How wide the popover is: the choices alone, or with a text beside them. */
const LIST_WIDTH = 340
const READING_WIDTH = 580

/**
 * How far from the place's own edge the popover starts: in the middle under the place, but never past the sides of
 * `room`, so that it does not cover what stands beside the editor.
 */
function startOf(at: HTMLElement, room: HTMLElement, width: number) {
  const place = at.getBoundingClientRect()
  const { left, right } = room.getBoundingClientRect()
  const middle = place.left + (place.width - width) / 2
  return Math.max(left, Math.min(middle, right - width)) - place.left
}

/**
 * The choices beside the text of the one the reader is at: the arrow keys or the mouse go from one to the next and its
 * text follows at once, Enter or a press takes it, Delete empties the place. A finger has nothing to rest on a choice
 * with, so its first press reads one and the second takes it.
 */
function ChoiceBrowser({ title, choices, onPick, onClear }: ChoicesProps) {
  const id = useId()
  const list = useRef<HTMLDivElement>(null)
  const finger = useRef(false)
  const [at, setAt] = useState(() =>
    Math.max(
      0,
      choices.findIndex((choice) => choice.chosen),
    ),
  )
  // The keys work from the start, and again after a cross on the stage emptied the place.
  const chosen = choices.find((choice) => choice.chosen)?.id
  useEffect(() => list.current?.focus({ preventScroll: true }), [chosen])

  function onKeyDown(event: KeyboardEvent) {
    const last = choices.length - 1
    const steps: Record<string, number> = {
      ArrowDown: at === last ? 0 : at + 1,
      ArrowUp: at === 0 ? last : at - 1,
      Home: 0,
      End: last,
    }
    const step = steps[event.key]
    if (step !== undefined) setAt(step)
    // A key still held from the choice before must not take this one too.
    else if (event.key === "Enter" || event.key === " ") !event.repeat && onPick(choices[at]!.id)
    else if (event.key === "Delete" || event.key === "Backspace") onClear?.()
    else return
    event.preventDefault()
  }

  return (
    <div className="wiki-build-picker-browser">
      <div
        ref={list}
        role="listbox"
        tabIndex={0}
        aria-label={title}
        aria-activedescendant={`${id}-${at}`}
        className="wiki-build-picker-list"
        onKeyDown={onKeyDown}
      >
        <h3 aria-hidden>{title}</h3>
        {choices.map((choice, index) => (
          <button
            key={choice.id}
            type="button"
            role="option"
            tabIndex={-1}
            id={`${id}-${index}`}
            aria-selected={choice.chosen}
            aria-describedby={choice.text ? `${id}-text-${index}` : undefined}
            className="wiki-build-picker-line"
            data-at={index === at || undefined}
            onPointerDown={({ pointerType }) => (finger.current = pointerType !== "mouse")}
            // Only a mouse that moves: a list that opens under a resting one keeps its own choice.
            onPointerMove={({ pointerType }) => pointerType === "mouse" && setAt(index)}
            onClick={() => (finger.current && index !== at ? setAt(index) : onPick(choice.id))}
          >
            <ChoiceLine choice={choice} />
          </button>
        ))}
      </div>
      {/* Every text keeps its room, so the popover stays as it is from one choice to the next. */}
      {hasTexts(choices) && (
        <div className="wiki-build-picker-texts">
          {choices.map((choice, index) => (
            <div key={choice.id} id={`${id}-text-${index}`} data-at={index === at || undefined}>
              <strong>{choice.name}</strong>
              {choice.text}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** The choices of a phone, each with its whole text under it: nothing to open before a tap on one takes it. */
function ChoiceCards({ choices, onPick, onClear }: ChoicesProps) {
  const text = useWikiText()
  return (
    <ul className="wiki-build-picker-cards">
      {choices.map((choice) => (
        <li key={choice.id} data-chosen={choice.chosen || undefined}>
          <button
            type="button"
            className="wiki-build-picker-line"
            aria-pressed={choice.chosen}
            aria-label={`${choice.chosen ? text("Đang chọn", "Chosen") : text("Chọn", "Choose")}: ${choice.name}`}
            onClick={() => onPick(choice.id)}
          >
            <ChoiceLine choice={choice} />
          </button>
          {choice.chosen && (
            <button type="button" className="wiki-build-picker-clear" onClick={onClear}>
              {text("Bỏ", "Remove")}
              <span className="sr-only"> {choice.name}</span>
            </button>
          )}
          {choice.text && <div>{choice.text}</div>}
        </li>
      ))}
    </ul>
  )
}

/**
 * What a place of the build can take: a popover at the place, or a drawer from below on a phone, where `strip` stands
 * over the choices with the whole set. One picker serves every place, so it goes from one to the next (`place`).
 */
export function SetPicker({
  place,
  at,
  room,
  strip,
  open,
  onOpenChange,
  ...choices
}: ChoicesProps & {
  /** Which place it stands for; another one starts its choices afresh. */
  place: string
  /** The place's button. */
  at: HTMLElement
  /** What the popover keeps within, side to side. */
  room: HTMLElement | null
  strip: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const wide = usePageLayout() === "wide"
  const width = hasTexts(choices.choices) ? READING_WIDTH : LIST_WIDTH
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {wide && <PopoverAnchor virtualRef={{ current: at }} />}
      <PopoverContent
        className="wiki-build-picker"
        drawerTitle={choices.title}
        aria-label={choices.title}
        style={wide ? { width } : undefined}
        side="bottom"
        sideOffset={2}
        align="start"
        alignOffset={room ? startOf(at, room, width) : 0}
        arrowPadding={10}
        collisionPadding={{ top: 68, right: 12, bottom: 12, left: 12 }}
        onInteractOutside={(event) => {
          // A press on another place moves the picker there instead; a cross that emptied one is gone by now.
          const pressed = event.target as Element
          if (!pressed.isConnected || pressed.closest?.("[data-set-place]")) event.preventDefault()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (document.activeElement === document.body) at.focus({ preventScroll: true })
        }}
      >
        {wide ? (
          <>
            <ChoiceBrowser key={place} {...choices} />
            <PopoverPoint />
          </>
        ) : (
          <>
            {strip}
            <ChoiceCards key={place} {...choices} />
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
