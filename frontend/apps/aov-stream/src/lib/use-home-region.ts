import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { guessedRegion } from "@aov/ui/lib/reader-region"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../components/stream-locale"
import { communityApi } from "./community-api"
import { communityKeys } from "./community-keys"
import { useCommunitySession } from "./stream-auth"

const LAST = "stream-home-region"
/** What the last visit found; where the browser keeps nothing, nothing is known before the account is read. */
function lastRegion() {
  try {
    return localStorage.getItem(LAST) ?? undefined
  } catch {
    return undefined
  }
}

/**
 * The region of the reader: the one chosen in their account, or the likeliest one, which is Vietnam for a page read in
 * Vietnamese when nothing else tells. While the account is being read it is the one of their last visit, and undefined
 * on the first, so that what depends on it waits rather than changes; null when nothing tells.
 */
export function useHomeRegion() {
  const session = useCommunitySession()
  const { locale } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const signedIn = session.status === "authenticated"
  const settings = useQuery({
    queryKey: communityKeys.memberSettings(session.revision),
    queryFn: communityApi.memberSettings,
    enabled: signedIn,
    staleTime: 5 * 60_000,
  })
  const reading = session.status === "loading" || (signedIn && settings.isPending)
  const region = reading
    ? undefined
    : (signedIn && settings.data?.region) ||
      (guessedRegion(navigator.languages, timeZone) ?? (locale === "vi" ? "VN" : null))
  useEffect(() => {
    if (region === undefined) return
    try {
      if (region) localStorage.setItem(LAST, region)
      else localStorage.removeItem(LAST)
    } catch {
      // The next visit waits for the account instead.
    }
  }, [region])
  return reading ? lastRegion() : region
}
