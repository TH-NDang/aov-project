import { useEffect, useState, type ReactNode } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router"
import {
  PublicAccountLinks,
  PublicAccountMenu,
  PublicAccountSettings,
  PublicAccountSummary,
  PublicAccountSwitch,
} from "@aov/ui/components/public-account-menu"
import { wikiPageUrl } from "@aov/ui/lib/wiki-routes"
import { PublicPreferencesDrawer } from "@aov/ui/components/public-preferences-drawer"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { chooseAutoTranslate, useAccountAutoTranslate, useAutoTranslate } from "@aov/ui/lib/auto-translate"
import { useAccountCurrency } from "@aov/ui/lib/currency"
import { publicAuthError } from "@aov/ui/lib/public-auth"
import { useAccountTimeZone } from "@aov/ui/lib/time-zone"
import { useStreamTheme } from "./stream-theme"
import { useStreamLocale } from "./stream-locale"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { completeLogin, signIn, signOut, useCommunitySession } from "../lib/stream-auth"
import { useNotifications, useReadNotifications, useUnreadCount } from "../lib/community-queries"
import { useTranslationStatus } from "../lib/translation-queries"
import { TimeAgo } from "./community-ui"
import { StreamShell, WIKI_URL } from "./stream-shell"
import { StreamHead } from "./stream-head"
import owlMark from "../assets/stream-owl.svg"
import { StreamIcon, type StreamIconName } from "./stream-icon"
import { accountKeys, saveProfile, useOwnProfile } from "../lib/profile-api"
import { wikiRequest } from "../lib/stream-api"
import { profileDraft, profileRequest, type UserProfile } from "../lib/profile-model"
import { notificationText } from "../lib/notification-text"
import { useAccountDateFormat } from "@aov/ui/lib/time-zone"
import { Tip } from "./stream-tip"

/**
 * The reader's account and settings: a menu on wide screens, a sheet on phones. On a phone the phone bar holds it and
 * passes its own `trigger`, and the bell stands in the top bar on its own (`bell={false}` here).
 */
export function CommunitySessionButton({ trigger, bell = true }: { trigger?: ReactNode; bell?: boolean } = {}) {
  const session = useCommunitySession()
  const profile = useOwnProfile()
  const client = useQueryClient()
  useAccountTimeZone(profile.data, async (timeZone) => {
    // Wiki and Admin share this profile, so the copy on this page may be out of date.
    const latest = await wikiRequest<UserProfile>("/users/me")
    const saved = await saveProfile(profileRequest({ ...profileDraft(latest), timeZone }, latest.version))
    client.setQueryData(accountKeys.profile(session.revision), saved)
  })
  useAccountDateFormat(profile.data, async (dateFormat) => {
    const latest = await wikiRequest<UserProfile>("/users/me")
    const saved = await saveProfile({ ...profileRequest(profileDraft(latest), latest.version), dateFormat })
    client.setQueryData(accountKeys.profile(session.revision), saved)
  })
  useAccountCurrency(profile.data, async (currency) => {
    const latest = await wikiRequest<UserProfile>("/users/me")
    const saved = await saveProfile(profileRequest({ ...profileDraft(latest), currency }, latest.version))
    client.setQueryData(accountKeys.profile(session.revision), saved)
  })
  useAccountAutoTranslate(profile.data, async (autoTranslate) => {
    const latest = await wikiRequest<UserProfile>("/users/me")
    const saved = await saveProfile({ ...profileRequest(profileDraft(latest), latest.version), autoTranslate })
    client.setQueryData(accountKeys.profile(session.revision), saved)
  })
  const { locale, setLocale, text, languageTag } = useStreamLocale()
  const { theme, setTheme } = useStreamTheme()
  const mobile = usePageLayout() === "compact"
  const unread = useUnreadCount().data?.unread ?? 0
  const translation = useTranslationStatus()
  const autoTranslate = useAutoTranslate()
  const accountProps = {
    product: "stream" as const,
    locale,
    onLocaleChange: setLocale,
    theme,
    onThemeChange: setTheme,
    name: session.status === "authenticated" ? profile.data?.displayName || session.name : undefined,
    avatarUrl: session.status === "authenticated" ? profile.data?.avatarUrl : undefined,
    loading: session.status === "loading",
    onSignIn: () => signIn(),
    onSignOut: () => signOut(),
    settings: translation.data?.enabled && (
      <PublicAccountSwitch
        icon={<StreamIcon name="globe" size={17} />}
        label={text("Tự dịch bài đăng", "Translate posts")}
        checked={autoTranslate}
        onChange={(on) => void chooseAutoTranslate(on)}
      />
    ),
  }
  const links =
    session.status === "authenticated" &&
    accountLinks.map((item) => (
      <Link key={item.to} to={item.to}>
        <StreamIcon name={item.icon} size={16} />
        {text(item.label, item.english)}
        {item.icon === "bell" && unread > 0 && (
          <span className="cp-session-count" aria-label={text(`${unread} chưa đọc`, `${unread} unread`)}>
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>
    ))
  const wikiLogoUrl = new URL("images/mole-logo-v4.png", `${WIKI_URL.replace(/\/$/, "")}/`).href
  return (
    <div className="cp-session">
      {bell && session.status === "authenticated" && <NotificationBell />}
      {mobile ? (
        <PublicPreferencesDrawer
          product="stream"
          locale={locale}
          trigger={
            trigger ?? (
              <button type="button" className="public-account-trigger" aria-label={text("Tùy chọn", "Preferences")}>
                <StreamIcon name="more" size={20} />
              </button>
            )
          }
        >
          <PublicAccountSummary {...accountProps} />
          {links && <PublicAccountLinks layout="sheet">{links}</PublicAccountLinks>}
          <div className="public-preferences-label">{text("Chọn ứng dụng", "Choose application")}</div>
          <nav className="public-preferences-apps" aria-label={text("Chọn ứng dụng", "Choose application")}>
            <a className="public-preferences-app" href={wikiPageUrl(WIKI_URL, "/", languageTag)}>
              <img src={wikiLogoUrl} alt="" width={30} height={30} />
              <span>
                <strong>AOV WiKi</strong>
                <small>{text("Mở ứng dụng", "Open app")}</small>
              </span>
              <StreamIcon name="chevronRight" size={13} />
            </a>
            <Link className="public-preferences-app" data-current="true" aria-current="true" to="/">
              <img src={owlMark} alt="" width={30} height={30} />
              <span>
                <strong>AOV Stream</strong>
                <small>{text("Đang xem", "Current")}</small>
              </span>
              <StreamIcon name="check" size={13} />
            </Link>
          </nav>
          <div className="public-preferences-label">{text("Cài đặt", "Settings")}</div>
          <PublicAccountSettings {...accountProps} layout="sheet" />
        </PublicPreferencesDrawer>
      ) : (
        <PublicAccountMenu {...accountProps}>{links}</PublicAccountMenu>
      )}
    </div>
  )
}

export function NotificationBell() {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const unread = useUnreadCount()
  const latest = useNotifications(0, 8)
  const read = useReadNotifications()
  const count = unread.data?.unread ?? 0
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Tip label={text("Thông báo", "Notifications")}>
          <button
            className="hub-icon-button hub-bell"
            aria-label={
              count
                ? text(`Thông báo, ${count} chưa đọc`, `Notifications, ${count} unread`)
                : text("Thông báo", "Notifications")
            }
          >
            <StreamIcon name="bell" size={18} />
            {count > 0 && <span className="hub-badge">{count > 99 ? "99+" : count}</span>}
          </button>
        </Tip>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="hub-popover hub-notifications"
        drawerTitle={text("Thông báo", "Notifications")}
      >
        <div className="hub-popover-header">
          <strong>{text("Thông báo", "Notifications")}</strong>
          <button
            className="cp-text-button"
            data-size="small"
            disabled={!count || read.all.isPending}
            onClick={() => read.all.mutate()}
          >
            {text("Đánh dấu đã đọc tất cả", "Mark all as read")}
          </button>
        </div>
        {latest.isPending && (
          <div
            className="hub-skeleton-rows"
            role="status"
            aria-label={text("Đang tải thông báo", "Loading notifications")}
          />
        )}
        {latest.isError && (
          <p className="hub-popover-empty">{text("Chưa tải được thông báo.", "Notifications could not be loaded.")}</p>
        )}
        {latest.data && !latest.data.items.length && (
          <p className="hub-popover-empty">
            {text(
              "Bạn chưa có thông báo. Theo dõi trang để nhận tin bài mới.",
              "You have no notifications yet. Follow pages to hear about new posts.",
            )}
          </p>
        )}
        <div className="hub-notification-list">
          {latest.data?.items.map((item) => (
            <button
              key={item.id}
              className="hub-notification"
              data-unread={!item.read || undefined}
              onClick={() => {
                if (!item.read) read.one.mutate(item.id)
                setOpen(false)
                void navigate(`/pages/${item.pageId}`)
              }}
            >
              <span>{notificationText(item, text)}</span>
              <TimeAgo value={item.createdAt} />
            </button>
          ))}
        </div>
        <Link className="hub-popover-footer" to="/account?tab=notifications" onClick={() => setOpen(false)}>
          {text("Xem tất cả thông báo", "See all notifications")}
        </Link>
      </PopoverContent>
    </Popover>
  )
}

const accountLinks: { to: string; label: string; english: string; icon: StreamIconName }[] = [
  { to: "/account", label: "Hồ sơ của tôi", english: "My profile", icon: "user" },
  { to: "/account?tab=collections", label: "Bộ sưu tập", english: "Collections", icon: "layers" },
  { to: "/account?tab=follows", label: "Trang đang theo dõi", english: "Following", icon: "heart" },
  { to: "/account?tab=history", label: "Đã xem", english: "History", icon: "eye" },
  { to: "/account?tab=notifications", label: "Thông báo", english: "Notifications", icon: "bell" },
  { to: "/account?tab=pages", label: "Trang tôi quản lý", english: "My pages", icon: "building" },
]

export function CommunityLoginCallback() {
  const { locale, text } = useStreamLocale()
  const navigate = useNavigate()
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    void completeLogin()
      .then((path) => {
        if (active) void navigate(path, { replace: true })
      })
      .catch(() => {
        if (active) setError(publicAuthError(locale))
      })
    return () => {
      active = false
    }
  }, [navigate, locale])
  return (
    <StreamShell>
      <StreamHead title={text("Đăng nhập — AOV Stream", "Sign in — AOV Stream")} noindex />
      <div className="cp-container">
        <section className="hub-state">
          <h1>
            {error
              ? text("Đăng nhập chưa hoàn tất", "Sign-in incomplete")
              : text("Đang hoàn tất đăng nhập…", "Completing sign-in…")}
          </h1>
          {error && (
            <>
              <p role="alert">{error}</p>
              <div className="hub-state-actions">
                <button
                  className="cp-button cp-primary"
                  onClick={() => void signIn().catch(() => setError(publicAuthError(locale)))}
                >
                  {text("Thử đăng nhập lại", "Try again")}
                </button>
                <Link className="cp-button" to="/">
                  {text("Về trang chủ", "Back to home")}
                </Link>
              </div>
            </>
          )}
        </section>
      </div>
    </StreamShell>
  )
}
