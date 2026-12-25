const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/

/** A patch named by its date reads as day and month, for places that already say the year; other codes stay. */
export function patchLabel(code: string) {
  const day = ISO_DAY.exec(code)
  return day ? `${day[3]}/${day[2]}` : code
}
