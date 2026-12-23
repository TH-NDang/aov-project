import { useSearchParams } from "react-router"
import { FilterChoices, FilterPopover } from "@/components/filter-popover"
import { NativeSelect } from "@/components/native-select"
import { useSearchPatch } from "@/hooks/use-search-param"
import { KIND_LABELS, PURPOSE_LABELS } from "./video-model"

const FILTERS = ["status", "kind", "purpose"] as const

/** Narrows the Wiki's own videos: what readers see or what was put aside, by what they are about and what for. */
export function WikiVideoFilters() {
  const [params] = useSearchParams()
  const value = (key: (typeof FILTERS)[number]) => params.get(key) ?? ""
  const update = useSearchPatch()
  const selects = [
    { key: "kind", label: "Loại mục", every: "Mọi loại mục", names: KIND_LABELS },
    { key: "purpose", label: "Loại video", every: "Mọi loại video", names: PURPOSE_LABELS },
  ] as const
  return (
    <div className="ml-auto">
      <FilterPopover
        align="end"
        count={FILTERS.filter((key) => value(key)).length}
        onClear={() => update({ status: "", kind: "", purpose: "" })}
      >
        <FilterChoices
          label="Trạng thái"
          options={[
            ["", "Đang hiện"],
            ["HIDDEN", "Đã ẩn"],
          ]}
          value={value("status")}
          onChange={(status) => update({ status })}
        />
        {selects.map(({ key, label, every, names }) => (
          <label key={key} className="grid gap-2">
            <span className="type-label">{label}</span>
            <NativeSelect value={value(key)} onChange={(event) => update({ [key]: event.target.value })}>
              <option value="">{every}</option>
              {Object.entries(names).map(([option, name]) => (
                <option key={option} value={option}>
                  {name}
                </option>
              ))}
            </NativeSelect>
          </label>
        ))}
      </FilterPopover>
    </div>
  )
}
