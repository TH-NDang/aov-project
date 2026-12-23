import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { useLocation } from "react-router"
import { usePageLayout, type PageLayout } from "@aov/ui/hooks/use-page-layout"
import { activeNavPage, navFor, type NavGroup, type NavPage } from "@/app/nav"
import { useSession } from "@/app/auth/auth-gate"
import { useHotkeys } from "@/app/hotkeys"

const MENU_COOKIE = "sidebar_state"
const MENU_COOKIE_MAX_AGE = 60 * 60 * 24 * 365
/** Below this width the menu with names opens over the page instead of taking a column from it. */
const DOCK_QUERY = "(min-width: 1200px)"

const dockQuery = () => (typeof window.matchMedia === "function" ? window.matchMedia(DOCK_QUERY) : undefined)

function subscribeDock(notify: () => void) {
  const list = dockQuery()
  list?.addEventListener("change", notify)
  return () => list?.removeEventListener("change", notify)
}

function useRoomToDock() {
  return useSyncExternalStore(
    subscribeDock,
    () => dockQuery()?.matches ?? true,
    () => true,
  )
}

interface AdminNav {
  layout: PageLayout
  groups: NavGroup[]
  /** The page of the menu being read, or the one what is being read was opened from. */
  current?: NavPage
  /** Wide screens: whether the menu stands beside the page with its names, or as icons alone. */
  docked: boolean
  /** The menu opened over the page: with its names where it does not fit beside it, or all pages on a phone. */
  overlay: boolean
  setOverlay: (open: boolean) => void
  /** Opens or puts away the names of the menu, beside the page or over it as the width allows. */
  toggle: () => void
}

const AdminNavContext = createContext<AdminNav | null>(null)

function readMenuCookie() {
  const match = document.cookie.match(/(?:^|;\s*)sidebar_state=(true|false)/)
  return match ? match[1] === "true" : true
}

export function AdminNavProvider({ children }: { children: ReactNode }) {
  const layout = usePageLayout()
  const { pathname } = useLocation()
  const { actor } = useSession()
  const { enabled: hotkeys } = useHotkeys()
  const [wanted, setWanted] = useState(readMenuCookie)
  const [overlay, setOverlay] = useState(false)
  const canDock = useRoomToDock()
  const docked = wanted && canDock
  const groups = useMemo(() => navFor(actor?.capabilities ?? []), [actor?.capabilities])
  const current = activeNavPage(pathname)

  // Opening a page puts away the menu that stands over it.
  useEffect(() => setOverlay(false), [pathname, canDock])

  const toggle = useCallback(() => {
    if (!canDock) return setOverlay((open) => !open)
    setWanted((open) => {
      document.cookie = `${MENU_COOKIE}=${!open}; path=/; max-age=${MENU_COOKIE_MAX_AGE}`
      return !open
    })
  }, [canDock])

  useEffect(() => {
    if (layout !== "wide" || !hotkeys) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key.toLowerCase() !== "b" || !(event.metaKey || event.ctrlKey)) return
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]')
      )
        return
      event.preventDefault()
      toggle()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [layout, hotkeys, toggle])

  const value = useMemo<AdminNav>(
    () => ({ layout, groups, current, docked, overlay, setOverlay, toggle }),
    [layout, groups, current, docked, overlay, toggle],
  )
  return <AdminNavContext.Provider value={value}>{children}</AdminNavContext.Provider>
}

export function useAdminNav() {
  const context = useContext(AdminNavContext)
  if (!context) throw new Error("useAdminNav must be used within AdminNavProvider.")
  return context
}
