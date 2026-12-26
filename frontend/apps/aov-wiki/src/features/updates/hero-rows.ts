import type { HeroRole } from "../../lib/hero-classifications"
import type { PatchChangeRow } from "../../lib/updates-api"

/** A hero, or one form of a hero, as the patch notes show it. */
export interface HeroFace {
  name: string
  /** The round head picture. */
  image?: string
  /** The tall card picture, for the heroes standing in the row of the update in force. */
  portrait?: string
  /** The role it is grouped under. */
  role?: HeroRole
}

/** A hero that is a form of another hero names its holder, whose picture stands in when the form has none listed. */
export type HeroRow = PatchChangeRow & { holderId?: string }
