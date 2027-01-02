import { useWikiContext, wikiText } from "../../context/wiki-context"
import { WikiIcon } from "../../components/wiki-icon"
import { useVersionBefore } from "./use-arcana-before"
import "./arcana-changes-switch.css"

/** The address parameter that keeps the arcana board to the arcana the version on screen changed. */
export const CHANGED_ONLY = "changed"

export const changedOnly = (params: URLSearchParams) => params.get(CHANGED_ONLY) === "1"

/**
 * What the arcana page shows under its changes in place of their names: the board marks the changed arcana itself, with
 * their old figures struck through beside the new ones, so this line only narrows the board to them and says where
 * the struck figures come from.
 */
export function ArcanaChangesSwitch({
  params,
  onFilters,
}: {
  params: URLSearchParams
  onFilters: (filters: Record<string, string | null>) => void
}) {
  const { locale, shownPatch } = useWikiContext()
  const before = useVersionBefore()
  const on = changedOnly(params)
  return (
    <div className="wiki-arcana-changes">
      <button
        type="button"
        className="wiki-arcana-changes-switch"
        aria-pressed={on}
        onClick={() => onFilters({ [CHANGED_ONLY]: on ? null : "1" })}
      >
        <span className="wiki-arcana-changes-box" aria-hidden="true">
          {on && <WikiIcon name="check" size={14} />}
        </span>
        {wikiText(locale, "Chỉ xem ngọc thay đổi", "Changed arcana only")}
      </button>
      {before && (
        <p className="wiki-arcana-changes-key">
          {/* The words that name the struck figures are struck themselves, so the line is its own key. */}
          <s>{wikiText(locale, "Số gạch ngang", "Struck-through figures")}</s>
          {shownPatch?.onTest && !shownPatch.playedIn
            ? wikiText(locale, " là số ở bản hiện tại.", " are from the current version.")
            : wikiText(locale, " là số ở bản trước.", " are from the version before.")}
        </p>
      )}
    </div>
  )
}
