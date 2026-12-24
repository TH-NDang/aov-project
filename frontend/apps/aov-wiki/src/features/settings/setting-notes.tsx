import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import type { GameHint, Words } from "../../lib/game-settings/settings-types"
import "./setting-notes.css"

/** The card behind the game's "?", quoted as the game writes it, under its title or "In the game". */
export function GameQuote({ hint }: { hint: GameHint }) {
  const text = useWikiText()
  if (!hint.lines.length) return null
  return (
    <figure className="wiki-game-quote">
      <figcaption>
        <span className="wiki-game-quote-mark" aria-hidden="true">
          ?
        </span>
        {hint.title ? text(...hint.title) : text("Lời game", "In the game")}
      </figcaption>
      <blockquote>
        {hint.lines.map((line, index) => (
          <p key={index}>{text(...line)}</p>
        ))}
      </blockquote>
    </figure>
  )
}

/** A short piece of advice, after a bulb and "Tip". */
export function SettingTip({ tip }: { tip: Words }) {
  const text = useWikiText()
  return (
    <p className="wiki-setting-tip">
      <span className="wiki-setting-tip-mark">
        <WikiIcon name="bulb" size={14} />
        {text("Mẹo", "Tip")}
      </span>
      {text(...tip)}
    </p>
  )
}

/** The game's quote and the tip of a piece, together, when it has either. */
export function SettingNotes({ hint, tip }: { hint?: GameHint; tip?: Words }) {
  if (!hint?.lines.length && !tip) return null
  return (
    <div className="wiki-setting-notes">
      {hint && <GameQuote hint={hint} />}
      {tip && <SettingTip tip={tip} />}
    </div>
  )
}
