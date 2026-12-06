import type { CompetitionEntrant, EntrySource, QualificationLinks } from "@aov/community-contracts"
import { placeRange } from "@aov/community-contracts"
import { Input } from "@aov/ui/components/input"
import { NativeSelect } from "@/components/native-select"
import { useSourceNames } from "./berths-panel"
import { Chip } from "./parts"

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
      <Chip tone="info">
        Hạng {placeRange(source.place, source.placeTo)} · {names[source.tournamentId]}
      </Chip>
    ) : null
  if (!choices.length) return null
  return (
    <>
      <NativeSelect
        aria-label={`Giải mà ${name} vào nhờ`}
        className="w-48"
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
          <option key={id} value={id}>
            {names[id]}
          </option>
        ))}
      </NativeSelect>
      {source && (
        <Input
          aria-label={`Hạng của ${name} ở giải đó`}
          type="number"
          min={1}
          max={128}
          className="w-20"
          value={source.place || ""}
          onChange={(event) => onChange({ ...source, place: Number(event.target.value) })}
        />
      )}
    </>
  )
}
