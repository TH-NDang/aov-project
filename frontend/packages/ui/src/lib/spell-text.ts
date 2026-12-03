import { formatGameNumber } from "./game-number.ts"
import { localeText } from "./locale-text.ts"
import { referenceInputPlainText } from "./reference-input-dom.ts"
import type { SpellContent } from "./warehouse-content.ts"

type SpellCharges = Pick<SpellContent, "maxCharges" | "chargeRechargeSeconds">

/**
 * A cooldown as the game writes it, in seconds; from a minute up, the minutes follow after an "about" sign, so a long
 * wait reads at a glance: ninety seconds also reads as about 1.5 minutes.
 */
export function spellCooldownText(seconds: number | null | undefined, locale: string) {
  const say = localeText(locale)
  if (seconds == null) return say("Chưa rõ hồi chiêu", "Cooldown unknown")
  const exact = say(`${formatGameNumber(seconds)} giây`, `${formatGameNumber(seconds)} s`)
  if (seconds < 60) return exact
  const minutes = formatGameNumber(seconds / 60, 1)
  return `${exact} ≈ ${say(`${minutes} phút`, `${minutes} min`)}`
}

/**
 * What the talent does, for its card. The game's text opens with the cooldown the card already states beside the
 * clock, so those words are left out here; the entry itself shows the text as written.
 */
export function spellSummary(description: string | null | undefined, cooldown: number | null) {
  const plain = referenceInputPlainText(description ?? "").trim()
  const opening = cooldown == null ? null : new RegExp(`^${cooldown}\\s*giây hồi chiêu\\s*:\\s*`, "i").exec(plain)
  if (!opening) return plain
  const rest = plain.slice(opening[0].length)
  return rest.charAt(0).toLocaleUpperCase("vi") + rest.slice(1)
}

/**
 * Whether a talent keeps several charges, as Punish does: it can be cast again after its short cooldown while a charge
 * is left, and each charge it spends comes back on its own, more slowly.
 */
export function spellKeepsCharges(content: SpellCharges) {
  return (content.maxCharges ?? 0) > 1
}

/** How many charges a talent keeps and how often one comes back, such as two charges with one back every 45 seconds. */
export function spellChargesText(content: SpellCharges, locale: string) {
  if (!spellKeepsCharges(content)) return null
  const say = localeText(locale)
  const holds = say(`Tích trữ ${content.maxCharges} lần`, `Holds ${content.maxCharges} charges`)
  const recharge = content.chargeRechargeSeconds
  return recharge
    ? `${holds} · ${say(`mỗi lần hồi ${formatGameNumber(recharge)} giây`, `one back every ${formatGameNumber(recharge)} s`)}`
    : holds
}
