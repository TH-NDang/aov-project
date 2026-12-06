/*
 * The hero's skins on a hero page: the chosen skin's picture in the game's 1386:852 shape, and beside it a rail of 3:4
 * thumbnails that takes 1/1.7 of the picture's width. Measured in widths of the rail: the picture's height, and a gap
 * of about 2% of the rail.
 */
const PICTURE_HEIGHT = (1.7 * 852) / 1386
const RAIL_GAP = 0.022

/** A shelf's head over its thumbnails, with the gap under it, in widths of the rail. */
const SHELF_HEAD = 0.075

/**
 * How many thumbnails share a row of the rail beside the picture: the largest thumbnails whose rows still end with the
 * picture, and never a single one alone in the last row. A rail cut into headed shelves passes their sizes; each shelf
 * starts a row of its own.
 */
export function skinRailColumns(count: number, shelves?: readonly number[]) {
  const sizes = shelves ?? [count]
  const heads = shelves?.length ?? 0
  for (let columns = 3; columns < 8; columns++) {
    if (!shelves && count > columns && count % columns === 1) continue
    const rows = sizes.reduce((sum, size) => sum + Math.ceil(size / columns), 0)
    const thumb = ((1 - RAIL_GAP * (columns - 1)) / columns) * (4 / 3)
    const gaps = RAIL_GAP * (rows - heads) + (SHELF_HEAD + RAIL_GAP) * heads
    if (rows * thumb + gaps <= PICTURE_HEIGHT) return columns
  }
  return 8
}
