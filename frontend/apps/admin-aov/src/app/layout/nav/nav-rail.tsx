import { useMemo, useState } from "react"
import { Link } from "react-router"
import { PanelLeftOpen, Search } from "lucide-react"
import { AovMark } from "@aov/ui/components/aov-brand"
import { Popover, PopoverAnchor, PopoverContent } from "@aov/ui/components/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"
import { AovNavIcon } from "@/app/aov-nav-icon"
import type { NavArea } from "@/app/nav"
import { BackgroundTaskStatus } from "../background-task-status"
import { useCommandSearch } from "../command-search"
import { useAttentionCounts } from "../use-attention-counts"
import { UserMenu } from "../user-menu"
import { useAdminNav } from "./admin-nav"
import { AreaPanel } from "./nav-panel"
import { areaCount } from "./nav-model"
import { railAreaButton, type RailPeek } from "./use-rail-peek"
import "./admin-nav.css"

function RailArea({ area, count, peek }: { area: NavArea; count: number; peek: RailPeek }) {
  const { current, shown, chosen, panelOpen: docked, floating } = useAdminNav()
  // With the list beside it the rail switches what the list shows; on its own it opens the area as a floating list.
  const open = floating === area.key
  return (
    <button
      type="button"
      className="adm-rail-area"
      data-current={current?.key === area.key || undefined}
      data-shown={(docked ? shown === area.key : open) || undefined}
      aria-pressed={docked ? chosen === area.key : undefined}
      aria-expanded={docked ? undefined : open}
      aria-label={count ? `${area.title}, ${count} mục mới` : area.title}
      {...peek.area(area.key)}
    >
      <span className="adm-rail-socket">
        <AovNavIcon name={area.icon} className="size-6.5" />
        {!!count && <span className="adm-rail-count">{count}</span>}
      </span>
      <span className="adm-rail-label">{area.short ?? area.title}</span>
    </button>
  )
}

/** The pages of the area pointed at, floating beside its mark while the list does not stand beside the rail. */
function FloatingList({ areas, peek }: { areas: NavArea[]; peek: RailPeek }) {
  const { floating } = useAdminNav()
  const area = areas.find((entry) => entry.key === floating)
  // The list keeps its last pages while it fades out.
  const [last, setLast] = useState(area)
  if (area && area !== last) setLast(area)
  const pages = area ?? last
  // One list for every area: moving between areas moves it and swaps its pages, without closing and opening again.
  // The anchor is read by the popover after rendering, once the area's mark is on the rail.
  const anchor = useMemo(
    () => ({
      get current() {
        return (floating && railAreaButton(floating)) || document.body
      },
    }),
    [floating],
  )
  return (
    <Popover open={!!area} onOpenChange={(next) => !next && peek.dismiss()}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent
        side="right"
        align="start"
        sideOffset={10}
        className="adm-flyout w-64 p-0"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onEscapeKeyDown={peek.escape}
        // The rail's own areas open and close the list themselves.
        onInteractOutside={(event) => {
          if (event.target instanceof Element && event.target.closest(".adm-rail-area")) event.preventDefault()
        }}
        {...peek.list}
      >
        {pages && (
          <div key={pages.key} className="adm-swap">
            <AreaPanel area={pages} onNavigate={peek.dismiss} />
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

/**
 * The rail along the left edge of wide screens: the brand, search, the five areas and the account. It keeps the Wiki's
 * night on the dark theme, like the game's own menu column, and the page list's surface on the light one.
 */
export function NavRail({ peek }: { peek: RailPeek }) {
  const { areas, canDock, panelOpen, togglePanel } = useAdminNav()
  const counts = useAttentionCounts()
  const search = useCommandSearch()
  return (
    <nav className="adm-rail" aria-label="Khu vực quản trị" {...peek.rail}>
      <Link to="/" className="adm-rail-brand" aria-label="AOV Admin, bảng điều khiển">
        <AovMark />
      </Link>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" className="adm-rail-search" aria-label="Tìm kiếm" onClick={search.open}>
            <Search />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">Tìm · Ctrl K</TooltipContent>
      </Tooltip>
      <div className="adm-rail-areas">
        {areas.map((area) => (
          <RailArea key={area.key} area={area} count={areaCount(area, counts)} peek={peek} />
        ))}
      </div>
      {!panelOpen && <FloatingList areas={areas} peek={peek} />}
      <div className="adm-rail-foot">
        {!panelOpen && <BackgroundTaskStatus variant="icon" />}
        {canDock && !panelOpen && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" className="adm-rail-tool" aria-label="Mở danh sách trang" onClick={togglePanel}>
                <PanelLeftOpen />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Mở danh sách · Ctrl B</TooltipContent>
          </Tooltip>
        )}
        <UserMenu />
      </div>
    </nav>
  )
}
