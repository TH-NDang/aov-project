import { createContext, useContext, useState, type ReactNode } from "react"
import type { MapContent } from "@aov/ui/lib/battle-map"
import type { ModeTranslations } from "@aov/ui/lib/game-mode"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Textarea } from "@aov/ui/components/textarea"
import type { OutdatedWording } from "../game-mode-api"
import { withWording, wordingOf } from "./map-wording"
import "./map-wiki-words.css"

interface WikiWords {
  /** How the Wiki says a text of the game, "" when it says it in the game's words. */
  of: (text: string) => string
  say: (text: string, wording: string) => void
  /** Notes that a text of the game was typed over, so its wording can be offered for the new one. */
  typed: (before: string, text: string) => void
  outdated: (text: string) => string | undefined
}

const Words = createContext<WikiWords | null>(null)

/** Lets the fields of the map show the Wiki's wording beside the game's text (ADR-090). */
export function WikiWordsProvider({
  content,
  outdated,
  onChange,
  children,
}: {
  content: MapContent
  /** What the server found when the draft was last saved. */
  outdated?: readonly OutdatedWording[]
  onChange?: (translations: ModeTranslations) => void
  children: ReactNode
}) {
  /** The reworded text each text typed since was typed over. */
  const [origins, setOrigins] = useState<Record<string, string>>({})
  const of = (text: string) => wordingOf(content.translations, text)
  return (
    <Words.Provider
      value={{
        of,
        say: (text, wording) => onChange?.(withWording(content.translations, text, wording)),
        typed: (before, text) => {
          const origin = of(before) ? before.trim() : origins[before.trim()]
          if (origin) setOrigins((all) => ({ ...all, [text.trim()]: origin }))
        },
        outdated: (text) => {
          if (!text.trim() || of(text)) return undefined
          const origin = origins[text.trim()]
          return (origin && of(origin)) || outdated?.find((each) => each.text === text.trim())?.wording
        },
      }}
    >
      {children}
    </Words.Provider>
  )
}

/**
 * A text in the game's own words with how the Wiki says it beside it. The second is empty while the Wiki shows the
 * first; once the game's text changes, its old wording is offered again and publishing waits for a decision.
 */
export function GameText({
  name,
  value,
  onChange,
  placeholder,
  multiline,
  label,
}: {
  /** What the text is, for readers of the screen. */
  name: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  multiline?: boolean
  /** Heads the two columns; texts under it line up with it and need no heads of their own. */
  label?: boolean
}) {
  const words = useContext(Words)
  const Field = multiline ? Textarea : Input
  const old = words?.outdated(value)
  const say = (wording: string) => words?.say(value, wording)
  return (
    <div className="gmt-room">
      <div className="gmt" data-empty={value.trim() ? undefined : ""} data-heads={label ? "" : undefined}>
        <label className="grid content-start gap-1">
          <span className="gmt-name type-meta">Trong game</span>
          <Field
            aria-label={`${name}: trong game`}
            placeholder={placeholder}
            value={value}
            onChange={(event) => {
              words?.typed(value, event.target.value)
              onChange(event.target.value)
            }}
          />
        </label>
        {words && (
          <div className="gmt-wiki">
            <label className="grid gap-1">
              <span className="gmt-name type-meta">Wiki hiện</span>
              <Field
                aria-label={`${name}: Wiki hiện`}
                placeholder={old ? "Viết lại theo chữ mới" : "Như trong game"}
                value={words.of(value)}
                disabled={!value.trim()}
                aria-invalid={old ? true : undefined}
                onChange={(event) => say(event.target.value)}
              />
            </label>
            {old && (
              <div role="note" className="gmt-old">
                <p className="font-medium">Chữ trong game đã đổi. Bản viết lại cũ:</p>
                <q>{old}</q>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => say(old)}>
                    Lấy lại bản cũ
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => say(value)}>
                    Dùng chữ trong game
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
