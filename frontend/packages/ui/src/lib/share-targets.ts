/**
 * Where the share panel passes a link on: the networks that take a link in an address of their own and open their own
 * form to post it. Chat apps without such an address (Zalo, Messenger, Discord) are reached through the device's own
 * share sheet, or by copying the link.
 */
export const SHARE_TARGETS = ["facebook", "x", "threads", "telegram", "whatsapp", "reddit", "email"] as const

export type ShareTarget = (typeof SHARE_TARGETS)[number]

/** The names the panel writes under each network; they are the same in every language. */
export const SHARE_TARGET_NAMES: Record<ShareTarget, string> = {
  facebook: "Facebook",
  x: "X",
  threads: "Threads",
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  reddit: "Reddit",
  email: "Email",
}

/**
 * The address that opens a network's form with the link in it, and the page's title where the form takes words. Each
 * is the form the network documents for sharing (Facebook's sharer, X's and Threads' post intents, Telegram's share
 * address, WhatsApp's click to chat, Reddit's submit page); the network reads the page's preview itself.
 */
export function shareTargetUrl(target: ShareTarget, link: { url: string; title: string }) {
  const url = encodeURIComponent(link.url)
  const title = encodeURIComponent(link.title)
  switch (target) {
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${url}`
    case "x":
      return `https://x.com/intent/tweet?text=${title}&url=${url}`
    case "threads":
      return `https://www.threads.com/intent/post?text=${title}&url=${url}`
    case "telegram":
      return `https://t.me/share/url?url=${url}&text=${title}`
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(`${link.title} ${link.url}`)}`
    case "reddit":
      return `https://www.reddit.com/submit?url=${url}&title=${title}`
    case "email":
      return `mailto:?subject=${title}&body=${url}`
  }
}
