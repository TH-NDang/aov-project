import type { WarehouseTranslation } from "@aov/ui/lib/warehouse-content"
import { AdminRichTextPreview } from "../../../terminology/rich-text-field"

/**
 * Joins the line breaks copied from the game's narrow text boxes: a line that stops mid-sentence and carries on in
 * lower case. Breaks that start a stat, an effect or a new sentence stay where they are.
 */
export function joinWrappedLines(text: string) {
  return text.replace(/([^\s.:;!?)\]])[ \t]*\r?\n[ \t]*(?=\p{Ll})/gu, "$1 ")
}

/** The summary and the whole description as they were written, with the effects listed on their own. */
export function WarehouseDescription({ text }: { text: WarehouseTranslation }) {
  return (
    <div className="space-y-3">
      {text.summary && text.summary !== text.description && (
        <div className="type-body text-muted-foreground">
          <AdminRichTextPreview text={text.summary} locale={text.locale} />
        </div>
      )}
      {text.description ? (
        // The description is read line by line: each stat and each effect starts its own line.
        <div className="type-body whitespace-pre-line">
          <AdminRichTextPreview text={joinWrappedLines(text.description)} locale={text.locale} />
        </div>
      ) : (
        <p className="type-meta">Chưa có mô tả.</p>
      )}
      {!!text.effects?.length && (
        <ul className="space-y-2">
          {text.effects.map((effect, index) => (
            <li key={index} className="type-body whitespace-pre-line">
              <span className="font-semibold">{effect.name || effect.key}</span>
              {effect.type && <span className="type-meta"> ({effect.type})</span>}
              {effect.description && (
                <AdminRichTextPreview text={joinWrappedLines(effect.description)} locale={text.locale} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
