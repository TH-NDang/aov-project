import type { ComponentType, SVGProps } from "react"
import { createArtworkIcon } from "@aov/ui/components/artwork-icon"
import { gameIcon } from "@aov/ui/components/game-icons"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import type { HeroTraitCode, HeroTraitGroup } from "@aov/ui/lib/hero-traits"

const artwork = new URL("../assets/trait-art.svg?no-inline", import.meta.url).href
const drawn = (symbol: string) => createArtworkIcon(artwork, symbol)

type TraitIcon = ComponentType<SVGProps<SVGSVGElement> & { size?: number | string }>

/**
 * The mark of each trait, so what it means shows before its name is read. A trait that is also a game term or a stat has
 * that term's mark; no two traits share one, and none borrows the mark of a stat that means something else.
 */
export const heroTraitIcons: Record<HeroTraitCode, TraitIcon> = {
  TRUE_DAMAGE: gameplayIcons.pierce,
  PERCENT_HP_DAMAGE: drawn("life-bar"),
  MISSING_HP_DAMAGE: drawn("broken-heart"),
  ARMOR_SHRED: drawn("cracked-shield"),
  BURST: drawn("spiky-explosion"),
  SUSTAINED_DAMAGE: drawn("spinning-sword"),
  AREA_DAMAGE: drawn("fire-zone"),
  SELF_BUFF: drawn("biceps"),
  DASH: drawn("sprint"),
  LEAP: drawn("jump-across"),
  CHARGE: drawn("charging-bull"),
  WALL_CROSS: drawn("over-wall"),
  UNTARGETABLE: drawn("ghost"),
  STEALTH: drawn("sight-disabled"),
  GLOBAL: gameIcon("world"),
  CC_IMMUNE: drawn("aura"),
  CLEANSE: gameplayIcons.tenacity,
  SELF_HEAL: gameplayIcons.heal,
  LIFESTEAL: gameplayIcons.vamp,
  SHIELD: gameplayIcons.barrier,
  DAMAGE_REDUCTION: drawn("arrows-shield"),
  INVULNERABLE: drawn("templar-shield"),
  REVIVE: drawn("angel-wings"),
  HARD_CC: gameplayIcons.stun,
  SUPPRESS: drawn("handcuffs"),
  DISPLACE: drawn("push"),
  PULL: drawn("magnet"),
  SILENCE: drawn("silenced"),
  ALLY_HEAL: drawn("team-heal"),
  ALLY_SHIELD: drawn("team-shield"),
  ALLY_BUFF: drawn("team-boost"),
  VISION: drawn("eye-target"),
  NO_MANA: drawn("no-mana"),
  FAST_ULTIMATE: drawn("stopwatch"),
  COOLDOWN_RESET: drawn("cycle"),
  POKE: drawn("striking-arrows"),
  HIT_AND_RUN: drawn("run"),
  ENGAGE: gameIcon("crossed-swords"),
  KITE: drawn("kite"),
  SUMMON: drawn("minions"),
  FORM_SHIFT: drawn("duality-mask"),
}

/** The mark of a whole group of traits, for a heading over them. */
export const heroTraitGroupIcons: Record<HeroTraitGroup, TraitIcon> = {
  DAMAGE: gameplayIcons.sword,
  MOBILITY: gameplayIcons.boot,
  SURVIVAL: gameplayIcons.shield,
  CONTROL: gameplayIcons.stun,
  TEAM: gameplayIcons.heal,
  TEMPO: gameplayIcons.cooldown,
  PLAYSTYLE: gameplayIcons.range,
}
