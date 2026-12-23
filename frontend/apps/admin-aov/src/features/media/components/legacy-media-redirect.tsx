import { Navigate, useLocation } from "react-router"
import { legacyMediaLocation } from "../model/media-location"

/** Sends a saved link of the former image workspace to the page that took its place. */
export function LegacyMediaRedirect({ tab }: { tab?: "badges" }) {
  const location = useLocation()
  return <Navigate to={legacyMediaLocation(new URLSearchParams(location.search), tab) + location.hash} replace />
}
