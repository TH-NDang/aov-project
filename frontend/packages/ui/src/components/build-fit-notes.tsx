import { TriangleAlert } from "lucide-react"
import { buildFitText, type BuildFitWarning, type FitNames } from "@aov/ui/lib/build-fit"
import { localeText } from "@aov/ui/lib/locale-text"
import "./build-fit-notes.css"

const WORDS = {
  title: { vi: "Lưu ý về build", en: "Build notes" },
  keep: { vi: "Giữ nguyên", en: "Keep" },
  keepTitle: { vi: "Build này đúng như vậy, ẩn cảnh báo", en: "The build is right as it is, hide the note" },
  kept: { vi: "cảnh báo đã giữ nguyên", en: "notes kept as they are" },
  show: { vi: "Hiện lại", en: "Show again" },
}

/**
 * The soft warnings of a build (ADR-054), each in one short sentence, under the build they are about. They never stop
 * anything. Where `onKeep` is given each one can be waved away ("the build is right as it is") and `onShowKept` brings
 * them back; the caller keeps which ones were waved away. Renders nothing when there is nothing to say.
 */
export function BuildFitNotes({
  warnings,
  names,
  locale = "vi-VN",
  kept,
  onKeep,
  onShowKept,
  className,
}: {
  warnings: readonly BuildFitWarning[]
  names: FitNames
  locale?: string
  /** The keys of the warnings waved away. */
  kept?: ReadonlySet<string>
  onKeep?: (key: string) => void
  onShowKept?: () => void
  className?: string
}) {
  const text = localeText(locale)
  const pick = (words: { vi: string; en: string }) => text(words.vi, words.en)
  const shown = warnings.filter((warning) => !kept?.has(warning.key))
  const hidden = warnings.length - shown.length
  if (!shown.length && !hidden) return null
  return (
    <section className={["aov-fit", className].filter(Boolean).join(" ")} aria-label={pick(WORDS.title)}>
      {shown.length > 0 && (
        <ul className="aov-fit-list">
          {shown.map((warning) => (
            <li key={warning.key} className="aov-fit-row">
              <TriangleAlert className="aov-fit-sign" size={14} aria-hidden />
              <span className="aov-fit-text">{buildFitText(warning, names, locale)}</span>
              {onKeep && (
                <button
                  type="button"
                  className="aov-fit-keep"
                  title={pick(WORDS.keepTitle)}
                  onClick={() => onKeep(warning.key)}
                >
                  {pick(WORDS.keep)}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <p className="aov-fit-kept">
          <span>
            {hidden} {pick(WORDS.kept)}
          </span>
          {onShowKept && (
            <button type="button" className="aov-fit-keep" onClick={onShowKept}>
              {pick(WORDS.show)}
            </button>
          )}
        </p>
      )}
    </section>
  )
}
