import { useEffect, useRef, useState, type Ref } from "react"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import type { ItemStatFilterDefinition } from "@aov/ui/lib/item-description"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseText, type WarehouseGroup } from "../../../lib/warehouse-types"
import "./build-shop-bar.css"

/**
 * What the shop shows: one of its groups or what a search finds, and one stat to keep. On a phone the bar pins under the
 * item slots, and the search is a round button that opens over the groups.
 */
export function BuildShopBar({
  ref,
  groups,
  group,
  search,
  stats,
  stat,
  onGroup,
  onSearch,
  onStat,
}: {
  ref: Ref<HTMLDivElement>
  groups: readonly WarehouseGroup[]
  /** The code of the group shown. */
  group: string
  search: string
  /** The stats on offer: those the items of the group give. */
  stats: readonly ItemStatFilterDefinition[]
  /** The stat kept, by its key. */
  stat: string | null
  onGroup: (code: string) => void
  onSearch: (search: string) => void
  onStat: (key: string | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const row = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const [typing, setTyping] = useState(false)
  const searching = !!search.trim()

  // A swipe through the shop can choose a group whose name stands outside the row.
  useEffect(() => {
    const box = row.current
    const name = box?.querySelector<HTMLElement>("[aria-pressed='true']")
    if (!box || !name) return
    const middle = name.offsetLeft - box.offsetLeft + name.offsetWidth / 2
    box.scrollTo({ left: middle - box.clientWidth / 2, behavior: "smooth" })
  }, [group])

  return (
    <div className="wiki-build-shop-bar" ref={ref} data-searching={typing || searching || undefined} data-under-header>
      <div className="wiki-build-shop-groups" ref={row} role="group" aria-label={text("Nhóm cửa hàng", "Shop groups")}>
        {groups.map(({ code, translations }) => (
          <button key={code} type="button" aria-pressed={!searching && group === code} onClick={() => onGroup(code)}>
            {warehouseText(translations, locale)?.name ?? code}
          </button>
        ))}
      </div>
      <label className="wiki-build-shop-search">
        <WikiIcon name="search" size={16} />
        <span className="sr-only">{text("Tìm trang bị", "Search items")}</span>
        <input
          ref={field}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={search}
          maxLength={80}
          placeholder={text("Tìm đồ…", "Search items…")}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          onChange={(event) => onSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur()
            if (event.key !== "Escape" || !search) return
            event.stopPropagation()
            onSearch("")
          }}
        />
        {search && (
          <button
            type="button"
            aria-label={text("Xóa tìm kiếm", "Clear search")}
            onClick={() => {
              onSearch("")
              field.current?.blur()
            }}
          >
            <WikiIcon name="close" size={14} />
          </button>
        )}
      </label>
      <div className="wiki-build-shop-stats" role="group" aria-label={text("Lọc theo chỉ số", "Filter by stat")}>
        {stats.map(({ key, vi, en, icon }) => {
          const Icon = gameplayIcons[icon]
          return (
            <WikiTip key={key} title={text(vi, en)}>
              <button
                type="button"
                aria-label={text(vi, en)}
                aria-pressed={stat === key}
                onClick={() => onStat(stat === key ? null : key)}
              >
                <Icon size={17} />
              </button>
            </WikiTip>
          )
        })}
      </div>
    </div>
  )
}
