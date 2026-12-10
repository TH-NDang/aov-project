/**
 * The game's rules of an arcana page, in one place for every screen that builds or records one: the Wiki's Build page,
 * Admin's review of recommended builds and the match recorder. A page holds ten pieces of each color, all of the top
 * tier. A picker offers only what still fits (`arcanaChoices`): once a color is full, no other arcana of it is shown,
 * only those placed, so they can be taken off. frontend/docs/LUAT-BUILD.md tells the rules in words.
 */

/** The colors of a page, in the order the game lists them. */
export const ARCANA_PAGE_COLORS = ["RED", "PURPLE", "GREEN"] as const
export type ArcanaPageColor = (typeof ARCANA_PAGE_COLORS)[number]

/** A page holds ten pieces of each color. */
export const ARCANA_PAGE_SLOTS = 10

/** Pages are made of tier III arcana alone; lower tiers only stand in until a player owns it. */
export const ARCANA_PAGE_TIER = 3

export const isArcanaPageColor = (color: string | null | undefined): color is ArcanaPageColor =>
  ARCANA_PAGE_COLORS.some((known) => known === color)

/** One arcana on the page, by whatever key the screen knows it (an id or a code), and how many of it are placed. */
export type ArcanaPiece = { id: string; count: number }

/** The color of an arcana, by the same key as the pieces. */
export type ArcanaColorOf = (id: string) => string | null | undefined

/** How many slots of a color the page fills. */
export function arcanaPlaced(page: readonly ArcanaPiece[], colorOf: ArcanaColorOf, color: string) {
  return page.reduce((total, piece) => total + (colorOf(piece.id) === color ? piece.count : 0), 0)
}

/** How many slots of a color are still free. */
export const arcanaRoom = (page: readonly ArcanaPiece[], colorOf: ArcanaColorOf, color: string) =>
  Math.max(0, ARCANA_PAGE_SLOTS - arcanaPlaced(page, colorOf, color))

/** The first color, from `after` on and around, that still has room; null once the page is whole. */
export function openArcanaColor(
  page: readonly ArcanaPiece[],
  colorOf: ArcanaColorOf,
  after: string | null = null,
): ArcanaPageColor | null {
  const start = Math.max(
    0,
    ARCANA_PAGE_COLORS.findIndex((color) => color === after),
  )
  for (let step = 0; step < ARCANA_PAGE_COLORS.length; step++) {
    const color = ARCANA_PAGE_COLORS[(start + step) % ARCANA_PAGE_COLORS.length]!
    if (arcanaRoom(page, colorOf, color) > 0) return color
  }
  return null
}

/** Whether every color holds its ten pieces. */
export const wholeArcanaPage = (page: readonly ArcanaPiece[], colorOf: ArcanaColorOf) =>
  ARCANA_PAGE_COLORS.every((color) => arcanaRoom(page, colorOf, color) === 0)

/**
 * What a picker of one color offers: every arcana of the color while it has room; once it is full, only those placed,
 * which can still be taken off. A full color shows nothing new, so the eye goes to the colors left to fill.
 */
export function arcanaChoices<T>(
  pool: readonly T[],
  page: readonly ArcanaPiece[],
  colorOf: ArcanaColorOf,
  color: string,
  idOf: (entry: T) => string,
): T[] {
  const own = pool.filter((entry) => colorOf(idOf(entry)) === color)
  if (arcanaRoom(page, colorOf, color) > 0) return own
  return own.filter((entry) => page.some((piece) => piece.id === idOf(entry)))
}

/** Places pieces of one arcana, as many as its color has room for; an arcana of no known color is left out. */
export function addArcana(page: readonly ArcanaPiece[], colorOf: ArcanaColorOf, id: string, amount = 1): ArcanaPiece[] {
  const color = colorOf(id)
  if (!isArcanaPageColor(color) || amount < 1) return [...page]
  const placed = Math.min(Math.floor(amount), arcanaRoom(page, colorOf, color))
  if (placed < 1) return [...page]
  return page.some((piece) => piece.id === id)
    ? page.map((piece) => (piece.id === id ? { ...piece, count: piece.count + placed } : piece))
    : [...page, { id, count: placed }]
}

/** Takes pieces of one arcana off the page; an arcana left with none leaves it. */
export function removeArcana(page: readonly ArcanaPiece[], id: string, amount = 1): ArcanaPiece[] {
  return page
    .map((piece) => (piece.id === id ? { ...piece, count: piece.count - amount } : piece))
    .filter((piece) => piece.count > 0)
}

/** Fills every free slot of the arcana's color with it. */
export const fillArcana = (page: readonly ArcanaPiece[], colorOf: ArcanaColorOf, id: string) =>
  addArcana(page, colorOf, id, ARCANA_PAGE_SLOTS)

/** Empties the slots of one color. */
export const clearArcanaColor = (page: readonly ArcanaPiece[], colorOf: ArcanaColorOf, color: string) =>
  page.filter((piece) => colorOf(piece.id) !== color)

/**
 * A page read from elsewhere (a link, a saved build) kept to what the game allows: pieces are placed in the order
 * given, an arcana of no known color is dropped and a color never holds more than its ten.
 */
export function fitArcanaPage(pieces: readonly ArcanaPiece[], colorOf: ArcanaColorOf): ArcanaPiece[] {
  return pieces.reduce<ArcanaPiece[]>((page, piece) => addArcana(page, colorOf, piece.id, piece.count), [])
}
