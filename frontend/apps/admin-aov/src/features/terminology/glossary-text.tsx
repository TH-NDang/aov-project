import { useId, useState } from "react"
import { Input } from "@aov/ui/components/input"
import { Textarea } from "@aov/ui/components/textarea"
import { EntryPart } from "@/components/entry-part"
import { AdminEntityText } from "./catalog"
import { catalogLanguageName } from "./catalog-languages"
import { parseAliases, type EntryText } from "./glossary-model"
import { AdminDescriptionField } from "./rich-text-field"

/** What an entry is called and said to be in one language, read or written where it stands. */
export function GlossaryText({
  locale,
  title,
  text,
  term,
  named,
  headed,
  editing,
  onEdit,
  onDone,
  onChange,
}: {
  locale: string
  title: string
  text?: EntryText
  /** A term is explained; anything else is only introduced where it is mentioned. */
  term: boolean
  /** The name and the text come from the page of a hero, so only the other names are written here. */
  named: boolean
  /** The page head says the name already. */
  headed: boolean
  editing: boolean
  onEdit?: () => void
  onDone: () => void
  onChange: (patch: Partial<EntryText>) => void
}) {
  const { name = "", aliases = [], description = "" } = text ?? {}
  return (
    <EntryPart
      title={title}
      editing={editing}
      onEdit={onEdit}
      onDone={onDone}
      empty={!name && !aliases.length && !description}
      form={() => (
        <>
          {!named && (
            <label className="grid gap-1.5">
              <span className="type-label">Tên</span>
              <Input
                lang={locale}
                maxLength={200}
                value={name}
                onChange={(event) => onChange({ name: event.target.value })}
              />
            </label>
          )}
          <AliasField locale={locale} aliases={aliases} onChange={(next) => onChange({ aliases: next })} />
          {!named && (
            <AdminDescriptionField
              label={term ? "Định nghĩa" : "Giới thiệu ngắn"}
              maxLength={4000}
              locale={locale}
              value={description}
              onChange={(next) => onChange({ description: next })}
            />
          )}
        </>
      )}
    >
      <div className="gle-text">
        {!headed && <p className={name ? "type-label" : "type-meta"}>{name || "Chưa có tên"}</p>}
        {description ? (
          <div className="type-body whitespace-pre-line">
            <AdminEntityText text={description} />
          </div>
        ) : (
          term && <p className="type-meta">Chưa có định nghĩa</p>
        )}
        {(aliases.length > 0 || !term) && (
          <p className="type-meta">{aliases.length ? `Còn gọi là ${aliases.join(", ")}` : "Chưa có tên gọi khác"}</p>
        )}
      </div>
    </EntryPart>
  )
}

/** The other names, one to a line. The lines stay as typed, so a new empty one can be started. */
function AliasField({
  locale,
  aliases,
  onChange,
}: {
  locale: string
  aliases: string[]
  onChange: (aliases: string[]) => void
}) {
  const [lines, setLines] = useState(() => aliases.join("\n"))
  const id = useId()
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="type-label">
        Tên gọi khác
      </label>
      <Textarea
        id={id}
        rows={3}
        lang={locale}
        placeholder="Mỗi dòng một tên"
        aria-description={`Tên gọi khác ${catalogLanguageName(locale)}, mỗi dòng một tên`}
        maxLength={4200}
        value={lines}
        onChange={(event) => {
          setLines(event.target.value)
          onChange(parseAliases(event.target.value))
        }}
      />
    </div>
  )
}
