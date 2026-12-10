import type { CompetitionEntrant, EntrySource, QualificationLinks } from "@aov/community-contracts"
import { placeOrdinals } from "@aov/community-contracts"
import { Input } from "@aov/ui/components/input"
import { NativeSelect } from "@/components/native-select"
import { useSourceNames } from "./berths-panel"
import { placeWords } from "./qualification-model"
import { Chip } from "./parts"

/** A name cut to fit the list's box on one line; the whole name stays in its title. */
const shortName = (name: string | undefined) => (name && name.length > 34 ? `${name.slice(0, 33).trimEnd()}…` : name)

/**
 * The competition and place a team came through (ADR-051), chosen among the competitions the berths name, such as
 * first place of a domestic league's season. A team with no source keeps its free note and `via`.
 */
export function EntrySourceField({
  entry,
  name,
  editing,
  sources,
  links,
  onChange,
}: {
  entry: CompetitionEntrant
  name: string
  editing: boolean
  /** The competitions the plan's berths name. */
  sources: string[]
  links?: QualificationLinks | null
  onChange: (source: EntrySource | null) => void
}) {
  const choices =
    entry.source && !sources.includes(entry.source.tournamentId) ? [...sources, entry.source.tournamentId] : sources
  const names = useSourceNames(choices, links)
  const source = entry.source
  if (!editing)
    return source ? (
      <Chip tone="info" title={placeWords(source.place, source.placeTo, names[source.tournamentId])}>
        {placeOrdinals(source.place, source.placeTo)} tại {names[source.tournamentId]}
      </Chip>
    ) : null
  if (!choices.length) return null
  return (
    <span className="flex items-center gap-2">
      <span className="type-meta">Vào nhờ</span>
      <NativeSelect
        aria-label={`Giải mà ${name} vào nhờ`}
        title={source ? names[source.tournamentId] : undefined}
        className="w-80 max-w-full"
        value={source?.tournamentId ?? ""}
        onChange={(event) =>
          onChange(
            event.target.value
              ? { tournamentId: event.target.value, place: source?.place ?? 1, placeTo: source?.placeTo ?? null }
              : null,
          )
        }
      >
        <option value="">Không vào nhờ suất</option>
        {choices.map((id) => (
          <option key={id} value={id} title={names[id]}>
            {shortName(names[id])}
          </option>
        ))}
      </NativeSelect>
      {source && (
        <>
          <span className="type-meta">hạng</span>
          <Input
            aria-label={`Hạng của ${name} ở giải đó`}
            type="number"
            min={1}
            max={128}
            className="w-20"
            value={source.place || ""}
            onChange={(event) => onChange({ ...source, place: Number(event.target.value) })}
          />
        </>
      )}
    </span>
  )
}
