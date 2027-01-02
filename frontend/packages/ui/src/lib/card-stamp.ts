/**
 * A short mark of what a drawn card shows. Apps keep a preview's picture by its address, so the address changes with the
 * picture: a new icon, name or score gives the page a new picture to fetch (ADR-067).
 */
export function cardStamp(value: unknown) {
  let hash = 0x811c9dc5
  for (const char of JSON.stringify(value)) {
    hash ^= char.codePointAt(0)!
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(36)
}
