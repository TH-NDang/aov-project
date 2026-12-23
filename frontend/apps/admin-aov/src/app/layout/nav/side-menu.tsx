import type { ReactElement } from "react"
import { Link } from "react-router"
import { PanelLeftClose, PanelLeftOpen, Search } from "lucide-react"
import { AovMark } from "@aov/ui/components/aov-brand"
import { Kbd } from "@aov/ui/components/kbd"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@aov/ui/components/sheet"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"
import { productName } from "@aov/ui/lib/product-names"
import { AovNavIcon } from "@/app/aov-nav-icon"
import type { NavPage } from "@/app/nav"
import { BackgroundTaskStatus } from "../background-task-status"
import { useCommandSearch } from "../command-search"
import { useAttentionCounts } from "../use-attention-counts"
import { UserMenu } from "../user-menu"
import { useAdminNav } from "./admin-nav"
import "./side-menu.css"

/** With the names away, each mark tells its own to the pointer and the keyboard. */
function Named({ name, shown, children }: { name: string; shown: boolean; children: ReactElement }) {
  if (!shown) return children
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{name}</TooltipContent>
    </Tooltip>
  )
}

function PageLink({ page, count, narrow }: { page: NavPage; count?: number; narrow: boolean }) {
  const { current } = useAdminNav()
  return (
    <li>
      <Named name={page.title} shown={narrow}>
        <Link
          to={page.to}
          className="sdm-row"
          aria-current={current?.title === page.title ? "page" : undefined}
          aria-label={count ? `${page.title}, ${count} bài mới` : page.title}
        >
          <AovNavIcon name={page.icon} className="size-5.5" />
          <span className="sdm-name">{page.title}</span>
          {!!count && <span className="sdm-count">{count}</span>}
        </Link>
      </Named>
    </li>
  )
}

function MenuBody({ narrow, onToggle }: { narrow: boolean; onToggle: () => void }) {
  const { groups } = useAdminNav()
  const counts = useAttentionCounts()
  const search = useCommandSearch()
  const Toggle = narrow ? PanelLeftOpen : PanelLeftClose
  const label = narrow ? "Mở rộng menu" : "Thu gọn menu"
  return (
    <>
      <div className="sdm-head">
        <Link to="/" className="sdm-brand" aria-label={`${productName("admin")}, về Hôm nay`}>
          <span className="sdm-mark">
            <AovMark />
          </span>
          <span className="sdm-name">{productName("admin")}</span>
        </Link>
        <Named name={`${label} (Ctrl B)`} shown>
          <button type="button" className="sdm-tool" aria-label={label} aria-expanded={!narrow} onClick={onToggle}>
            <Toggle aria-hidden="true" />
          </button>
        </Named>
      </div>
      <Named name="Tìm (Ctrl K)" shown={narrow}>
        <button type="button" className="sdm-search" aria-label="Tìm kiếm" onClick={search.open}>
          <Search aria-hidden="true" />
          <span className="sdm-name">Tìm</span>
          {!narrow && <Kbd>Ctrl K</Kbd>}
        </button>
      </Named>
      <nav className="sdm-pages" aria-label="Trang Admin">
        {groups.map((group) => (
          <section key={group.title ?? "first"} className="sdm-group" aria-label={group.title}>
            {group.title && <h2 className="sdm-heading">{group.title}</h2>}
            <ul>
              {group.pages.map((page) => (
                <PageLink key={page.title} page={page} count={page.badge && counts[page.badge]} narrow={narrow} />
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <BackgroundTaskStatus variant={narrow ? "icon" : "list"} />
      <div className="sdm-foot">
        <UserMenu named={!narrow} />
      </div>
    </>
  )
}

/** The menu that opens over the page starts at the page being read, not at the button that puts it away. */
function focusOpenPage(event: Event) {
  const open = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('[aria-current="page"]')
  if (!open) return
  event.preventDefault()
  open.focus()
}

/**
 * The menu of wide screens: every page in one column. Ctrl B leaves only the marks; where the names have no room beside
 * the page they open over it.
 */
export function SideMenu() {
  const { docked, overlay, setOverlay, toggle } = useAdminNav()
  return (
    <>
      <aside className="sdm" data-narrow={!docked || undefined}>
        <MenuBody narrow={!docked} onToggle={toggle} />
      </aside>
      <Sheet open={overlay && !docked} onOpenChange={setOverlay}>
        <SheetContent
          side="left"
          className="sdm w-66 gap-0 sm:max-w-none"
          showCloseButton={false}
          onOpenAutoFocus={focusOpenPage}
        >
          <SheetTitle className="sr-only">Trang Admin</SheetTitle>
          <SheetDescription className="sr-only">Mọi trang của Admin</SheetDescription>
          <MenuBody narrow={false} onToggle={() => setOverlay(false)} />
        </SheetContent>
      </Sheet>
    </>
  )
}
