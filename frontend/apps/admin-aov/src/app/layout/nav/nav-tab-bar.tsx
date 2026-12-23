import type { RefObject } from "react"
import { Link } from "react-router"
import { ChevronRight, LayoutGrid, LogOut } from "lucide-react"
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@aov/ui/components/drawer"
import { AovNavIcon } from "@/app/aov-nav-icon"
import type { NavPage } from "@/app/nav"
import { logout } from "@/app/auth/session"
import { useTheme } from "@/app/theme"
import { useAttentionCounts } from "../use-attention-counts"
import { AccountAvatar, IconCredit, THEME_CHOICES, useAccount } from "../user-menu"
import { useAdminNav } from "./admin-nav"
import { useBarHidden } from "./use-bar-hidden"
import "./admin-nav.css"

function Tile({ page, count, onNavigate }: { page: NavPage; count?: number; onNavigate: () => void }) {
  const { current } = useAdminNav()
  return (
    <li>
      <Link
        to={page.to}
        className="adm-tile"
        aria-current={current?.title === page.title ? "page" : undefined}
        onClick={onNavigate}
      >
        <AovNavIcon name={page.icon} className="size-7" />
        {page.title}
        {!!count && <span className="adm-tile-count">{count}</span>}
      </Link>
    </li>
  )
}

/** Phones keep the account here, since they have no menu at the side for it. */
function AccountTiles({ onNavigate }: { onNavigate: () => void }) {
  const { displayName } = useAccount()
  const { theme, setTheme } = useTheme()
  return (
    <section className="adm-sheet-group" aria-label="Tài khoản">
      <h3 className="adm-nav-heading">Tài khoản</h3>
      <Link to="/account" className="adm-sheet-account" onClick={onNavigate}>
        <AccountAvatar className="size-10" />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{displayName}</span>
          <span className="adm-sheet-account-note">Hồ sơ và cài đặt</span>
        </span>
        <ChevronRight aria-hidden="true" className="adm-sheet-account-go" />
      </Link>
      <div className="adm-theme-switch" role="radiogroup" aria-label="Giao diện">
        {THEME_CHOICES.map(({ value, label, Icon }) => (
          <button key={value} type="button" role="radio" aria-checked={theme === value} onClick={() => setTheme(value)}>
            <Icon aria-hidden="true" />
            {value === "system" ? "Tự động" : label}
          </button>
        ))}
      </div>
      <button type="button" className="adm-sheet-action" onClick={() => void logout()}>
        <LogOut aria-hidden="true" />
        Đăng xuất
      </button>
      <IconCredit className="mt-3" />
    </section>
  )
}

function AllPages({ onNavigate }: { onNavigate: () => void }) {
  const { groups } = useAdminNav()
  const counts = useAttentionCounts()
  return (
    <div className="adm-sheet">
      <DrawerTitle className="sr-only">Tất cả trang</DrawerTitle>
      <DrawerDescription className="sr-only">Mọi trang của Admin và tài khoản</DrawerDescription>
      {groups.map((group) => (
        <section key={group.title ?? "first"} className="adm-sheet-group" aria-label={group.title}>
          {group.title && <h3 className="adm-nav-heading">{group.title}</h3>}
          <ul className="adm-tiles">
            {group.pages.map((page) => (
              <Tile key={page.title} page={page} count={page.badge && counts[page.badge]} onNavigate={onNavigate} />
            ))}
          </ul>
        </section>
      ))}
      <AccountTiles onNavigate={onNavigate} />
    </div>
  )
}

/**
 * Compact screens: the pages used most along the bottom, one tap away, and all pages behind the last button as a sheet
 * that closes when dragged down or tapped outside. The bar slides away while the page is read downwards and comes
 * back after a short scroll up.
 */
export function NavTabBar({ content }: { content: RefObject<HTMLElement | null> }) {
  const { groups, current, overlay, setOverlay } = useAdminNav()
  const counts = useAttentionCounts()
  const bar = useBarHidden(content, true)
  const pages = groups.flatMap((group) => group.pages).filter((page) => page.phone)
  const elsewhere = !pages.some((page) => page.title === current?.title)
  return (
    <>
      <nav
        className="adm-tabbar"
        aria-label="Trang Admin"
        data-hidden={(bar.hidden && !overlay) || undefined}
        style={{ gridTemplateColumns: `repeat(${pages.length + 1}, 1fr)` }}
        onFocus={bar.show}
      >
        {pages.map((page) => {
          const count = page.badge && counts[page.badge]
          return (
            <Link
              key={page.title}
              to={page.to}
              className="adm-tab"
              aria-current={current?.title === page.title ? "page" : undefined}
              aria-label={count ? `${page.title}, ${count} bài mới` : page.title}
            >
              <AovNavIcon name={page.icon} className="size-6" />
              <span>{page.title}</span>
              {!!count && <span className="adm-tab-count">{count}</span>}
            </Link>
          )
        })}
        <button
          type="button"
          className="adm-tab"
          data-current={elsewhere || undefined}
          aria-expanded={overlay}
          onClick={() => setOverlay(!overlay)}
        >
          <LayoutGrid aria-hidden="true" className="size-6" />
          <span>Tất cả</span>
        </button>
      </nav>
      <Drawer open={overlay} onOpenChange={setOverlay}>
        <DrawerContent className="adm-sheet-content">
          <AllPages onNavigate={() => setOverlay(false)} />
        </DrawerContent>
      </Drawer>
    </>
  )
}
