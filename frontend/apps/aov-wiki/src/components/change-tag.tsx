import { changeKindLabel, changeKindRank, changeKindTone } from "@aov/ui/lib/change-kinds"
import { changeKindIcon, changeKindIcons } from "@aov/ui/components/change-kind-icons"
import { changeKindMeaning, changeShortWord, countTags } from "../lib/change-short-word"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { WikiIcon } from "./wiki-icon"
import { WikiTip } from "./wiki-tip"
import "./change-tag.css"

/**
 * What a version did to a hero, an item or another entry: its mark, then one short word in the reader's language
 * (Buff, Nerf, Balance… in English, the glossary's words in Vietnamese), bold and slanted in the colour of the change. Pointing at it names
 * the kind in full and says what it means; `explain={false}` leaves that to an element around it that has a card of
 * its own.
 */
export function ChangeTag({ kind, explain = true }: { kind?: string | null; explain?: boolean }) {
  const { locale } = useWikiContext()
  if (!kind) return null
  const tone = changeKindTone(kind)
  return (
    <WikiTip disabled={!explain} title={changeKindLabel(kind, locale)} line={changeKindMeaning(kind, locale)}>
      <span className="wiki-change-tag" data-tone={tone}>
        <ChangeKindMark kind={kind} size={16} />
        <span className="wiki-change-tag-word">{changeShortWord(kind, locale)}</span>
      </span>
    </WikiTip>
  )
}

/** One kind of change in a key: its tag, then what it means, under its full name when the tag says it shorter. */
function ChangeKeyRow({ kind }: { kind: string }) {
  const { locale } = useWikiContext()
  const word = changeShortWord(kind, locale)
  const label = changeKindLabel(kind, locale)
  const meaning = changeKindMeaning(kind, locale)
  return (
    <span className="wiki-change-key-row">
      <ChangeTag kind={kind} explain={false} />
      <span>
        {label === word ? meaning : `${label}: ${meaning.charAt(0).toLocaleLowerCase(locale)}${meaning.slice(1)}`}
      </span>
    </span>
  )
}

/**
 * How many entries a version changed in each way, as tags with counts: "Buff 2 · Nerf 1". Kinds that share a tag, such
 * as a fix and a bug fix, are counted together, in the order the change lists use. With
 * `explain`, where nothing around it is pressed, the tally is a button whose card is the key of its tags, so a reader
 * on a phone learns them with a tap; elsewhere each tag explains itself when pointed at.
 */
export function ChangeTally({
  kinds,
  explain = false,
  compact = false,
}: {
  kinds: ReadonlyMap<string, number>
  explain?: boolean
  /** Words without their marks, the words alone carrying the colours, for a line as narrow as a phone. */
  compact?: boolean
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const tags = countTags(kinds, changeKindRank)
  if (!tags.length) return null
  const label = tags.map(({ kind, count }) => `${count} ${changeShortWord(kind, locale)}`).join(", ")
  const counts = tags.map(({ kind, count }) => (
    <span key={kind} aria-hidden="true">
      <ChangeTag kind={kind} explain={!explain} />
      <span className="wiki-change-tally-count">{count}</span>
    </span>
  ))
  if (!explain)
    return (
      <span className="wiki-change-tally" data-compact={compact || undefined} aria-label={label}>
        {counts}
      </span>
    )
  return (
    <WikiTip
      press
      title={text("Các nhãn thay đổi", "What the tags mean")}
      line={
        <span className="wiki-change-key">
          {tags
            .flatMap(({ kinds: held }) => held)
            .map((kind) => (
              <ChangeKeyRow key={kind} kind={kind} />
            ))}
        </span>
      }
    >
      <button
        type="button"
        className="wiki-change-tally"
        data-explain=""
        data-compact={compact || undefined}
        aria-label={text(`${label}. Xem nghĩa các nhãn`, `${label}. See what the tags mean`)}
      >
        {counts}
        <WikiIcon name="info" size={16} />
      </button>
    </WikiTip>
  )
}

/**
 * The mark of a change kind: the shared change icon (`changeKindIcons`, also drawn by Admin) in a soft disc of the
 * kind's colour — a rising line for a buff (red), a falling one for a nerf (green), a hammer for a rework, a falling
 * star for something new. A kind without a mark of its own reads as an adjustment. The icon is drawn at a whole number
 * of pixels so its lines stay sharp.
 */
export function ChangeKindMark({ kind, size = 20 }: { kind?: string | null; size?: number }) {
  if (!kind) return null
  const tone = changeKindTone(kind)
  const Icon = changeKindIcon(kind) ?? changeKindIcons.ADJUSTMENT
  return (
    <span
      className="wiki-change-mark"
      data-tone={tone}
      data-kind={kind === "REMOVED" ? "removed" : undefined}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Icon size={Math.round(size * 0.68)} strokeWidth={2.75} />
    </span>
  )
}
