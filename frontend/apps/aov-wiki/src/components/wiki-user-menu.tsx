import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link, useLocation } from "react-router"
import { LogIn, LogOut } from "lucide-react"
import { AccountAvatar } from "@aov/ui/components/public-account-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { PublicCurrencySelect } from "@aov/ui/components/public-currency-select"
import { PublicDateFormatSelect } from "@aov/ui/components/public-date-format-select"
import { PublicTimeZoneSelect } from "@aov/ui/components/public-time-zone-select"
import { isEnglishLocale, marketName } from "@aov/ui/lib/locale-text"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { LANGUAGE_NAMES, MarketFlag } from "../context/wiki-preferences"
import { signIn, signOut, useWikiSession } from "../lib/wiki-auth"
import { WikiIcon } from "./wiki-icon"
import "./wiki-user-menu.css"

/** How long the pointer rests on the button before the panel opens, and how long it may be away before it closes. */
const OPEN_DELAY = 120
const CLOSE_DELAY = 260

/** The panel shows its list, or one setting's choices in its place. */
type View = "main" | "language" | "market"

/** One line of the panel: its mark, its name, what it is set to and a chevron, as one button or link. */
function Row({
  icon,
  label,
  value,
  children,
}: {
  icon: ReactNode
  label: string
  value?: ReactNode
  children?: ReactNode
}) {
  return (
    <>
      <span className="wiki-user-row-icon">{icon}</span>
      <span className="wiki-user-row-label">{label}</span>
      {value != null && <span className="wiki-user-row-value">{value}</span>}
      {children}
    </>
  )
}

/**
 * The one button on the right of the wide header: the reader's picture or initial with the data market's flag on its
 * corner. Resting the pointer on it opens the panel and moving away closes it; a click on the button or inside the panel
 * pins it open until the reader clicks outside or presses Escape, and the keyboard and touch open it pinned. The panel is a list of lines in the manner of the game's own settings (owner's examples, 29/11/2026): the
 * reader's account when signed in, then the settings, each line with its mark, its name, what it is set to and a
 * chevron; the language and the market open their choices in the panel itself, the time zone, date format and currency
 * their own lists. Signing in or out closes the list.
 */
export function WikiUserMenu() {
  const context = useWikiContext()
  const { href, region, regions, locale, setLocale, setRegion } = context
  const t = useWikiText()
  const session = useWikiSession()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  // Opened by the pointer resting on it; a click turns that into an open the pointer leaving does not close.
  const [byHover, setByHover] = useState(false)
  const [openedAt, setOpenedAt] = useState(pathname)
  const [view, setView] = useState<View>("main")
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const over = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const signedIn = session.status === "authenticated"
  const name = signedIn ? session.name : undefined
  const english = isEnglishLocale(locale)
  const current = regions.find((market) => market.code === region)
  const marketLabel = current ? marketName(current.code, english ? "en-US" : "vi-VN", current.displayName) : region
  // A new page closes the panel.
  if (open && openedAt !== pathname) setOpen(false)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function show(next: boolean, hover = false) {
    setOpen(next)
    setByHover(next && hover)
    setOpenedAt(pathname)
    if (!next) setView("main")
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

  const chevron = <WikiIcon name="chevronRight" size={16} className="wiki-user-row-chevron" />
  const choices =
    view === "language" ? (
      <ChoiceList
        title={t("Ngôn ngữ", "Language")}
        onBack={() => setView("main")}
        options={Object.entries(LANGUAGE_NAMES).map(([code, label]) => ({
          key: code,
          label: <span lang={code}>{label}</span>,
          chosen: code === locale,
          onChoose: () => setLocale(code),
        }))}
      />
    ) : view === "market" ? (
      <ChoiceList
        title={t("Thị trường dữ liệu", "Game market")}
        onBack={() => setView("main")}
        status={
          context.regionsPending ? (
            t("Đang tải…", "Loading…")
          ) : context.regionsError ? (
            <button type="button" className="wiki-user-retry" onClick={() => void context.retryRegions()}>
              {t("Chưa tải được thị trường. Thử lại", "Markets could not be loaded. Retry")}
            </button>
          ) : undefined
        }
        options={regions.map((market) => ({
          key: market.code,
          icon: <MarketFlag code={market.code} />,
          label: marketName(market.code, english ? "en-US" : "vi-VN", market.displayName),
          chosen: market.code === region,
          disabled: !market.available,
          note: market.available ? undefined : t("Chưa hỗ trợ", "Unavailable"),
          onChoose: () => setRegion(market.code),
        }))}
      />
    ) : null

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
        // Once the reader uses the panel (opens a list, picks a setting), it stays until they close it.
        onPointerDownCapture={() => setByHover(false)}
        // Opened by the pointer, the panel leaves the keyboard focus where it was.
        onOpenAutoFocus={(event) => byHover && event.preventDefault()}
      >
        {choices ?? (
          <>
            {signedIn && (
              <section className="wiki-user-group" aria-labelledby="wiki-user-account">
                <h2 id="wiki-user-account" className="wiki-user-title">
                  {t("Tài khoản của tôi", "My account")}
                </h2>
                <div className="wiki-user-who">
                  <AccountAvatar name={name} className="wiki-account-avatar" />
                  <strong>{name}</strong>
                </div>
                <Link className="wiki-user-row" to={href("/account")} onClick={() => show(false)}>
                  <Row icon={<WikiIcon name="settings" size={18} />} label={t("Cài đặt tài khoản", "Account settings")}>
                    {chevron}
                  </Row>
                </Link>
              </section>
            )}
            <section className="wiki-user-group" aria-labelledby="wiki-user-settings">
              <h2 id="wiki-user-settings" className="wiki-user-title">
                {t("Thiết lập", "Settings")}
              </h2>
              <button type="button" className="wiki-user-row" onClick={() => setView("language")}>
                <Row
                  icon={<WikiIcon name="globe" size={18} />}
                  label={t("Ngôn ngữ", "Language")}
                  value={LANGUAGE_NAMES[locale] ?? locale}
                >
                  {chevron}
                </Row>
              </button>
              <button type="button" className="wiki-user-row" onClick={() => setView("market")}>
                <Row
                  icon={<MarketFlag code={region} />}
                  label={t("Thị trường dữ liệu", "Game market")}
                  value={marketLabel}
                >
                  {chevron}
                </Row>
              </button>
              {/* These three keep their own lists; their value is the row's button. */}
              <div className="wiki-user-row" data-select="">
                <Row icon={<WikiIcon name="clock" size={18} />} label={t("Múi giờ", "Time zone")}>
                  <PublicTimeZoneSelect locale={locale} product="wiki" triggerClassName="wiki-user-row-select" />
                </Row>
              </div>
              <div className="wiki-user-row" data-select="">
                <Row icon={<WikiIcon name="season" size={18} />} label={t("Định dạng ngày", "Date format")}>
                  <PublicDateFormatSelect locale={locale} product="wiki" triggerClassName="wiki-user-row-select" />
                </Row>
              </div>
              <div className="wiki-user-row" data-select="">
                <Row icon={<WikiIcon name="coins" size={18} />} label={t("Tiền tệ", "Currency")}>
                  <PublicCurrencySelect locale={locale} product="wiki" triggerClassName="wiki-user-row-select" />
                </Row>
              </div>
            </section>
            <section className="wiki-user-group">
              {signedIn ? (
                <button type="button" className="wiki-user-row" onClick={() => signOut()}>
                  <Row icon={<LogOut size={18} aria-hidden="true" />} label={t("Đăng xuất", "Sign out")} />
                </button>
              ) : (
                <button
                  type="button"
                  className="wiki-user-row"
                  disabled={pending || session.status === "loading"}
                  onClick={() => {
                    setPending(true)
                    setFailed(false)
                    void signIn()
                      .catch(() => setFailed(true))
                      .finally(() => setPending(false))
                  }}
                >
                  <Row
                    icon={<LogIn size={18} aria-hidden="true" />}
                    label={
                      pending || session.status === "loading"
                        ? t("Đang kết nối…", "Connecting…")
                        : t("Đăng nhập", "Sign in")
                    }
                  />
                </button>
              )}
              {failed && (
                <p className="wiki-account-error" role="alert">
                  {t("Chưa mở được đăng nhập. Thử lại nhé.", "Could not open sign-in. Try again.")}
                </p>
              )}
            </section>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

type Choice = {
  key: string
  icon?: ReactNode
  label: ReactNode
  chosen: boolean
  disabled?: boolean
  note?: string
  onChoose: () => void
}

/** One setting's choices in place of the list: a way back with the setting's name, then a line for each choice. */
function ChoiceList({
  title,
  onBack,
  options,
  status,
}: {
  title: string
  onBack: () => void
  options: Choice[]
  status?: ReactNode
}) {
  const t = useWikiText()
  return (
    <section className="wiki-user-group" aria-label={title}>
      <button
        type="button"
        className="wiki-user-back"
        onClick={onBack}
        aria-label={`${t("Quay lại", "Back")}: ${title}`}
      >
        <WikiIcon name="chevronLeft" size={18} />
        <span className="wiki-user-title">{title}</span>
      </button>
      {status ? (
        <p className="wiki-user-status" role="status">
          {status}
        </p>
      ) : (
        <div role="group" aria-label={title}>
          {options.map((option) => (
            <button
              key={option.key}
              type="button"
              className="wiki-user-row"
              disabled={option.disabled}
              aria-pressed={option.chosen}
              onClick={() => {
                option.onChoose()
                onBack()
              }}
            >
              {option.icon && <span className="wiki-user-row-icon">{option.icon}</span>}
              <span className="wiki-user-row-label">{option.label}</span>
              {option.note ? (
                <span className="wiki-user-row-value">{option.note}</span>
              ) : (
                option.chosen && <WikiIcon name="check" size={16} className="wiki-user-row-check" />
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
