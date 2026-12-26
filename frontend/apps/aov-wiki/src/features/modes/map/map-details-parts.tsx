import { useState, type CSSProperties, type ReactNode } from "react"
import { clock, timingText, type MapContent, type MapObject, type MapTiming } from "@aov/ui/lib/battle-map"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { ObjectIcon } from "./map-marker"
import { MatchTime } from "./map-time"

export type Images = Record<string, ModeImage>
export type Pick = (ref: string) => void

/** The id of the name at the head of a text, for the card or the dialog around it. */
export const DETAILS_NAME = "wiki-map-details-name"

/** What the head of every text needs. */
export interface TextProps {
  content: MapContent
  images: Images
  onPick: Pick
  tools: ReactNode
}

/** The name of a place with what can be done with the text at its end. */
export function Head({
  mark,
  name,
  line,
  beside,
  tools,
  credit,
}: {
  mark?: ReactNode
  name: string
  line?: ReactNode
  beside?: ReactNode
  tools: ReactNode
  /** Where the picture comes from; beside the name, so nothing lies on the picture. */
  credit?: ReactNode
}) {
  return (
    <header className="wiki-map-details-head" data-grip>
      {mark}
      <div>
        <h2 id={DETAILS_NAME}>{name}</h2>
        {line && <p>{line}</p>}
      </div>
      {beside}
      <span className="wiki-map-details-tools">
        {credit}
        {tools}
      </span>
    </header>
  )
}

/** The row that leads to the other forms of a monster or to the other roles, right under the name. */
export function Tabs({ children }: { children: ReactNode }) {
  return <div className="wiki-map-details-tabs">{children}</div>
}

/** The most forms that stand side by side; more of them take two columns. */
export const IN_A_ROW = 3

/** The monsters or soldiers of one family, or those that take turns: each a tab of the same width. */
export function FormTabs({
  forms,
  images,
  label,
  chosen,
  timed,
  onPick,
}: {
  forms: readonly MapObject[]
  images: Images
  label: string
  /** The code of the one that is read, where the card speaks of one of them. */
  chosen?: string
  /** Says when each comes under its name. */
  timed?: boolean
  onPick: (form: MapObject) => void
}) {
  const letters = Math.max(...forms.map(({ name }) => name.length))
  return (
    <Tabs>
      <div
        className="wiki-map-forms"
        data-three={forms.length === IN_A_ROW || undefined}
        data-many={forms.length > IN_A_ROW || undefined}
        role="group"
        aria-label={label}
        style={{ "--letters": letters } as CSSProperties}
      >
        {forms.map((form) => {
          const seconds = timed ? form.firstSpawn?.seconds : null
          return (
            <button
              type="button"
              key={form.code}
              aria-pressed={chosen == null ? undefined : form.code === chosen}
              onClick={() => onPick(form)}
            >
              <ObjectIcon object={form} images={images} size={24} />
              <span>
                <b>{form.name}</b>
                {seconds != null && (
                  <em>
                    <MatchTime seconds={seconds} />
                  </em>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </Tabs>
  )
}

/** What is read about the place: the only part of a card that scrolls, so its scrollbar starts under the name. */
export function Body({ children }: { children: ReactNode }) {
  return <div className="wiki-map-details-body">{children}</div>
}

export function CloseButton({ onClose }: { onClose: () => void }) {
  const text = useWikiText()
  return (
    <button type="button" aria-label={text("Đóng", "Close")} onClick={onClose}>
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="m6 6 12 12M18 6 6 18" />
      </svg>
    </button>
  )
}

/** Places as chips with their icon. */
export function PlaceChips({ objects, images, onPick }: { objects: MapObject[]; images: Images; onPick: Pick }) {
  return (
    <ul className="wiki-map-chips">
      {objects.map((object) => (
        <li key={object.code}>
          <button type="button" onClick={() => onPick(object.code)}>
            <ObjectIcon object={object} images={images} size={20} />
            {object.name}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** A value longer than this takes a row to itself. */
const TILE = 14

/** The longest wording that still reads as a value in the row of facts. */
const FACT_LENGTH = 34

/**
 * The game's wording of a time as a value for the row of facts and the condition it adds, which reads as a line of its
 * own: "3 minutes · Random in either cave" splits at the dot, a whole sentence is all condition.
 */
export function timeParts(value: string | null) {
  if (!value) return { fact: null, note: null }
  const [first, ...rest] = value.split(" · ")
  if (first!.length > FACT_LENGTH) return { fact: null, note: value }
  return { fact: first!, note: rest.join(", ") || null }
}

/**
 * When something of a match happens, as the clock shows it: "15:00", like the marks of the match. The game's wording
 * says the same in more letters, so only what it adds to the time is kept, as a line.
 */
export function momentParts(timing: MapTiming | null | undefined) {
  const at = timing?.seconds
  if (at == null) return { ...timeParts(timingText(timing)), at }
  const note = timing?.note?.trim()
  return { fact: clock(at), note: note && note.length > TILE ? note : null, at }
}

/** One fact of a place, left out while it has no value. */
export interface Fact {
  key: string
  name: string
  value: string | null | undefined
  /** The second of the match the value stands for, where it is a time on its clock. */
  at?: number | null
  side?: string
}

/** The facts of a place, a tile each. */
export function Facts({ facts }: { facts: readonly Fact[] }) {
  const shown = facts.filter((fact) => fact.value)
  if (!shown.length) return null
  return (
    <dl className="wiki-map-facts">
      {shown.map((fact) => (
        <div key={fact.key} data-side={fact.side} data-wide={fact.value!.length > TILE || undefined}>
          <dt>{fact.name}</dt>
          <dd>{fact.at == null ? fact.value : <MatchTime seconds={fact.at} press />}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The game's wording around a thing's times, a line each. */
export const Notes = ({ notes }: { notes: readonly (string | null | undefined)[] }) =>
  notes.map(
    (note, index) =>
      note && (
        <p key={index} className="wiki-map-note">
          {note}
        </p>
      ),
  )

/** Copies the address of this place, for notes and messages that point at it. */
export function CopyLink({ reference }: { reference: string }) {
  const text = useWikiText()
  const [copied, setCopied] = useState<string | null>(null)
  const done = copied === reference
  const label = done ? text("Đã chép", "Copied") : text("Chép liên kết", "Copy link")
  const copy = async () => {
    const url = new URL(window.location.href)
    url.searchParams.set("at", reference)
    try {
      await navigator.clipboard.writeText(url.toString())
      setCopied(reference)
      window.setTimeout(() => setCopied(null), 1800)
    } catch {
      setCopied(null)
    }
  }
  return (
    <WikiTip title={label}>
      <button type="button" aria-label={label} onClick={() => void copy()}>
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          {done ? (
            <path d="m5 12 5 5 9-10" />
          ) : (
            <path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" />
          )}
        </svg>
      </button>
    </WikiTip>
  )
}
