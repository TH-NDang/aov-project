import { memo, useEffect, useRef, useState, type ReactNode } from "react"
import { Copy } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Textarea } from "@aov/ui/components/textarea"
import { referenceInputPlainText } from "@aov/ui/lib/reference-input-dom"
import { AdminEntityText } from "@/features/terminology/catalog"
import { AdminDescriptionField } from "@/features/terminology/rich-text-field"
import { editorLink, fieldLabel, type CoverageEntry } from "./translation-model"
import { isShort, isTypedHere, readsAlike } from "./typed-texts"

const MAX_LENGTH: Record<string, number> = { name: 120, title: 160 }

interface FieldProps {
  entry: CoverageEntry
  field: string
  source: string
  /** Who the text belongs to, in the place of the source of a name. */
  lead?: ReactNode
  label: string
  locale: string
  value: string
  /** Why the text cannot be saved as it stands. */
  hint?: string
  /** A translation typed for the same name elsewhere on the page. */
  offered?: string
  disabled: boolean
  onType: (entry: CoverageEntry, locale: string, field: string, text: string) => void
}

/** One text a language lacks: what it says, and the box its translation is typed into. */
export const TranslationField = memo(function TranslationField(props: FieldProps) {
  const { entry, field, source, lead, label, locale, value, hint, offered, disabled, onType } = props
  const type = (text: string) => onType(entry, locale, field, text)
  const short = isShort(field)
  // A text with colours and references starts from the original, so only its words are typed over.
  const copies = !value && (short ? readsAlike(source) : true)

  return (
    <div className="trr-field" data-short={short || undefined}>
      {lead ?? (
        <div className="trr-source">
          <p className="type-meta">{fieldLabel(field)}</p>
          <div className="type-body whitespace-pre-line">
            <AdminEntityText text={source} />
          </div>
        </div>
      )}
      {!isTypedHere(field) ? (
        <p className="type-meta trr-elsewhere">
          <Link to={editorLink(entry, locale)}>Dịch hiệu ứng ở trang của mục</Link>
        </p>
      ) : (
        <div className="trr-target">
          <div className="trr-box" data-copies={(copies && !disabled) || undefined}>
            {short ? (
              <Input
                data-translate
                lang={locale}
                aria-label={label}
                placeholder={fieldLabel(field)}
                maxLength={MAX_LENGTH[field] ?? 500}
                value={value}
                disabled={disabled}
                onChange={(event) => type(event.target.value)}
              />
            ) : entry.area === "GAME_MODE" ? (
              // A mode's texts are plain, as its own page writes them.
              <Textarea
                data-translate
                lang={locale}
                aria-label={label}
                placeholder={fieldLabel(field)}
                className="min-h-9"
                value={value}
                disabled={disabled}
                onChange={(event) => type(event.target.value)}
              />
            ) : (
              <LongBox
                label={label}
                called={fieldLabel(field)}
                locale={locale}
                value={value}
                disabled={disabled}
                onChange={type}
              />
            )}
            {copies && !disabled && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="trr-copy"
                aria-label={`Chép bản gốc: ${label}`}
                title="Chép bản gốc"
                onClick={() => type(source)}
              >
                <Copy aria-hidden />
              </Button>
            )}
          </div>
          {!value && offered && (
            <Button type="button" variant="outline" size="sm" className="trr-offer" onClick={() => type(offered)}>
              Dùng “{offered}”
            </Button>
          )}
          {hint && <p className="trr-hint type-meta">{hint}</p>}
        </div>
      )}
    </div>
  )
})

/**
 * The shared description editor, built only for the boxes being written in: a list shows forty of them at once. A text
 * that came from a file or the original is read in the closed box.
 */
function LongBox({
  label,
  called,
  locale,
  value,
  disabled,
  onChange,
}: {
  label: string
  called: string
  locale: string
  value: string
  disabled: boolean
  onChange: (text: string) => void
}) {
  const [opened, setOpened] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (opened) box.current?.querySelector<HTMLElement>("[contenteditable=true], textarea")?.focus()
  }, [opened])

  if (!opened)
    return (
      <button
        type="button"
        data-translate
        className="trr-closed"
        data-filled={!!value || undefined}
        lang={value ? locale : undefined}
        aria-label={label}
        disabled={disabled}
        onFocus={() => setOpened(true)}
        onClick={() => setOpened(true)}
      >
        <span className="type-body">{value ? referenceInputPlainText(value) : called}</span>
      </button>
    )
  return (
    <div ref={box} className="min-w-0 flex-1">
      <AdminDescriptionField
        label={label}
        hideLabel
        size="short"
        toolbar={false}
        locale={locale}
        value={value}
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  )
}
