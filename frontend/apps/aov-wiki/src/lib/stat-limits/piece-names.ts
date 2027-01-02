/** An item or a hero as a line names it. */
export interface NamedPiece {
  name: string
  /** Its id in the reference catalog, for one whose name opens a card. */
  id?: string
}

const PIECE = /\{(item|hero):([a-z0-9-]+)\}/g

/**
 * A line with each `{item:code}` and `{hero:code}` turned into the reference markup of rich text, by the name the
 * catalog has for it. One the catalog does not have keeps its code as plain words, so a sentence never has a hole.
 */
export const namesIn = (line: string, pieces: ReadonlyMap<string, NamedPiece>) =>
  line.replace(PIECE, (_, kind: string, code: string) => {
    const piece = pieces.get(`${kind}:${code}`)
    if (!piece) return code.replaceAll("-", " ")
    return piece.id ? `<ref=${kind}:${piece.id}>${piece.name}</ref>` : piece.name
  })

/** The same line as plain words, for what is read outside the page. */
export const plainNamesIn = (line: string, pieces: ReadonlyMap<string, Pick<NamedPiece, "name">>) =>
  line.replace(
    PIECE,
    (_, kind: string, code: string) => pieces.get(`${kind}:${code}`)?.name ?? code.replaceAll("-", " "),
  )

/** Every item and hero a line names, as `item:code` and `hero:code`. */
export const piecesOf = (line: string) => [...line.matchAll(PIECE)].map(([, kind, code]) => `${kind}:${code}`)
