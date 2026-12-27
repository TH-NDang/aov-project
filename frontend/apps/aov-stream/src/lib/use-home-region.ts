import { useQuery } from "@tanstack/react-query"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../components/stream-locale"
import { communityApi } from "./community-api"
import { communityKeys } from "./community-keys"
import { guessedRegion } from "./home-region"
import { useCommunitySession } from "./stream-auth"

/**
 * The region of the reader: the one chosen in their account, or the likeliest one. Undefined while the account is being
 * read, so that what depends on it waits rather than changes; null when nothing tells.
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
  if (session.status === "loading" || (signedIn && settings.isPending)) return undefined
  return (signedIn && settings.data?.region) || guessedRegion(navigator.languages, timeZone, locale)
}
