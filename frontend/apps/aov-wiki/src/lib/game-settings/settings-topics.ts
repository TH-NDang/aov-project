import { GAME_MENU } from "./settings-catalog.ts"
import type { Setting, SettingsEntry, SettingsTab, Words } from "./settings-types.ts"

/**
 * The page's own tabs: the settings gathered by what the player wants to change, wherever the game's menu keeps them
 * (owner, 23/12/2026: the game's tabs split related settings apart). Each setting still says where it is in the game.
 * Names are the words players use (owner, 23/12/2026: no made-up pairs like "aim and skills", no tab for a handful
 * of camera settings): the camera goes with the rest of the controls.
 */
export type SettingsTopicKey = "controls" | "onScreen" | "device" | "team" | "friends"

export interface SettingsTopicSection {
  /** The section's heading; a topic with one section needs none. */
  name?: Words
  entries: readonly SettingsEntry[]
}

export interface SettingsTopic {
  key: SettingsTopicKey
  name: Words
  /** When a player opens the topic, in one short line. */
  blurb: Words
  sections: readonly SettingsTopicSection[]
}

const ENTRIES = new Map(GAME_MENU.flatMap((tab) => tab.entries.map((entry) => [entry.key, entry] as const)))

const pick = (...keys: string[]): SettingsEntry[] =>
  keys.map((key) => {
    const entry = ENTRIES.get(key)
    if (!entry) throw new Error(`No setting or panel "${key}" in the game's menu`)
    return entry
  })

/*
 * Order matters: within a section the settings most players change come first, and a setting whose result shows on
 * another's sits next to it. A setting drawn under another in the game (`under`) goes inside that one and is not
 * listed here, unless it has pictures of its own (picture quality, ability wheel placement): then it follows it.
 */
export const SETTINGS_TOPICS: readonly SettingsTopic[] = [
  {
    key: "controls",
    name: ["Điều khiển", "Controls"],
    blurb: [
      "Đánh trúng người cần đánh, ra chiêu và nhìn bản đồ theo ý bạn",
      "Hit the enemy you mean, cast and look around the map your way",
    ],
    sections: [
      {
        name: ["Chọn mục tiêu", "Picking a target"],
        entries: pick(
          "attack-mode",
          "auto-target",
          "chase-while-moving",
          "precise-attack",
          "target-marker",
          "target-select",
          "skill-portraits",
          "target-stats",
        ),
      },
      {
        name: ["Tung chiêu", "Casting skills"],
        entries: pick(
          "cast-mode",
          "aim-anchor",
          "aim-sensitivity",
          "cancel-skill",
          "flicker-direction",
          "collision-hint",
        ),
      },
      {
        name: ["Camera", "Camera"],
        entries: pick("camera", "camera-angle", "camera-follow-aim", "camera-frame", "enemy-edge"),
      },
      {
        name: ["Nút trên màn hình", "On-screen buttons"],
        entries: pick(
          "joystick",
          "button-layout",
          "shop-side",
          "item-panel-side",
          "minimap-zoom-side",
          "button-effects",
        ),
      },
    ],
  },
  {
    key: "onScreen",
    name: ["Hiển thị", "On screen"],
    blurb: [
      "Bật tắt những thông tin và hiệu ứng hiện lên trong trận",
      "Turn on or off the info and effects that show in battle",
    ],
    sections: [
      {
        name: ["Thông tin", "Info"],
        entries: pick(
          "hero-info",
          "item-descriptions",
          "skill-text-in-battle",
          "skill-button-text",
          "cooldown-decimals",
          "power-rating",
          "health-bar-colors",
          "beginner-tips",
          "close-guide",
        ),
      },
      {
        name: ["Hiệu ứng", "Effects"],
        entries: pick("outline", "fog", "chase-indicator", "guardian-effect", "notice-effects", "highlight"),
      },
    ],
  },
  {
    key: "device",
    name: ["Máy và mạng", "Phone and network"],
    blurb: [
      "Máy nóng, giật, hao pin hay mạng lag thì chỉnh ở đây",
      "Hot phone, stutters, battery or lag: change it here",
    ],
    sections: [
      {
        name: ["Đồ họa", "Graphics"],
        entries: pick("graphics-mode", "picture-quality", "fps-counter", "brightness"),
      },
      {
        name: ["Âm thanh", "Sound"],
        entries: pick("music", "sound-effects", "vibration"),
      },
      {
        name: ["Mạng", "Network"],
        entries: pick("data-saver", "network-boost", "wifi-and-4g", "network-check"),
      },
    ],
  },
  {
    key: "team",
    name: ["Đồng đội", "Teammates"],
    blurb: [
      "Ping, chat và mic: nói chuyện với đồng đội trong trận",
      "Pings, chat and mic: talking to your team in battle",
    ],
    sections: [
      {
        name: ["Ping", "Pings"],
        entries: pick("minimap-ping", "tap-to-ping", "limit-pings"),
      },
      {
        name: ["Chat và mic", "Chat and mic"],
        entries: pick("quick-chat", "chat", "chat-ban-button", "quick-reply", "microphone"),
      },
      {
        name: ["Like, nhận lỗi và đầu hàng", "Likes, apologies and surrender"],
        entries: pick("like", "apologize", "answer-apology", "auto-decline-surrender"),
      },
    ],
  },
  {
    key: "friends",
    name: ["Bạn bè và riêng tư", "Friends and privacy"],
    blurb: [
      "Ai được mời bạn, xem hồ sơ và biết bạn đang online",
      "Who can invite you, see your profile and know you are online",
    ],
    sections: [
      {
        name: ["Lời mời", "Invites"],
        entries: pick(
          "team-invites",
          "match-requests",
          "join",
          "outside-invite-popup",
          "offline-invites",
          "team-suggestions",
          "private-chat",
        ),
      },
      {
        name: ["Hồ sơ hiện gì", "What your profile shows"],
        entries: pick(
          "match-history",
          "recent-heroes",
          "favourite-heroes",
          "match-data",
          "power-board",
          "visitors",
          "auto-share",
          "allow-forwarding",
        ),
      },
      {
        name: ["Bạn bè", "Friends"],
        entries: pick(
          "close-friends-online",
          "tell-friends-online",
          "soulmate-online",
          "friends-back-online",
          "intimacy",
          "suggest-friends",
          "suggested-to",
        ),
      },
      {
        name: ["Tài khoản", "Account"],
        entries: pick("account", "language-and-tools"),
      },
    ],
  },
]

/** The entries a topic shows, in its order. */
export const topicEntries = (topic: SettingsTopic) => topic.sections.flatMap((section) => section.entries)

const TOPIC_OF = new Map(
  SETTINGS_TOPICS.flatMap((topic) => topicEntries(topic).map((entry) => [entry.key, topic] as const)),
)

const LISTED = new Set(TOPIC_OF.keys())

/** Whether a topic lists the setting or panel itself, rather than showing it inside another. */
export const isTopicEntry = (key: string) => LISTED.has(key)

/** The settings drawn inside a listed one: those the game puts under it that are not listed themselves. */
export function settingsInside(key: string): Setting[] {
  return GAME_MENU.flatMap((tab) =>
    tab.entries.flatMap((entry) =>
      entry.kind !== "panel" && entry.under === key && !LISTED.has(entry.key) ? [entry] : [],
    ),
  )
}

/** The topic that shows a setting or panel, or the one showing the setting it is drawn inside. */
export function topicOf(key: string): SettingsTopic {
  const topic = TOPIC_OF.get(key)
  if (topic) return topic
  const entry = ENTRIES.get(key)
  if (entry && entry.kind !== "panel" && entry.under) return topicOf(entry.under)
  throw new Error(`The setting "${key}" is in no topic`)
}

/** The tab of the game's menu that holds a setting or panel. */
export const menuTabOf = (key: string): SettingsTab => GAME_MENU.find((tab) => tab.entries.some((e) => e.key === key))!

/** A topic's segment in the internal path, as in `/settings/on-screen`. */
export const topicSegment = (key: SettingsTopicKey) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

export const topicBySegment = (segment: string | undefined) =>
  SETTINGS_TOPICS.find((topic) => topicSegment(topic.key) === segment)

/** The internal path of the settings page, or of one of its topics. */
export const settingsPath = (topic?: SettingsTopicKey) => (topic ? `/settings/${topicSegment(topic)}` : "/settings")

/** The internal address of one setting or panel: its topic's path with its anchor. */
export const settingAddress = (key: string) => `${settingsPath(topicOf(key).key)}#${key}`
