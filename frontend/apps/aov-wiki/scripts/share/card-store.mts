/** The pictures the share service has drawn, kept a while, and how each is sent. */
import type { ServerResponse } from "node:http"
import type { PictureReader } from "./pictures.mts"
import { Recent } from "./recent.mts"

/** Cards kept drawn, about 120 KB each. */
const KEPT_CARDS = 200
/** Cards drawn at once; past this a request is turned away instead of piling up. */
const MOST_DRAWING = 12
const DAY_S = 86_400
const MOMENT_S = 300

/** What a part of the service does for an address that is its own. */
export type Answer = (response: ServerResponse) => void | Promise<void>

export interface Card {
  image: Buffer
  /** Every picture was there; a card that misses one is drawn again for the next reader. */
  whole: boolean
}

/** Draws a card. `lacking` is for it to say that it goes without something but a picture. */
export type DrawCard = (picture: PictureReader, lacking: () => void) => Promise<Buffer>

/**
 * The card kept under its address, or the one being drawn; null when too many are being drawn already. The Wiki's links
 * and Stream's share one store, so that both together stay within its counts.
 */
export type CardStore = (key: string, draw: DrawCard) => Promise<Card> | null

export function cardStore(picture: PictureReader): CardStore {
  const cards = new Recent<Card>(KEPT_CARDS)
  const drawing = new Map<string, Promise<Card>>()

  return (key, draw) => {
    const held = cards.get(key)
    if (held) return Promise.resolve(held)
    const started = drawing.get(key)
    if (started) return started
    if (drawing.size >= MOST_DRAWING) return null
    let whole = true
    const lacking = () => {
      whole = false
    }
    const pictureOrGap: PictureReader = async (url) => {
      const found = await picture(url)
      if (!found) lacking()
      return found
    }
    const next = draw(pictureOrGap, lacking)
      .then((image) => {
        const card = { image, whole }
        if (whole) cards.set(key, card)
        return card
      })
      .finally(() => drawing.delete(key))
    drawing.set(key, next)
    return next
  }
}

/**
 * A card kept a day where it is whole and current; one missing a picture, or older than the page, is drawn again.
 * One asked for without the page's stamp is kept for a moment only. Null is a card nobody had time to draw.
 */
export function sendCard(response: ServerResponse, card: Card | null, current: boolean | "moment" = true) {
  if (!card) return end(response, 503, { "retry-after": "5" })
  end(
    response,
    200,
    {
      "content-type": "image/jpeg",
      "cache-control":
        card.whole && current ? `public, max-age=${current === "moment" ? MOMENT_S : DAY_S}` : "no-store",
    },
    card.image,
  )
}

export function end(
  response: ServerResponse,
  status: number,
  headers: Record<string, string> = {},
  body?: Buffer | string,
) {
  response.writeHead(status, { ...headers, "content-length": Buffer.byteLength(body ?? "") })
  response.end(body)
}
