import type { LocaleText } from "@aov/ui/lib/locale-text"
import { useWikiText } from "../context/wiki-context"
import type { SkinEntry } from "../lib/skin-api"
import { WikiIcon } from "./wiki-icon"
import { WikiTip } from "./wiki-tip"
import "./skin-name-mark.css"

/** One line for a skin whose name the Wiki translated itself, where the mark's own card has no room; empty for others. */
export const translatedNameLine = (skin: SkinEntry, text: LocaleText) =>
  skin.translatedFrom ? text("Tên do Wiki tự dịch, có thể sai", "Name translated by the Wiki, may be wrong") : ""

/**
 * The small mark after words the Wiki translated itself: pointing at it or pressing it says so in `title`, and in
 * `line` that they may be wrong and what the game writes. For a list, `originals` gives the game's words line by line, and
 * the card opens above the mark so both can be read side by side.
 */
export function TranslatedMark({
  title,
  line,
  originals = [],
}: {
  title: string
  line: string
  originals?: readonly string[]
}) {
  const card = (
    <>
      {line}
      {originals.map((words, index) => (
        <span key={index} className="wiki-translated-words">
          {words}
        </span>
      ))}
    </>
  )
  return (
    <WikiTip press side={originals.length ? "top" : "bottom"} title={title} line={card}>
      <button
        type="button"
        className="wiki-skin-name-mark"
        aria-label={[`${title}. ${line}`, originals.join("; ")].filter(Boolean).join(" ")}
      >
        <WikiIcon name="translated" size={16} />
      </button>
    </WikiTip>
  )
}

/**
 * Stands after the name of a skin that never came out in the reader's language: the Wiki translated the name itself, so
 * it may be wrong. Pointing at it or pressing it says so and gives the name the game uses. Nothing shows for a skin
 * whose name is the game's own.
 */
export function SkinNameMark({ skin }: { skin: SkinEntry }) {
  const text = useWikiText()
  if (!skin.translatedFrom) return null
  return (
    <TranslatedMark
      title={text("Tên do Wiki tự dịch", "Name translated by the Wiki")}
      line={text(
        `Có thể sai. Tên gốc: ${skin.translatedFrom}`,
        `It may be wrong. Original name: ${skin.translatedFrom}`,
      )}
    />
  )
}
