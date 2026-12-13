import { useWikiText } from "../../context/wiki-context"
import type { Setting, SettingsTab } from "../../lib/game-settings/settings-types"
import { ExhibitHead } from "./exhibit-head"
import { SettingGlance } from "./setting-glance"
import { SettingInside } from "./setting-inside"
import { SettingNotes } from "./setting-notes"
import "./setting-idea.css"

/**
 * A setting with words but no pictures, as a card: its name and kind, what it does, its options at a glance, the
 * game's own words, a tip and the settings inside it.
 */
export function SettingIdea({
  setting,
  tab,
  inside,
  address,
  target,
}: {
  setting: Setting
  tab: SettingsTab
  inside: readonly Setting[]
  address: string
  target: string | undefined
}) {
  const text = useWikiText()
  return (
    <article
      id={setting.key}
      className="wiki-setting-idea"
      data-current={target === setting.key || undefined}
      aria-labelledby={`${setting.key}-name`}
    >
      <ExhibitHead entry={setting} tab={tab} address={address} />
      {setting.explain && <p className="wiki-setting-idea-lede">{text(...setting.explain)}</p>}
      <SettingGlance setting={setting} />
      <SettingNotes hint={setting.hint} tip={setting.tip} />
      <SettingInside settings={inside} target={target} />
    </article>
  )
}
