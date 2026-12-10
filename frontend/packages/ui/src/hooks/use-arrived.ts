import { useState } from "react"

/**
 * Whether what a part shows came after a stand-in was shown for it. Content that was there at once needs no entrance;
 * content that replaces a skeleton fades in with `data-arrived`, so the swap does not read as a jump.
 */
export function useArrived(waiting: boolean) {
  const [waited, setWaited] = useState(waiting)
  if (waiting && !waited) setWaited(true)
  return waited && !waiting
}
