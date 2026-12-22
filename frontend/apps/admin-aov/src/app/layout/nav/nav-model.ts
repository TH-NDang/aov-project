/** Near the top of a page the phone bar always shows. */
export const BAR_TOP_ZONE = 48
/** How far one scroll down goes before the phone bar slides away. */
export const BAR_HIDE_AFTER = 8
/** How far one scroll back up goes before the phone bar returns: a short pull, not the whole way to the top. */
export const BAR_SHOW_AFTER = 32

/** Where the page was at the last scroll, and how far it has moved in the same direction since it last turned. */
export interface BarScroll {
  hidden: boolean
  last: number
  travel: number
}

export const barAtTop: BarScroll = { hidden: false, last: 0, travel: 0 }

/** The phone bar after the page scrolled to `top`: away while reading down, back after a short scroll up. */
export function followScroll(state: BarScroll, top: number): BarScroll {
  if (top <= BAR_TOP_ZONE) return { hidden: false, last: top, travel: 0 }
  const delta = top - state.last
  if (!delta) return state
  const travel = Math.sign(delta) === Math.sign(state.travel) ? state.travel + delta : delta
  const hidden = travel >= BAR_HIDE_AFTER ? true : travel <= -BAR_SHOW_AFTER ? false : state.hidden
  return { hidden, last: top, travel }
}
