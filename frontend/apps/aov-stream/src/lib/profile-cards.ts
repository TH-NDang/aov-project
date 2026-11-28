import { useQuery } from "@tanstack/react-query"
import { keyBatcher } from "./key-batch"
import type { ProfileCard } from "./profile-model"
import { wikiPublicRequest } from "./stream-api"

/** wiki-service answers at most this many cards at once. */
const CARDS_PER_REQUEST = 60

const loadCard = keyBatcher<ProfileCard>(async (keys) => {
  const answer = await wikiPublicRequest<{ items: ProfileCard[] }>(
    `/profile-cards?keys=${keys.map(encodeURIComponent).join(",")}`,
  )
  return new Map(answer.items.map((card) => [card.key, card]))
}, CARDS_PER_REQUEST)

export const profileCardKeys = { card: (key: string) => ["profile-card", key] as const }

/**
 * The public card (introduction, avatar, cover) behind a member page or a member's writing, by the key community-service
 * hands out (ADR-039). Every card a screen asks for in one render goes out in one request. The avatar URL is signed for
 * 15 minutes, so a card is read again after 10. Null when the account never saved a profile.
 */
export function useProfileCard(key: string | null | undefined) {
  return useQuery({
    queryKey: profileCardKeys.card(key ?? ""),
    queryFn: () => loadCard(key!),
    enabled: !!key,
    staleTime: 10 * 60_000,
    gcTime: 14 * 60_000,
    retry: 1,
  })
}
