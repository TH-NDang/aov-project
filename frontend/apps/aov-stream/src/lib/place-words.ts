import { placeSpan } from "@aov/community-contracts/prize-lines"

/** A place as its words: champion, runner-up, or the place or places it shares. */
export function placeWords(place: string, text: (vi: string, en: string) => string) {
  if (place === "1") return text("Vô địch", "Champion")
  if (place === "2") return text("Á quân", "Runner-up")
  const span = placeSpan(place)
  if (span && span[0] !== span[1]) return text(`Hạng ${span[0]}–${span[1]}`, `Places ${span[0]}–${span[1]}`)
  return text(`Hạng ${span?.[0] ?? place}`, `Place ${span?.[0] ?? place}`)
}
