import type { CompetitionEntrant } from "@aov/community-contracts"
import { Input } from "@aov/ui/components/input"
import { NativeSelect } from "@/components/native-select"
import { Chip } from "./parts"

const POOLS = [1, 2, 3, 4, 5, 6, 7, 8]

/**
 * Where a team came from and the draw pot it went in, as the organizer's draw show says them: "AOG" and "Nhóm 1". The
 * names a competition already uses are offered again, so its regions read the same on every team.
 */
export function EntryDrawFields({
  entry,
  name,
  editing,
  known,
  onChange,
}: {
  entry: CompetitionEntrant
  name: string
  editing: boolean
  /** The `via` names the other teams of the competition carry. */
  known: string[]
  onChange: (patch: Pick<CompetitionEntrant, "pool" | "via">) => void
}) {
  if (!editing)
    return (
      <>
        {entry.via && <Chip>{entry.via}</Chip>}
        {entry.pool != null && <Chip>Nhóm {entry.pool}</Chip>}
      </>
    )
  const list = `entry-via-${entry.teamId}`
  return (
    <>
      <Input
        aria-label={`Khu vực hoặc vòng loại của ${name}`}
        placeholder="Khu vực, như AOG"
        className="w-36"
        maxLength={200}
        list={list}
        value={entry.via ?? ""}
        onChange={(event) => onChange({ pool: entry.pool, via: event.target.value || null })}
      />
      <datalist id={list}>
        {known.map((via) => (
          <option key={via} value={via} />
        ))}
      </datalist>
      <NativeSelect
        aria-label={`Nhóm hạt giống của ${name}`}
        className="w-32"
        value={entry.pool ?? ""}
        onChange={(event) => onChange({ pool: event.target.value ? Number(event.target.value) : null, via: entry.via })}
      >
        <option value="">Không chia nhóm</option>
        {POOLS.map((pool) => (
          <option key={pool} value={pool}>
            Nhóm {pool}
          </option>
        ))}
      </NativeSelect>
    </>
  )
}
