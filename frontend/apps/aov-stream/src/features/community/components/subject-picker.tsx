import { useId, useMemo, useRef, useState } from "react"
import { MAX_POST_SUBJECTS } from "@aov/community-contracts"
import {
  createReferenceSearchIndex,
  rankReferenceChoices,
  searchReferenceChoices,
} from "@aov/ui/lib/entity-rich-text-editor"
import { entityKindLabel } from "@aov/ui/lib/entity-rich-text"
import { readRunningText } from "@aov/ui/lib/running-text"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { referenceOfKey, useReferenceSet } from "../../../lib/use-references"
import { canBeSubject, namedInText, subjectKeyOf } from "../model/post-subjects"
import { SubjectChip, SubjectMark, subjectName } from "./subject-chip"
import "./subject-picker.css"

/** Choices a search shows at most; a longer list asks for more letters. */
const CHOICES = 24
/** Names found in the text offered at most. */
const FOUND = 4

/**
 * The "Tagged with" row: what the post being written is about. The chosen subjects stand as chips that come off with
 * their ×; "Tag" opens a search over heroes, items, modes, circuits, organizations, competitions, teams, players and
 * people; names the text already has wait under "In the post" for one tap. A post has at most eight.
 */
export function SubjectPicker({
  value,
  onChange,
  text: written,
}: {
  value: readonly string[]
  onChange: (next: string[]) => void
  /** The title and words of the post, where names are found. */
  text: string
}) {
  const { text, languageTag } = useStreamLocale()
  const id = useId()
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const set = useReferenceSet(true)
  const full = value.length >= MAX_POST_SUBJECTS
  const chosen = set ? value.flatMap((key) => referenceOfKey(set, key) ?? []) : []
  const found = useMemo(
    () =>
      set && written.trim()
        ? namedInText(readRunningText(written, set)).found.filter((entity) => !value.includes(subjectKeyOf(entity)))
        : [],
    [set, written, value],
  )
  const index = useMemo(
    () => (set ? createReferenceSearchIndex(set.entities.filter(canBeSubject), languageTag, "vi-VN") : []),
    [set, languageTag],
  )
  const choices = useMemo(
    () =>
      query.trim()
        ? rankReferenceChoices(searchReferenceChoices(index, query), query)
            .filter((choice) => !value.includes(subjectKeyOf(choice.entity)))
            .slice(0, CHOICES)
        : [],
    [index, query, value],
  )
  const add = (key: string) => {
    if (!full && !value.includes(key)) onChange([...value, key])
  }
  const remove = (key: string) => onChange(value.filter((subject) => subject !== key))
  const choose = (position: number) => {
    const choice = choices[position]
    if (!choice) return
    add(subjectKeyOf(choice.entity))
    setQuery("")
    setActive(0)
    input.current?.focus()
  }
  const close = () => {
    setSearching(false)
    setQuery("")
  }
  return (
    <div className="pw-subjects" role="group" aria-labelledby={`${id}-label`}>
      <div className="pw-subjects-head">
        <StreamIcon name="tag" size={16} />
        <span id={`${id}-label`}>{text("Gắn với", "Tagged with")}</span>
        <span className="pw-subjects-count">
          {value.length}/{MAX_POST_SUBJECTS}
        </span>
      </div>
      <div className="pw-subjects-row">
        {chosen.map((entity) => (
          <SubjectChip key={subjectKeyOf(entity)} entity={entity} onRemove={() => remove(subjectKeyOf(entity))} />
        ))}
        {!full && !searching && (
          <button
            type="button"
            className="pw-subjects-add"
            onClick={() => {
              setSearching(true)
              requestAnimationFrame(() => input.current?.focus())
            }}
          >
            <StreamIcon name="plus" size={14} />
            {text("Gắn", "Tag")}
          </button>
        )}
      </div>
      {found.length > 0 && !full && (
        <div className="pw-subjects-found">
          <span>{text("Có trong bài:", "In the post:")}</span>
          {found.slice(0, FOUND).map((entity) => (
            <button
              key={subjectKeyOf(entity)}
              type="button"
              className="pw-subjects-suggest"
              aria-label={text(`Gắn ${subjectName(entity, languageTag)}`, `Tag ${subjectName(entity, languageTag)}`)}
              onClick={() => add(subjectKeyOf(entity))}
            >
              <StreamIcon name="plus" size={12} />
              <SubjectMark entity={entity} />
              {subjectName(entity, languageTag)}
            </button>
          ))}
        </div>
      )}
      {searching && (
        <div className="pw-subjects-search">
          <label className="pw-subjects-field">
            <StreamIcon name="search" size={16} />
            <span className="sr-only">{text("Tìm để gắn", "Search to tag")}</span>
            <input
              ref={input}
              role="combobox"
              aria-expanded={choices.length > 0}
              aria-controls={`${id}-choices`}
              aria-activedescendant={choices.length ? `${id}-choice-${active}` : undefined}
              value={query}
              placeholder={text("Tướng, đội, tuyển thủ, giải…", "Hero, team, player, tournament…")}
              onChange={(event) => {
                setQuery(event.target.value)
                setActive(0)
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") setActive((at) => Math.min(at + 1, choices.length - 1))
                else if (event.key === "ArrowUp") setActive((at) => Math.max(at - 1, 0))
                else if (event.key === "Enter") choose(active)
                else if (event.key === "Escape") close()
                else return
                event.preventDefault()
              }}
            />
            <button
              type="button"
              className="hub-icon-button"
              aria-label={text("Đóng tìm kiếm", "Close the search")}
              onClick={close}
            >
              <StreamIcon name="close" size={16} />
            </button>
          </label>
          {!set ? (
            <p className="pw-subjects-note" role="status">
              {text("Đang tải danh sách…", "Loading the list…")}
            </p>
          ) : query.trim() && !choices.length ? (
            <p className="pw-subjects-note">{text("Không tìm thấy.", "Nothing found.")}</p>
          ) : (
            <div id={`${id}-choices`} role="listbox" className="pw-subjects-choices">
              {choices.map((choice, position) => (
                <button
                  key={subjectKeyOf(choice.entity)}
                  id={`${id}-choice-${position}`}
                  type="button"
                  role="option"
                  aria-selected={position === active}
                  className="pw-subjects-choice"
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(position)}
                  onClick={() => choose(position)}
                >
                  <SubjectMark entity={choice.entity} />
                  <span>{subjectName(choice.entity, languageTag)}</span>
                  <small>{entityKindLabel(choice.entity.kind, languageTag)}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
