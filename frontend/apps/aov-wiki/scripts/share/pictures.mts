import { loadImage, type Image } from "@napi-rs/canvas"
import { Recent } from "./recent.mts"

const KEPT = 250
const MAX_BYTES = 8 * 1024 * 1024
const TIMEOUT_MS = 4_000

/** Loads a picture of the catalog, or nothing when it cannot be had. */
export type PictureReader = (url: string) => Promise<Image | null>

/**
 * Reads the pictures the catalog names from the public media address and keeps the last ones: a few hundred pictures
 * cover every item, enchantment, arcana and talent of the game. An address outside `mediaBase` is never asked for.
 */
export function pictureReader(mediaBase: string): PictureReader {
  const base = new URL(mediaBase.endsWith("/") ? mediaBase : `${mediaBase}/`)
  const kept = new Recent<Promise<Image | null>>(KEPT)

  async function read(url: string) {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "error" })
    if (!response.ok) throw new Error(`${url} answered ${response.status}`)
    if (Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error(`${url} is too large`)
    return loadImage(Buffer.from(await response.arrayBuffer()))
  }

  return (address) => {
    const url = URL.parse(address)
    if (url?.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return Promise.resolve(null)
    const held = kept.get(url.href)
    if (held) return held
    const picture = read(url.href).catch((error: unknown) => {
      console.error("A picture could not be read:", error instanceof Error ? error.message : error)
      kept.delete(url.href)
      return null
    })
    kept.set(url.href, picture)
    return picture
  }
}
