import { useCallback, useEffect } from "react"
import { useLocation, useParams } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { SETTINGS_BY_NUMBER, settingsPath, tabBySegment } from "../../lib/game-settings/settings-catalog"
import { encodeSetup, SETUP_PARAM, withSetupParam } from "../../lib/game-settings/settings-setup"
import { notFoundMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import { SettingsOverview } from "./settings-overview"
import { SettingsShowcase } from "./settings-showcase"
import { SettingsStrip } from "./settings-strip"
import { SettingsTabView } from "./settings-tab-view"
import { SetupDock } from "./setup-dock"
import { useGameSetup } from "./use-game-setup"
import "./settings-page.css"

/**
 * The game's Settings menu (`/settings`, `/settings/controls`): every tab as the game orders it, each setting with the
 * game's own words and the Wiki's notes. The reader picks options as in the game to keep a setup in this browser, then
 * copies it as text, shares its link or pastes one sent to them (`?setup=`). A shared setup travels with the links
 * between tabs until the reader makes it theirs or goes back to their own.
 */
export function SettingsPage() {
  const { tab: segment } = useParams()
  const { hash } = useLocation()
  const { href, link, locale } = useWikiContext()
  const text = useWikiText()
  const game = useGameSetup()
  const tab = tabBySegment(segment)
  const unknown = segment !== undefined && !tab
  usePageHead(unknown ? notFoundMeta(locale, `/settings/${encodeURIComponent(segment)}`, "settings") : null)

  const sharedCode = game.shared && encodeSetup(game.shared)
  const to = useCallback(
    (path: string) => href(sharedCode ? withSetupParam(path, sharedCode) : path),
    [href, sharedCode],
  )
  const target = hash ? decodeURIComponent(hash.slice(1)) : undefined
  useEffect(() => {
    if (!target || !tab) return
    // The app returns to the top of the page on every new address after this runs; the setting is shown once it has.
    const frame = requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: "center" }))
    return () => cancelAnimationFrame(frame)
  }, [target, tab])

  const shareUrl = new URL(link(`${settingsPath()}?${SETUP_PARAM}=${encodeSetup(game.setup)}`), window.location.origin)
    .href

  return (
    <div className="wiki-settings-page">
      <SettingsShowcase count={SETTINGS_BY_NUMBER.size} />
      <SettingsStrip current={tab?.key} setup={game.setup} to={to} />
      {unknown && (
        <p role="status" className="wiki-settings-notice">
          {text(
            "Không có mục cài đặt này. Xem các mục bên dưới.",
            "There is no such settings tab. See the tabs below.",
          )}
        </p>
      )}
      {tab ? (
        <SettingsTabView
          key={tab.key}
          tab={tab}
          setup={game.setup}
          onPick={game.pick}
          target={target}
          addressOf={(key) => link(`${settingsPath(tab.key)}#${key}`)}
          to={to}
        />
      ) : (
        <SettingsOverview setup={game.setup} shared={!!game.shared} to={to} />
      )}
      <SetupDock game={game} shareUrl={shareUrl} to={to} />
    </div>
  )
}
