// The places themselves live in @aov/ui, shared with Stream, which tells the fights of a published game; how the form
// groups them and how the small map draws them are Admin's own.
import { fightPlace, FIGHT_PLACES, type FightPlace } from "@aov/ui/lib/fight-places"

/**
 * The places as they lie on the map, in the three bands it runs in from the blue base to the red one: the half along
 * Caesar's lane, the middle and the half along the dragon's lane. Each band reads lane, blue jungle, den, red jungle.
 */
export const PLACE_GROUPS: readonly { name: string; places: readonly FightPlace[] }[] = [
  { name: "Phía Caesar", codes: ["duong-caesar", "rung-xanh-caesar", "hang-caesar", "rung-do-caesar"] },
  { name: "Giữa", codes: ["nha-xanh", "duong-giua", "song", "nha-do"] },
  { name: "Phía Rồng", codes: ["duong-rong", "rung-xanh-rong", "hang-rong", "rung-do-rong"] },
].map(({ name, codes }) => ({ name, places: codes.map((code) => fightPlace(code)!) }))

/** The order places are drawn in: wide areas first, then the dens on top of them, then the lanes over all. */
export const DRAW_ORDER: readonly FightPlace[] = [
  ...FIGHT_PLACES.filter(
    (place) => place.kind === "area" && place.code !== "hang-rong" && place.code !== "hang-caesar",
  ),
  ...FIGHT_PLACES.filter((place) => place.code === "hang-rong" || place.code === "hang-caesar"),
  ...FIGHT_PLACES.filter((place) => place.kind === "lane"),
]
