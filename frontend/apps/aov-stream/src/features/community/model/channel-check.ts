import type { ChannelCheck } from "@aov/community-contracts"

/**
 * Whether a checked channel need not be sent: YouTube has none there, or the page it is for (`pageId`) has it. Somebody
 * nominated needs no page when any page has their channel; a page may take a channel over from another one.
 */
export function needlessChannel(answer: ChannelCheck | undefined, pageId: string | null): boolean {
  if (!answer) return false
  if (answer.exists === false) return true
  return pageId === null ? answer.listedOn.length > 0 : answer.listedOn.some((page) => page.pageId === pageId)
}
