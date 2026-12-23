import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { marketName } from "@aov/ui/lib/locale-text"
import { NativeSelect } from "@/components/native-select"
import { Segmented } from "@/components/segmented"
import { captureDay } from "@/lib/capture-day"
import type { RankingSummary } from "./ranking-api"
import { METRICS, METRIC_ORDER, ROLE_LABELS, type SortKey } from "./ranking-model"

const ROLES: [string, string][] = [["", "Tất cả"], ...Object.entries(ROLE_LABELS)]

/**
 * What the table is about, on one line: the server, the role, and the numbers or how they moved. A narrow screen has
 * lists to pick from in place of buttons, and the order too, as it has no headings to press.
 */
export function RankingFilters({
  regions,
  region,
  onRegion,
  role,
  onRole,
  sort,
  onSort,
  byChange,
  onByChange,
  others,
  compared,
  onCompare,
}: {
  regions: readonly string[]
  region: string
  onRegion: (region: string) => void
  role: string
  onRole: (role: string) => void
  sort: SortKey
  onSort: (sort: SortKey) => void
  byChange: boolean
  onByChange: (byChange: boolean) => void
  /** The snapshots this one can be compared with; without any there is no change to show. */
  others: readonly RankingSummary[]
  compared: RankingSummary | null
  onCompare: (id: string) => void
}) {
  const regionNames = regions.map((code) => [code, marketName(code, "vi-VN")] as const)
  const dayOf = (snapshot: RankingSummary) => captureDay(snapshot.capturedAt, snapshot.sourceTimeZone)
  return (
    <div className="rkp-filters">
      {regions.length > 1 && (
        <>
          <div className="rkp-wide">
            <Segmented label="Khu vực" value={region} options={regionNames} onChange={onRegion} />
          </div>
          <NativeSelect
            aria-label="Khu vực"
            className="rkp-narrow"
            value={region}
            onChange={(event) => onRegion(event.target.value)}
          >
            {regionNames.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </NativeSelect>
        </>
      )}
      <FilterTabs label="Vai trò" className="rkp-roles rkp-wide border-b-0 p-0">
        {ROLES.map(([value, name]) => (
          <FilterTab key={value} active={value === role} onClick={() => onRole(value)}>
            {name}
          </FilterTab>
        ))}
      </FilterTabs>
      <NativeSelect
        aria-label="Vai trò"
        className="rkp-narrow"
        value={role}
        onChange={(event) => onRole(event.target.value)}
      >
        {ROLES.map(([value, name]) => (
          <option key={value} value={value}>
            {value ? name : "Mọi vai trò"}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label="Xếp theo"
        className="rkp-narrow"
        value={sort}
        onChange={(event) => onSort(event.target.value as SortKey)}
      >
        <option value="TIER">Theo tier</option>
        {METRIC_ORDER.map((metric) => (
          <option key={metric} value={metric}>
            Theo {METRICS[metric].short.toLowerCase()}
          </option>
        ))}
      </NativeSelect>
      {compared && (
        <div className="rkp-change rkp-wide">
          {byChange &&
            (others.length > 1 ? (
              <NativeSelect aria-label="So với" value={compared.id} onChange={(event) => onCompare(event.target.value)}>
                {others.map((snapshot) => (
                  <option key={snapshot.id} value={snapshot.id}>
                    So với {dayOf(snapshot)}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              <span className="type-meta">So với {dayOf(compared)}</span>
            ))}
          <Segmented
            label="Cách xem"
            value={byChange ? "change" : "value"}
            options={[
              ["value", "Số liệu"],
              ["change", "Thay đổi"],
            ]}
            onChange={(value) => onByChange(value === "change")}
          />
        </div>
      )}
    </div>
  )
}
