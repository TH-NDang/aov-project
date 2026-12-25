import { useState } from "react"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { Dialog, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import { BuildActives } from "./build-actives"
import { BuildStats, type BuildStatsReading } from "./build-stats"
import { loadoutReading } from "./loadout-stats"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-stats-bar.css"

/** What the bar shows, the first it has room for: health, the attack the hero relies on, then how the hero holds up. */
const BAR_STATS = ["HP", "ATTACK_DAMAGE", "ABILITY_POWER", "ARMOR", "MAGIC_DEFENSE", "BONUS_ATTACK_SPEED"]
const BAR_ROOM = 3

/**
 * The stats with the build on where they have no column beside the board, as on a phone: a small bar at the foot of the
 * screen that keeps the main ones in sight while the build changes, and opens the whole list as a sheet, with the
 * build's active items.
 */
export function BuildStatsBar({
  items,
  catalog,
  ...reading
}: BuildStatsReading & { items: readonly (string | null)[]; catalog: BuildCatalog }) {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const { stats } = reading
  const attack = (key: string) => stats.find((stat) => stat.key === key)?.value ?? 0
  const lesser = attack("ABILITY_POWER") > attack("ATTACK_DAMAGE") ? "ATTACK_DAMAGE" : "ABILITY_POWER"
  const shown = BAR_STATS.filter((key) => key !== lesser)
    .flatMap((key) => stats.filter((stat) => stat.key === key))
    .slice(0, BAR_ROOM)
  if (!shown.length) return null
  const title = text("Chỉ số sau lắp", "Stats with the build")
  return (
    <>
      <button type="button" className="wiki-build-bar" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="sr-only">{title}</span>
        {shown.map((stat) => {
          const Icon = gameplayIcons[stat.icon]
          return (
            <span key={stat.key} className="wiki-build-bar-stat">
              <Icon size={16} />
              <span className="sr-only">{text(stat.vi, stat.en)}</span>
              {loadoutReading({ ...stat, percent: stat.base === null ? stat.percent : null })}
            </span>
          )
        })}
        <WikiIcon name="chevron" size={16} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="wiki-build-stats-sheet" aria-describedby={undefined}>
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <div className="wiki-build-stats-sheet-body">
            <BuildStats {...reading} after={null} catalog={catalog} />
            <BuildActives items={items} catalog={catalog} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
