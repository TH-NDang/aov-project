import { useId, useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { warehouseText, type WarehouseContent, type WarehouseStat } from "@aov/ui/lib/warehouse-content"
import { NativeSelect } from "@/components/native-select"
import { type WarehouseEntry } from "../../model/warehouse-types"

const OTHER = "other"
const GRID = "grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_2rem] items-center gap-1.5"

/** The stats of an entry, each picked by the name players read. */
export function WarehouseStatsEditor({
  stats,
  catalog,
  locale,
  onChange,
  knownStats = [],
}: {
  stats: WarehouseStat[]
  catalog: WarehouseEntry<WarehouseContent & { stats?: WarehouseStat[] }>[]
  locale: string
  onChange: (stats: WarehouseStat[]) => void
  /** Offered on top of the stats the catalog already uses. */
  knownStats?: { key: string; label: string }[]
}) {
  const unitList = useId()
  // A stat no entry has yet is written by its code.
  const [typing, setTyping] = useState<number | null>(null)
  const names = new Map<string, string>(knownStats.map(({ key, label }) => [key, label]))
  const units = new Set<string>(["%"])
  for (const { content } of catalog) {
    const labels = warehouseText(content.translations, locale)?.statLabels
    for (const stat of content.stats ?? []) {
      if (stat.key) names.set(stat.key, labels?.[stat.key] || names.get(stat.key) || stat.key)
      if (stat.unit) units.add(stat.unit)
    }
  }
  const options = [...names].sort(([, a], [, b]) => a.localeCompare(b, locale))
  const update = (index: number, patch: Partial<WarehouseStat>) =>
    onChange(stats.map((stat, i) => (i === index ? { ...stat, ...patch } : stat)))
  return (
    <fieldset aria-label="Chỉ số" className="min-w-0 space-y-2">
      <datalist id={unitList}>
        {[...units].map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>
      {stats.length > 0 && (
        <div className={`${GRID} type-label`} aria-hidden="true">
          <span>Chỉ số</span>
          <span>Giá trị</span>
          <span>Đơn vị</span>
        </div>
      )}
      {stats.map((stat, index) => (
        <div className={GRID} key={index}>
          {typing === index ? (
            <Input
              autoFocus
              aria-label={`Mã chỉ số ${index + 1}`}
              placeholder="Mã chỉ số"
              value={stat.key}
              onChange={(event) => update(index, { key: event.target.value })}
            />
          ) : (
            <NativeSelect
              aria-label={`Chỉ số ${index + 1}`}
              value={stat.key}
              onChange={({ target: { value } }) => (value === OTHER ? setTyping(index) : update(index, { key: value }))}
            >
              {!stat.key && <option value="">Chọn chỉ số</option>}
              {stat.key && !names.has(stat.key) && <option value={stat.key}>{stat.key}</option>}
              {options.map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
              <option value={OTHER}>Chỉ số khác…</option>
            </NativeSelect>
          )}
          <Input
            type="number"
            step="any"
            aria-label={`Giá trị ${index + 1}`}
            value={stat.value}
            onChange={(event) => update(index, { value: Number(event.target.value) })}
          />
          <Input
            list={unitList}
            aria-label={`Đơn vị ${index + 1}`}
            value={stat.unit ?? ""}
            onChange={(event) => update(index, { unit: event.target.value || null })}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Bỏ chỉ số ${index + 1}`}
            onClick={() => {
              setTyping(null)
              onChange(stats.filter((_, i) => i !== index))
            }}
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setTyping(null)
          onChange([...stats, { key: "", value: 0, unit: null }])
        }}
      >
        <Plus /> Thêm chỉ số
      </Button>
    </fieldset>
  )
}
