import { useEffect, useRef, useState } from "react"
import { Link, useLocation } from "react-router"
import { LogIn, LogOut } from "lucide-react"
import { AccountAvatar } from "@aov/ui/components/public-account-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { MarketFlag, WikiPreferenceSections } from "../context/wiki-preferences"
import { signIn, signOut, useWikiSession } from "../lib/wiki-auth"
import { WikiIcon } from "./wiki-icon"
import "./wiki-user-menu.css"

/** How long the pointer rests on the button before the panel opens, and how long it may be away before it closes. */
const OPEN_DELAY = 120
const CLOSE_DELAY = 260

/**
 * The one button on the right of the wide header: the reader's picture or initial with the data market's flag on its
 * corner. Resting the pointer on it opens the panel and moving away closes it; a click pins it open, as do the keyboard
 * and touch. The panel holds the account first (sign in, or the account page and signing out), then the market, the
 * language and the display settings.
 */
export function WikiUserMenu() {
  const { href, region } = useWikiContext()
  const t = useWikiText()
  const session = useWikiSession()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  // Opened by the pointer resting on it; a click turns that into an open the pointer leaving does not close.
  const [byHover, setByHover] = useState(false)
  const [openedAt, setOpenedAt] = useState(pathname)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const over = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const signedIn = session.status === "authenticated"
  const name = signedIn ? session.name : undefined
  // A new page closes the panel.
  if (open && openedAt !== pathname) setOpen(false)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function show(next: boolean, hover = false) {
    setOpen(next)
    setByHover(next && hover)
    setOpenedAt(pathname)
  }

  function enter() {
    over.current = true
    window.clearTimeout(timer.current)
    if (!open) timer.current = window.setTimeout(() => show(true, true), OPEN_DELAY)
  }

  function leave() {
    over.current = false
    window.clearTimeout(timer.current)
    if (!byHover) return
    const settle = () => {
      if (over.current) return
      // A list opened from the panel, such as the time zones, keeps it open while the reader picks from it.
      if (panel.current?.querySelector('[data-state="open"]')) {
        timer.current = window.setTimeout(settle, CLOSE_DELAY)
        return
      }
      show(false)
    }
    timer.current = window.setTimeout(settle, CLOSE_DELAY)
  }

  return (
    <Popover open={open} onOpenChange={(next) => show(next)}>
      <PopoverTrigger
        className="wiki-user-trigger"
        aria-label={t("Tài khoản và cài đặt", "Account and settings")}
        onPointerEnter={(event) => event.pointerType === "mouse" && enter()}
        onPointerLeave={(event) => event.pointerType === "mouse" && leave()}
        onClick={(event) => {
          // The pointer opened the panel a moment ago: the click keeps it open rather than closing it again.
          if (open && byHover) {
            event.preventDefault()
            setByHover(false)
          }
        }}
      >
        <AccountAvatar name={name} className="wiki-account-avatar" />
        <span className="wiki-user-trigger-flag">
          <MarketFlag code={region} />
        </span>
      </PopoverTrigger>
      <PopoverContent
        ref={panel}
        className="wiki-user-panel"
        drawerTitle={t("Tài khoản và cài đặt", "Account and settings")}
        align="end"
        sideOffset={10}
        onPointerEnter={(event) => event.pointerType === "mouse" && enter()}
        onPointerLeave={(event) => event.pointerType === "mouse" && leave()}
        // Opened by the pointer, the panel leaves the keyboard focus where it was.
        onOpenAutoFocus={(event) => byHover && event.preventDefault()}
      >
        <div className="wiki-account-head">
          <AccountAvatar name={name} className="wiki-account-avatar wiki-account-avatar-large" />
          <span>
            <strong>{name || t("Chưa đăng nhập", "Not signed in")}</strong>
            <small>{t("Một tài khoản cho Wiki và Stream", "One account for Wiki and Stream")}</small>
          </span>
        </div>
        {signedIn ? (
          <nav className="wiki-account-rows" aria-label={t("Tài khoản", "Account")}>
            <Link to={href("/account")} onClick={() => show(false)}>
              <WikiIcon name="settings" size={18} />
              {t("Cài đặt tài khoản", "Account settings")}
            </Link>
            <button type="button" onClick={() => signOut()}>
              <LogOut size={18} aria-hidden="true" />
              {t("Đăng xuất", "Sign out")}
            </button>
          </nav>
        ) : (
          <button
            type="button"
            className="wiki-account-signin"
            disabled={pending || session.status === "loading"}
            onClick={() => {
              setPending(true)
              setFailed(false)
              void signIn()
                .catch(() => setFailed(true))
                .finally(() => setPending(false))
            }}
          >
            <LogIn size={18} aria-hidden="true" />
            {pending || session.status === "loading" ? t("Đang kết nối…", "Connecting…") : t("Đăng nhập", "Sign in")}
          </button>
        )}
        {failed && (
          <p className="wiki-account-error" role="alert">
            {t("Chưa mở được đăng nhập. Thử lại nhé.", "Could not open sign-in. Try again.")}
          </p>
        )}
        <WikiPreferenceSections onMarketChosen={() => show(false)} />
      </PopoverContent>
    </Popover>
  )
}
