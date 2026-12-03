import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import type { HeroTraitGroup } from "@aov/ui/lib/hero-traits"

/**
 * The mark of each group of traits, from the same set as the stats, so a group looks the same on the Wiki and in Admin.
 */
export const heroTraitGroupIcons: Record<HeroTraitGroup, (typeof gameplayIcons)[keyof typeof gameplayIcons]> = {
  DAMAGE: gameplayIcons.sword,
  MOBILITY: gameplayIcons.boot,
  SURVIVAL: gameplayIcons.shield,
  CONTROL: gameplayIcons.stun,
  TEAM: gameplayIcons.heal,
  TEMPO: gameplayIcons.cooldown,
  PLAYSTYLE: gameplayIcons.range,
}
