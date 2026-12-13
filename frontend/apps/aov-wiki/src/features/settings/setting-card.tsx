import { useEffect, useState } from "react"
import { GameFrame } from "../../components/game-frame"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiText } from "../../context/wiki-context"
import type { GameHint, Setting, SettingsEntry, Words } from "../../lib/game-settings/settings-types"
import { LevelSlider, OptionPills, OptionTiles, ScaleRail, TogglePills } from "./setting-options"
import { SettingPictures } from "./setting-pictures"
import "./setting-card.css"

/**
 * How an entry is drawn: options with pictures or words of their own as a framed card of tiles, an on/off setting
 * without pictures as a line of a switch list, a panel as a plain note, every other setting as a row.
 */
export function entryLook(entry: SettingsEntry) {
  if (entry.kind === "panel") return "panel" as const
  if (entry.kind === "choice" && entry.options.some((option) => option.picture || option.hint))
    return "feature" as const
  if (entry.kind === "toggle" && !entry.pictures?.length) return "switch" as const
  return "row" as const
}

export interface SettingProps {
  setting: Setting
  value: number | undefined
  onPick: (n: number, value: number | null) => void
  /** The setting the address points at. */
  current: boolean
  /** The address that opens the page at this setting, for the reader to copy. */
  address: string
}

/** A button that copies the address of one setting. */
function CopyAddress({ address, name }: { address: string; name: string }) {
  const text = useWikiText()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])
  const label = copied ? text("Đã chép link", "Link copied") : text("Chép link tới mục này", "Copy a link to this")
  return (
    <WikiTip title={label}>
      <button
        type="button"
        className="wiki-setting-copy"
        aria-label={`${label}: ${name}`}
        data-copied={copied || undefined}
        onClick={() =>
          void navigator.clipboard
            ?.writeText(new URL(address, window.location.origin).href)
            .then(() => setCopied(true))
            .catch(() => {})
        }
      >
        <WikiIcon name={copied ? "check" : "copy"} size={15} />
      </button>
    </WikiTip>
  )
}

/** The name of a setting, marked like the game when it belongs to the one above, with a way to copy its address. */
function SettingName({
  setting,
  address,
  as: Heading = "h3",
}: Omit<SettingProps, "value" | "onPick" | "current"> & { as?: "h3" | "span" }) {
  const text = useWikiText()
  const name = text(...setting.name)
  return (
    <div className="wiki-setting-name">
      <Heading id={`${setting.key}-name`}>
        {setting.under && <span className="wiki-setting-under" aria-hidden="true" />}
        {name}
      </Heading>
      {import.meta.env.DEV && setting.hintUnread && (
        <span className="wiki-setting-unread">{text("? chưa chép", "? not copied")}</span>
      )}
      <CopyAddress address={address} name={name} />
    </div>
  )
}

/** The card behind the game's "?", as the game writes it. */
function HintCard({ hint }: { hint: GameHint }) {
  const text = useWikiText()
  return (
    <div className="wiki-setting-hint">
      <span className="wiki-setting-hint-mark" aria-hidden="true">
        ?
      </span>
      <div>
        <p className="wiki-setting-hint-title">{hint.title ? text(...hint.title) : text("Game ghi", "In the game")}</p>
        {hint.lines.map((line, index) => (
          <p key={index}>{text(...line)}</p>
        ))}
      </div>
    </div>
  )
}

/** What the Wiki adds: the game's "?" card, then what the setting does, then a tip. */
export function SettingNotes({ hint, explain, tip }: { hint?: GameHint; explain?: Words; tip?: Words }) {
  const text = useWikiText()
  if (!hint?.lines.length && !explain && !tip) return null
  return (
    <div className="wiki-setting-notes">
      {hint && hint.lines.length > 0 && <HintCard hint={hint} />}
      {explain && <p className="wiki-setting-explain">{text(...explain)}</p>}
      {tip && (
        <p className="wiki-setting-tip">
          <span className="wiki-setting-tip-mark">
            <WikiIcon name="bulb" size={14} />
            {text("Mẹo", "Tip")}
          </span>
          {text(...tip)}
        </p>
      )}
    </div>
  )
}

function SettingControl({
  setting,
  value,
  onPick,
  compact,
}: Pick<SettingProps, "setting" | "value" | "onPick"> & { compact?: boolean }) {
  const props = {
    value,
    onPick: (next: number | null) => onPick(setting.n, next),
    labelledBy: `${setting.key}-name`,
    compact,
  }
  if (setting.kind === "toggle") return <TogglePills {...props} />
  if (setting.kind === "level") return <LevelSlider {...props} setting={setting} />
  if (setting.kind === "scale") return <ScaleRail {...props} options={setting.options} />
  if (entryLook(setting) === "feature") return <OptionTiles {...props} options={setting.options} />
  return <OptionPills {...props} options={setting.options} />
}

/**
 * One setting as a card: framed with option tiles when its options look different, else a row with the name on the
 * left and the options on the right (under the name on phones). The game's words and the Wiki's follow.
 */
export function SettingCard(props: SettingProps) {
  const { setting, current, value } = props
  const look = entryLook(setting)
  const body = (
    <>
      <div className="wiki-setting-main">
        <SettingName setting={setting} address={props.address} />
        <div className="wiki-setting-control">
          <SettingControl {...props} />
        </div>
      </div>
      <SettingNotes hint={setting.hint} explain={setting.explain} tip={setting.tip} />
      {setting.pictures && <SettingPictures pictures={setting.pictures} />}
    </>
  )
  const marks = {
    id: setting.key,
    "data-look": look,
    "data-kind": setting.kind,
    "data-under": setting.under ? "" : undefined,
    "data-current": current || undefined,
    "data-picked": value !== undefined || undefined,
  }
  return look === "feature" ? (
    <GameFrame as="section" className="wiki-setting-card" plain {...marks}>
      {body}
    </GameFrame>
  ) : (
    <section className="wiki-setting-card" {...marks}>
      {body}
    </section>
  )
}

/** A run of on/off settings without pictures, as one list of lines like the game's own. */
export function SettingSwitches({ rows }: { rows: readonly SettingProps[] }) {
  return (
    <ul className="wiki-setting-switches">
      {rows.map((row) => (
        <li
          key={row.setting.key}
          id={row.setting.key}
          data-under={row.setting.under ? "" : undefined}
          data-current={row.current || undefined}
          data-picked={row.value !== undefined || undefined}
        >
          <div className="wiki-setting-switch-text">
            <SettingName setting={row.setting} address={row.address} as="span" />
            <SettingNotes hint={row.setting.hint} explain={row.setting.explain} tip={row.setting.tip} />
          </div>
          <SettingControl {...row} compact />
        </li>
      ))}
    </ul>
  )
}
