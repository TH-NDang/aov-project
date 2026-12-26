export const PEAKS_PER_SECOND = 50

const seen = new Map<string, Uint8Array>()

/** The outline of a sound, one byte per fiftieth of a second. */
export function readPeaks(text: string): Uint8Array {
  let peaks = seen.get(text)
  if (!peaks) {
    peaks = Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
    seen.set(text, peaks)
  }
  return peaks
}

/** The loudest moment between two points in time, from 0 to 1. */
export function loudest(peaks: Uint8Array, from: number, to: number) {
  const first = Math.max(0, Math.floor(from * PEAKS_PER_SECOND))
  const last = Math.min(peaks.length, Math.max(first + 1, Math.ceil(to * PEAKS_PER_SECOND)))
  let most = 0
  for (let index = first; index < last; index++) most = Math.max(most, peaks[index]!)
  return most / 255
}
