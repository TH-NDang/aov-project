/** A card that opens takes the focus itself, so that none of its buttons looks pressed or says its name at once. */
export const focusCard = (event: Event) => {
  event.preventDefault()
  ;(event.currentTarget as HTMLElement | null)?.focus({ preventScroll: true })
}
