import { useEffect, useState } from "react"
import { useNavigation } from "react-router"
import "./navigation-progress.css"

/** How long a page may take to open before the bar shows that it is on its way. */
const PATIENCE = 150

/**
 * A thin bar across the top while the next page's code or data is on its way. The page in view stays until the next
 * one is ready, so without it a click on a page not opened before seems to do nothing for a moment.
 */
export function NavigationProgress() {
  const busy = useNavigation().state !== "idle"
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!busy) return
    const timer = window.setTimeout(() => setShown(true), PATIENCE)
    return () => {
      window.clearTimeout(timer)
      setShown(false)
    }
  }, [busy])
  return (
    <div className="adm-nav-progress" data-shown={(busy && shown) || undefined} role="presentation">
      <span />
    </div>
  )
}
