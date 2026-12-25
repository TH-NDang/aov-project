import { localeText } from "@aov/ui/lib/locale-text"
import type { ArcanaContent } from "@aov/ui/lib/warehouse-content"

const colorDetails = {
  RED: { label: "Đỏ", prefixes: ["Đỏ", "Red"] },
  PURPLE: { label: "Tím", prefixes: ["Tím", "Purple"] },
  GREEN: { label: "Xanh", prefixes: ["Xanh", "Green"] },
}
const tierLabels = ["I", "II", "III"]

export function arcanaGroupLabel(color: ArcanaContent["color"], tier: number, locale: string) {
  const rank = tierLabels[tier - 1] ?? tier
  return localeText(locale)(
    `Ngọc ${colorDetails[color].label} bậc ${rank}`,
    `Tier ${rank} ${colorDetails[color].prefixes[1].toLowerCase()} arcana`,
  )
}

export function compactArcanaName(name: string, color: ArcanaContent["color"], tier: number) {
  const prefix = new RegExp(
    `^(?:${colorDetails[color].prefixes.join("|")})\\s+(?:${tierLabels[tier - 1]}|${tier})\\s+`,
    "iu",
  )
  const shortened = name.replace(prefix, "").trim()
  return shortened && shortened !== name ? shortened.replace(/\s*\/\s*/g, " / ") : name
}
