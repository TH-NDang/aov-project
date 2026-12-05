/**
 * A player's tournament name (the nickname of their record, the name they compete under) as every screen shows it: all
 * in capitals, the way tournament broadcasts write it. Only the shown text changes. The record keeps the name as it was
 * typed, a field that edits it shows it so, and search folds case anyway. A script without capitals (Thai, Chinese)
 * stays as it is.
 */
export function playerName(nickname: string): string
export function playerName(nickname: string | null | undefined): string | null | undefined
export function playerName(nickname: string | null | undefined) {
  return nickname == null ? nickname : nickname.toUpperCase()
}
