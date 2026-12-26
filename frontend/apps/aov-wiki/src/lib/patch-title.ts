/** A season at the end of a patch's name, such as "(S4 2026)", as the game writes it for the patch that opens one. */
const SEASON = /\s*\(S\d+\s+\d{4}\)\s*$/i

/**
 * A patch's name where the page says its season beside it: without the season the name repeats. A shared link and the
 * page's head keep the whole name, as they stand alone.
 */
export const patchTitle = ({ title, code }: { title?: string | null; code: string }) =>
  title?.replace(SEASON, "").trim() || title || code
