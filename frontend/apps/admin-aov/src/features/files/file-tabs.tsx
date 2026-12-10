import { Award, FolderLock, HardDrive, Images, SquareUserRound } from "lucide-react"
import { Link } from "react-router"
import { cn } from "@aov/ui/lib/utils"

export type FileTab = "images" | "heroes" | "badges" | "sources" | "storage"

/** `short` is the phone label, so all five parts fit one row without scrolling. */
export const FILE_TABS: { tab: FileTab; label: string; short: string; to: string; Icon: typeof Images }[] = [
  { tab: "images", label: "Ảnh công khai", short: "Ảnh", to: "/files", Icon: Images },
  { tab: "heroes", label: "Ảnh tướng", short: "Tướng", to: "/files?tab=heroes", Icon: SquareUserRound },
  { tab: "badges", label: "Bậc trang phục", short: "Bậc", to: "/files?tab=badges", Icon: Award },
  { tab: "sources", label: "Tệp nguồn", short: "Nguồn", to: "/files?tab=sources", Icon: FolderLock },
  { tab: "storage", label: "Dung lượng R2", short: "R2", to: "/files?tab=storage", Icon: HardDrive },
]

export function readFileTab(params: URLSearchParams): FileTab {
  const tab = params.get("tab")
  return FILE_TABS.find((item) => item.tab === tab)?.tab ?? "images"
}

/**
 * The parts of file management (ADR-030 section 12). They are links, not panes, so each part keeps its own address
 * and an image link such as `?asset=` still opens the public images. Phones get one even row of icon tiles with
 * short names; wider screens a line of tabs.
 */
export function FileTabs({ current }: { current: FileTab }) {
  return (
    <nav aria-label="Phần của quản lý tệp" className="-mb-1 border-b sm:scrollbar-none sm:overflow-x-auto">
      <ul className="grid grid-cols-5 sm:flex sm:h-11 sm:min-w-max sm:items-stretch sm:gap-1">
        {FILE_TABS.map(({ tab, label, short, to, Icon }) => (
          <li key={tab} className="flex min-w-0">
            <Link
              to={to}
              aria-current={tab === current ? "page" : undefined}
              aria-label={label}
              className={cn(
                "relative flex min-h-12 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-1 text-xs font-medium text-foreground/60 transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                "sm:min-h-0 sm:w-auto sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm sm:whitespace-nowrap",
                "after:absolute after:inset-x-1 after:-bottom-px after:h-0.5 after:rounded-full after:bg-foreground after:opacity-0 after:transition-opacity sm:after:inset-x-0",
                tab === current && "text-foreground after:opacity-100",
              )}
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              <span aria-hidden className="max-w-full truncate sm:hidden">
                {short}
              </span>
              <span aria-hidden className="hidden sm:inline">
                {label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
