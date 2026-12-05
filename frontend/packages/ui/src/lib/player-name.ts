/** The marks Latin letters take (U+0300 to U+036F): tones, hats, breves, horns. Marks of other scripts are not here. */
const latinMarks = /[̀-ͯ]/g

/**
 * A player's tournament name (the nickname of their record, the name they compete under) as every screen shows it: in
 * capitals and without marks on its letters, the way tournament broadcasts write it: tone and vowel marks go and the
 * barred d becomes a plain D. Only the shown text changes. The record keeps the name as it was typed, a field that edits it
 * shows it so, and search folds case and marks anyway. A script without capitals or whose marks belong to its letters
 * (Thai, Chinese, Korean) stays as it is.
 */
export function playerName(nickname: string): string
export function playerName(nickname: string | null | undefined): string | null | undefined
export function playerName(nickname: string | null | undefined) {
  if (nickname == null) return nickname
  return nickname.normalize("NFD").replace(latinMarks, "").normalize("NFC").replace(/đ/gi, "D").toUpperCase()
}
