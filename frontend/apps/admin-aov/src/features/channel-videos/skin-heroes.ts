import type { VideoSubject } from "@/features/videos/video-model"

/** The server keeps at most this many heroes on one video. */
export const MAX_HEROES = 10

const LETTER = /[\p{L}\p{N}]/u
const fold = (text: string) =>
  text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")

/** Where a text holds a name as whole words, or -1. */
function placeOf(text: string, name: string) {
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
    const before = text[at - 1]
    const after = text[at + name.length]
    if (!(before && LETTER.test(before)) && !(after && LETTER.test(after))) return at
  }
  return -1
}

/**
 * Reads whose skins a title names. The server tags the heroes a title names; a skin's own title often leaves the hero
 * out, and its name says who wears it. A name several heroes share says nothing, and neither does a single word, which
 * is as often an everyday one.
 */
export function skinHeroes(subjects: readonly VideoSubject[]) {
  const wearers = new Map<string, Set<string>>()
  for (const subject of subjects) {
    if (subject.kind !== "SKIN") continue
    for (const name of [subject.name, ...subject.aliases].map((text) => fold(text).trim())) {
      if (!/\s/.test(name)) continue
      wearers.set(name, (wearers.get(name) ?? new Set()).add(subject.id))
    }
  }
  // A longer name wins over a shorter one inside it, whoever wears the shorter one.
  const names = [...wearers].sort(([a], [b]) => b.length - a.length)

  return (title: string): string[] => {
    let text = fold(title)
    const found: { at: number; hero: string }[] = []
    for (const [name, heroes] of names) {
      const at = placeOf(text, name)
      if (at < 0) continue
      text = text.slice(0, at) + " ".repeat(name.length) + text.slice(at + name.length)
      const [hero, ...others] = heroes
      if (hero && !others.length) found.push({ at, hero })
    }
    const inOrder = found.sort((a, b) => a.at - b.at).map(({ hero }) => hero)
    return [...new Set(inOrder)].slice(0, MAX_HEROES)
  }
}
