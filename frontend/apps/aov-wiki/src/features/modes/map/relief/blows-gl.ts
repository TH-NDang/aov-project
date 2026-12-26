// What happens to who is in a fight, over all that stands on the ground: the shots of the towers and the life of the
// soldiers and of the towers they besiege.

import type { Soldier } from "@aov/ui/lib/map-march"
import type { Besieged } from "@aov/ui/lib/map-siege"
import { createLives, type Life } from "./life-gl"
import type { Matrix } from "./relief-view"
import { createShots, type Shot } from "./shots-gl"

/** Where a shot leaves a tower or a base and where it meets a soldier, in map units over the ground. */
const MUZZLE = 4.6
const CHEST = 0.8
/** How high the life of a soldier of common size, of a tower and of a base hangs over the ground. */
const HEAD = 2.3
const ROOF = { TOWER: 6.2, BASE: 7.6 }

export interface Blows {
  /** What the next drawing shows. */
  show: (soldiers: readonly Soldier[], besieged: readonly Besieged[]) => void
  /** Draws it, with the pixels a unit across takes one unit from the eye. */
  paint: (view: Matrix, across: number) => void
}

export function createBlows(
  gl: WebGL2RenderingContext,
  heightAt: (x: number, y: number) => number,
  tintOf: (side: string) => readonly number[],
  /** How much larger than common a soldier is. */
  sizeOf: (soldier: Soldier) => number,
): Blows {
  const [shots, lives] = [createShots(gl), createLives(gl)]
  const spot = ({ x, y }: { x: number; y: number }, up = 0) => [x, y, heightAt(x, y) + up]
  return {
    show(soldiers, besieged) {
      const there = soldiers.filter(({ shown }) => shown > 0.5)
      shots?.aim(
        there.flatMap((soldier): Shot[] => {
          const { shotBy, loaded } = soldier
          return shotBy ? [[spot(shotBy, MUZZLE), spot(soldier, CHEST), tintOf(shotBy.side), loaded]] : []
        }),
      )
      const hurt = there.filter(({ left, shown }) => left > 0 && left < 1 && shown === 1)
      lives?.show([
        ...besieged.map(({ tower, left, had }): Life => {
          const roof = ROOF[tower.object.glyph === "BASE" ? "BASE" : "TOWER"]
          return [spot(tower), roof, tintOf(tower.side), 1, left, had]
        }),
        ...hurt.map((soldier): Life => {
          const { side, left, had } = soldier
          return [spot(soldier), HEAD * sizeOf(soldier), tintOf(side), 0, left, had]
        }),
      ])
    },
    paint(view, across) {
      shots?.paint(view)
      lives?.paint(view, across)
    },
  }
}
