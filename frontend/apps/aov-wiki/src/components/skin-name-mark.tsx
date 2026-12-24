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
 * Stands after the name of a skin that never came out in the reader's language: the Wiki translated the name itself, so
 * it may be wrong. Pointing at it or pressing it says so and gives the name the game uses. Nothing shows for a skin
 * whose name is the game's own.
 */
export function SkinNameMark({ skin }: { skin: SkinEntry }) {
  const text = useWikiText()
  if (!skin.translatedFrom) return null
  const title = text("Tên do Wiki tự dịch", "Name translated by the Wiki")
  const line = text(
    `Có thể sai. Tên gốc: ${skin.translatedFrom}`,
    `It may be wrong. Original name: ${skin.translatedFrom}`,
  )
  return (
    <WikiTip press side="bottom" title={title} line={line}>
      <button type="button" className="wiki-skin-name-mark" aria-label={`${title}. ${line}`}>
        <WikiIcon name="translated" size={16} />
      </button>
    </WikiTip>
  )
}
