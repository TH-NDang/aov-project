import { useState } from "react"
import { Input } from "@aov/ui/components/input"
import { EntryPart } from "@/components/entry-part"
import type { ModeContent } from "./game-mode-api"
import { RowsEditor } from "./rows-editor"

type Sources = ModeContent["sources"]

/** Where a mode, its guide or its map was read: what it is called, and its link when it has one. */
export function SourcesPart({ sources, onChange }: { sources: Sources; onChange?: (sources: Sources) => void }) {
  const [editing, setEditing] = useState(false)
  return (
    <EntryPart
      title="Nguồn"
      empty={!sources.length}
      editing={editing && !!onChange}
      onEdit={onChange && (() => setEditing(true))}
      onDone={() => setEditing(false)}
      form={() => (
        <RowsEditor
          rows={sources}
          empty={{ label: "", url: null, observedOn: null }}
          onChange={(next) => onChange?.(next)}
          render={(source, update) => (
            <div className="rwe-fields">
              <Input
                value={source.label}
                aria-label="Tên nguồn"
                placeholder="Bách khoa trong game"
                onChange={(event) => update({ ...source, label: event.target.value })}
              />
              <Input
                value={source.url ?? ""}
                type="url"
                aria-label="Đường dẫn của nguồn"
                placeholder="https://"
                onChange={(event) => update({ ...source, url: event.target.value || null })}
              />
            </div>
          )}
        />
      )}
    >
      <ul className="type-body grid gap-1">
        {sources.map((source, at) => (
          <li key={at} className="break-words">
            {source.url ? (
              <a href={source.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                {source.label || source.url}
              </a>
            ) : (
              source.label
            )}
          </li>
        ))}
      </ul>
    </EntryPart>
  )
}
