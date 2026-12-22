import { useLocation, useNavigate, useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"

const PARAM = "open"

/**
 * On a phone the list and the open entry take turns on the screen. Opening an entry is a step of the history, so the
 * phone's own back returns to the list where it was left. On a wide screen both are always there.
 */
export function useDetailOpen() {
  const compact = usePageLayout() === "compact"
  const [params, setParams] = useSearchParams()
  const { state } = useLocation() as { state: { fromList?: boolean } | null }
  const navigate = useNavigate()
  const opened = compact && params.has(PARAM)

  /** `also` holds the parameters that name the entry, set in the same step. */
  const show = (also: Record<string, string> = {}) => {
    if (!compact || opened) return
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set(PARAM, "1")
        for (const [key, value] of Object.entries(also)) next.set(key, value)
        return next
      },
      { state: { fromList: true } },
    )
  }
  const close = () => {
    if (state?.fromList) return void navigate(-1)
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete(PARAM)
        return next
      },
      { replace: true },
    )
  }
  return { compact, opened, show, close }
}
