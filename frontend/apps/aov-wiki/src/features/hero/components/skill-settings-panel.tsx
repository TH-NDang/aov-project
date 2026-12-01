import { useId, useState } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@aov/ui/components/sheet"
import { useWikiText } from "../../../context/wiki-context"
import { WikiIcon } from "../../../components/wiki-icon"
import {
  COOLDOWN_REDUCTION_CAP,
  COOLDOWN_REDUCTION_STEP,
  NO_SKILL_SETTINGS,
  isSettled,
  type RankKind,
  type SkillSettings,
} from "../../../lib/skill-settings"
import "./skill-settings-panel.css"

/** Up to this many ranks fit as buttons on a phone; a kit with more ranks picks one from a list. */
const RANK_BUTTONS = 6

const ranksUpTo = (count: number) => Array.from({ length: count }, (_, index) => index + 1)

interface PanelProps {
  /** The most ranks a normal skill of the kit has. */
  normalRanks: number
  /** The most ranks the ultimate has. */
  ultimateRanks: number
  /** Whether a skill of the kit has a cooldown to reduce. */
  cooldown: boolean
  /** The kind of rank the ability being read takes, or null for one that takes none. */
  reading: RankKind | null
  settings: SkillSettings
  onChange: (settings: SkillSettings) => void
}

/** The chosen ranks as the kit has them: a rank above the kit's last reads its last. */
const chosenRanks = ({ settings, normalRanks, ultimateRanks }: PanelProps) => ({
  normal: settings.rank == null ? null : Math.min(settings.rank, normalRanks),
  ultimate: settings.ultimateRank == null ? null : Math.min(settings.ultimateRank, ultimateRanks),
})

/**
 * The reader's setting for the whole kit, above the ability being read: the rank of the normal skills, the rank of the
 * ultimate on its own track of gold marks, and the cooldown reduction up to the game's cap. Wide screens show it in
 * full. A phone shows one line with what is set, which opens it in a sheet: the setting is chosen once and kept, so it
 * should not push the ability down on every hero.
 */
export function SkillSettingsPanel(props: PanelProps) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  if (props.normalRanks < 2 && props.ultimateRanks < 2 && !props.cooldown) return null
  if (compact) return <SkillSettingsSheet {...props} />
  return (
    <section className="wiki-skill-settings" aria-label={text("Thiết lập chiêu", "Ability settings")}>
      <SettingRows {...props} />
    </section>
  )
}

function SkillSettingsSheet(props: PanelProps) {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const { normal, ultimate } = chosenRanks(props)
  const { reduction } = props.settings
  const summary = [
    text("Thiết lập chiêu", "Ability settings"),
    normal != null && text(`chiêu thường cấp ${normal}`, `abilities at rank ${normal}`),
    ultimate != null && text(`chiêu cuối cấp ${ultimate}`, `ultimate at rank ${ultimate}`),
    reduction > 0 && text(`giảm hồi chiêu ${reduction}%`, `Cooldown Speed ${reduction}%`),
  ]
    .filter(Boolean)
    .join(", ")
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button type="button" className="wiki-skill-settings-open" aria-label={summary}>
          <WikiIcon name="settings" size={18} />
          <span className="wiki-skill-settings-open-name">{text("Thiết lập chiêu", "Ability settings")}</span>
          <span className="wiki-skill-settings-open-state" aria-hidden="true">
            {isSettled(props.settings) ? (
              <>
                {normal != null && <span>{text(`Cấp ${normal}`, `Rank ${normal}`)}</span>}
                {ultimate != null && (
                  <span className="wiki-skill-settings-mark" data-lit="">
                    <span>{ultimate}</span>
                  </span>
                )}
                {reduction > 0 && <span>−{reduction}%</span>}
              </>
            ) : (
              <span>{text("Mọi cấp", "Every rank")}</span>
            )}
          </span>
          <WikiIcon name="chevronRight" size={16} />
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" fitContent className="wiki-skill-settings-sheet">
        <SheetTitle className="wiki-skill-settings-sheet-title">
          {text("Thiết lập chiêu", "Ability settings")}
        </SheetTitle>
        <SheetDescription className="sr-only">
          {text(
            "Cấp chiêu và giảm hồi chiêu, dùng cho mọi tướng.",
            "Ability ranks and Cooldown Speed, for every hero.",
          )}
        </SheetDescription>
        <div className="wiki-skill-settings" data-sheet="">
          <SettingRows {...props} />
        </div>
      </SheetContent>
    </Sheet>
  )
}

/** The settings the kit offers, each a name over its controls; the row of the kind being read is marked. */
function SettingRows(props: PanelProps) {
  const { normalRanks, ultimateRanks, cooldown, reading, settings, onChange } = props
  const text = useWikiText()
  const reductionId = useId()
  const { normal, ultimate } = chosenRanks(props)
  const rankName = (value: number) => text(`Cấp ${value}`, `Rank ${value}`)
  // It stays in place, greyed out while nothing is set, so the controls beside it never move.
  const reset = (
    <button
      type="button"
      className="wiki-skill-settings-reset"
      disabled={!isSettled(settings)}
      aria-label={text("Đặt lại thiết lập chiêu", "Reset ability settings")}
      onClick={() => onChange(NO_SKILL_SETTINGS)}
    >
      <WikiIcon name="reset" size={16} />
      <span>{text("Đặt lại", "Reset")}</span>
    </button>
  )

  return (
    <>
      {normalRanks > 1 && (
        <div
          className="wiki-skill-settings-row"
          data-reading={reading === "normal" || undefined}
          role="group"
          aria-label={text("Cấp chiêu thường", "Ability rank")}
        >
          <span className="wiki-skill-settings-label" aria-hidden="true">
            {text("Chiêu thường", "Abilities")}
          </span>
          {normalRanks <= RANK_BUTTONS ? (
            <div className="wiki-skill-settings-ranks">
              {[null, ...ranksUpTo(normalRanks)].map((value) => (
                <button
                  key={value ?? "all"}
                  type="button"
                  aria-pressed={normal === value}
                  aria-label={value == null ? text("Mọi cấp", "Every rank") : rankName(value)}
                  onClick={() => onChange({ ...settings, rank: value })}
                >
                  {value ?? text("Tất cả", "All")}
                </button>
              ))}
            </div>
          ) : (
            <select
              className="wiki-skill-settings-pick"
              value={normal ?? ""}
              aria-label={text("Cấp chiêu thường", "Ability rank")}
              onChange={(event) =>
                onChange({ ...settings, rank: event.target.value ? Number(event.target.value) : null })
              }
            >
              <option value="">{text("Tất cả", "All")}</option>
              {ranksUpTo(normalRanks).map((value) => (
                <option key={value} value={value}>
                  {rankName(value)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {ultimateRanks > 1 && (
        <div
          className="wiki-skill-settings-row"
          data-ultimate=""
          data-reading={reading === "ultimate" || undefined}
          role="group"
          aria-label={text("Cấp chiêu cuối", "Ultimate rank")}
        >
          <span className="wiki-skill-settings-label" aria-hidden="true">
            {text("Chiêu cuối", "Ultimate")}
          </span>
          {/* The ultimate's ranks are marks on one track, lit up to the chosen one, as the game fills them in. */}
          <div className="wiki-skill-settings-track">
            <button
              type="button"
              aria-pressed={ultimate == null}
              aria-label={text("Mọi cấp", "Every rank")}
              onClick={() => onChange({ ...settings, ultimateRank: null })}
            >
              {text("Tất cả", "All")}
            </button>
            <span className="wiki-skill-settings-marks">
              {ranksUpTo(Math.min(ultimateRanks, RANK_BUTTONS)).map((value) => (
                <button
                  key={value}
                  type="button"
                  className="wiki-skill-settings-mark"
                  aria-pressed={ultimate === value}
                  aria-label={rankName(value)}
                  data-lit={(ultimate != null && value <= ultimate) || undefined}
                  onClick={() => onChange({ ...settings, ultimateRank: value })}
                >
                  <span>{value}</span>
                </button>
              ))}
            </span>
          </div>
        </div>
      )}
      {cooldown && (
        <div className="wiki-skill-settings-row" data-reduction="">
          <label className="wiki-skill-settings-label" htmlFor={reductionId}>
            {text("Giảm hồi chiêu", "Cooldown Speed")}
          </label>
          <div className="wiki-skill-settings-reduction">
            <input
              id={reductionId}
              type="range"
              min={0}
              max={COOLDOWN_REDUCTION_CAP}
              step={COOLDOWN_REDUCTION_STEP}
              value={settings.reduction}
              onChange={(event) => onChange({ ...settings, reduction: Number(event.target.value) })}
            />
            <output htmlFor={reductionId}>{settings.reduction}%</output>
            {reset}
          </div>
        </div>
      )}
      {!cooldown && reset}
    </>
  )
}
