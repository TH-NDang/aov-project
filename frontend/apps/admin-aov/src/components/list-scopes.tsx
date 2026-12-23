import type { ReactNode } from "react"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import "./list-scopes.css"

/** One way to narrow a list: a name, or a mark that stands for it where the row has too many for all their names. */
export interface ListScope<K extends string> {
  key: K
  label: string
  icon?: ReactNode
  count?: number
}

/** The parts a list can be narrowed to, all of them in sight over a list as narrow as the one beside an entry. */
export function ListScopes<K extends string>({
  label,
  scopes,
  value,
  onChange,
}: {
  label: string
  scopes: readonly ListScope<K>[]
  value: K
  onChange: (key: K) => void
}) {
  return (
    <FilterTabs label={label} className="lsc-row">
      {scopes.map((scope) => (
        <FilterTab
          key={scope.key}
          active={scope.key === value}
          count={scope.count}
          title={scope.icon ? scope.label : undefined}
          onClick={() => onChange(scope.key)}
        >
          {scope.icon}
          <span className={scope.icon ? "sr-only" : undefined}>{scope.label}</span>
        </FilterTab>
      ))}
    </FilterTabs>
  )
}
