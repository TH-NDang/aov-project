import { useState } from "react"
import { Input } from "@aov/ui/components/input"
import { namedGroups } from "@aov/ui/lib/game-mode"
import { EntryPart } from "@/components/entry-part"
import { headsByCode, usePublicHeroes } from "@/lib/public-heroes"
import { HeroCodePicker, SuggestInput } from "./entry-controls"
import type { ModeHero } from "./game-mode-api"
import { RowsEditor } from "./rows-editor"

/** The heroes the mode lists, by side where it has sides, or those that change in it. */
export function ModeHeroes({ heroes, onChange }: { heroes: ModeHero[]; onChange?: (heroes: ModeHero[]) => void }) {
  const [editing, setEditing] = useState(false)
  return (
    <EntryPart
      title="Tướng riêng"
      empty={!heroes.length}
      editing={editing && !!onChange}
      onEdit={onChange && (() => setEditing(true))}
      onDone={() => setEditing(false)}
      form={() => <HeroRows heroes={heroes} onChange={(next) => onChange?.(next)} />}
    >
      {namedGroups(heroes, (hero) => hero.group).map(({ name, entries }) => (
        <section key={name} className="gmp-list">
          {name && (
            <h3 className="type-label">
              {name} <span className="type-meta">{entries.length}</span>
            </h3>
          )}
          <Heroes heroes={entries} />
        </section>
      ))}
    </EntryPart>
  )
}

/** Each with the face the Wiki lists; a hero not linked to the library keeps its initial. */
function Heroes({ heroes }: { heroes: ModeHero[] }) {
  const heads = usePublicHeroes(headsByCode).data
  return (
    <ul className="gmp-cells">
      {heroes.map((hero, at) => {
        const head = hero.heroCode ? heads?.get(hero.heroCode) : undefined
        return (
          <li key={at} className="gmp-cell">
            {head ? <img src={head} alt="" loading="lazy" /> : <span aria-hidden>{hero.name.slice(0, 1)}</span>}
            <span className="min-w-0">
              <span className="type-label block truncate">{hero.name}</span>
              {hero.note && <span className="type-meta block break-words">{hero.note}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function HeroRows({ heroes, onChange }: { heroes: ModeHero[]; onChange: (heroes: ModeHero[]) => void }) {
  return (
    <RowsEditor
      rows={heroes}
      empty={{ heroCode: null, name: "", note: null, group: null }}
      onChange={onChange}
      render={(hero, update) => (
        <div className="rwe-fields">
          <Input
            value={hero.name}
            aria-label="Tên tướng"
            placeholder="Tên"
            onChange={(event) => update({ ...hero, name: event.target.value })}
          />
          <HeroCodePicker
            value={hero.heroCode ?? null}
            unitName={hero.name}
            onChange={(heroCode) => update({ ...hero, heroCode })}
          />
          <SuggestInput
            label="Nhóm tướng"
            placeholder="Nhóm hoặc phe"
            value={hero.group ?? ""}
            suggestions={heroes.map((other) => other.group ?? "")}
            onChange={(group) => update({ ...hero, group: group || null })}
          />
          <Input
            value={hero.note ?? ""}
            aria-label="Ghi chú về tướng"
            placeholder="Ghi chú"
            onChange={(event) => update({ ...hero, note: event.target.value || null })}
          />
        </div>
      )}
    />
  )
}
