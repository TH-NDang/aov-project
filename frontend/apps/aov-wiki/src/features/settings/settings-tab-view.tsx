import { Link } from "react-router"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { SETTINGS_TABS, settingsPath } from "../../lib/game-settings/settings-catalog"
import { tabCounts, type Setup } from "../../lib/game-settings/settings-setup"
import type { Setting, SettingsEntry, SettingsPanel, SettingsTab, Words } from "../../lib/game-settings/settings-types"
import { entryLook, SettingCard, SettingSwitches, type SettingProps } from "./setting-card"
import { SettingsPanelView } from "./settings-panels"
import "./settings-tab-view.css"

type Block =
  | { type: "card"; setting: Setting }
  | { type: "switches"; settings: Setting[] }
  | { type: "panel"; panel: SettingsPanel }

/** The entries of a tab under the game's headings, each run of plain on/off settings gathered into one list. */
function groupEntries(entries: readonly SettingsEntry[]) {
  const groups: { heading?: Words; blocks: Block[] }[] = []
  for (const entry of entries) {
    if (entry.group || !groups.length) groups.push({ heading: entry.group, blocks: [] })
    const blocks = groups[groups.length - 1]!.blocks
    const last = blocks[blocks.length - 1]
    if (entry.kind === "panel") blocks.push({ type: "panel", panel: entry })
    else if (entryLook(entry) !== "switch") blocks.push({ type: "card", setting: entry })
    else if (last?.type === "switches") last.settings.push(entry)
    else blocks.push({ type: "switches", settings: [entry] })
  }
  return groups
}

/** One tab of the game's Settings menu: its name and counts, its settings, then the ways to the tabs beside it. */
export function SettingsTabView({
  tab,
  setup,
  onPick,
  target,
  addressOf,
  to,
}: {
  tab: SettingsTab
  setup: Setup
  onPick: SettingProps["onPick"]
  /** The key the address points at, if any. */
  target: string | undefined
  /** The address that opens the page at an entry. */
  addressOf: (key: string) => string
  /** The link to another page of the section, keeping a shared setup. */
  to: (path: string) => string
}) {
  const text = useWikiText()
  const { picked, total } = tabCounts(setup, tab.key)
  const place = SETTINGS_TABS.indexOf(tab)
  const before = SETTINGS_TABS[place - 1]
  const after = SETTINGS_TABS[place + 1]
  const row = (setting: Setting): SettingProps => ({
    setting,
    value: setup.get(setting.n),
    onPick,
    current: target === setting.key,
    address: addressOf(setting.key),
  })
  return (
    <section className="wiki-settings-tab" aria-labelledby="wiki-settings-tab-title">
      <header className="wiki-settings-tab-head">
        <h2 id="wiki-settings-tab-title">{text(...tab.name)}</h2>
        <p>{text(...tab.blurb)}</p>
        {total > 0 && (
          <MetaFacts
            look="chips"
            facts={[
              { key: "total", value: text(`${total} thiết lập`, total === 1 ? "1 setting" : `${total} settings`) },
              picked > 0 && { key: "picked", value: text(`Đã chọn ${picked}`, `${picked} picked`), tone: "accent" },
            ]}
          />
        )}
      </header>

      {groupEntries(tab.entries).map((group, index) => (
        <div className="wiki-settings-group" key={index}>
          {group.heading && <h3 className="wiki-settings-group-title">{text(...group.heading)}</h3>}
          {group.blocks.map((block) =>
            block.type === "panel" ? (
              <SettingsPanelView key={block.panel.key} panel={block.panel} current={target === block.panel.key} />
            ) : block.type === "card" ? (
              <SettingCard key={block.setting.key} {...row(block.setting)} />
            ) : (
              <SettingSwitches key={block.settings[0]!.key} rows={block.settings.map(row)} />
            ),
          )}
        </div>
      ))}

      <nav className="wiki-settings-steps" aria-label={text("Mục bên cạnh", "Next to this tab")}>
        {before ? (
          <Link to={to(settingsPath(before.key))} data-way="back">
            <WikiIcon name="chevronLeft" size={18} />
            {text(...before.name)}
          </Link>
        ) : (
          <span />
        )}
        {after && (
          <Link to={to(settingsPath(after.key))} data-way="on">
            {text(...after.name)}
            <WikiIcon name="chevronRight" size={18} />
          </Link>
        )}
      </nav>
    </section>
  )
}
