import { regionOfCountry } from "@aov/community-contracts/qualification"

/** The channels of no single region, as the service files them. */
export const GLOBAL_REGION = "GLOBAL"

/**
 * Which of `regions`, those with an official channel, speaks to a reader of `home`: their own, the one their country
 * plays with (Hong Kong with Taiwan), else the global channel. Null, for all of them, when there is none of these.
 */
export function regionFor(home: string | null, regions: readonly string[]) {
  const played = regionOfCountry(home)
  return [home, played, GLOBAL_REGION].find((region) => region && regions.includes(region)) ?? null
}
