import { GAME_MENU } from "./settings-catalog.ts"
import type { Setting, SettingsEntry, SettingsTab, Words } from "./settings-types.ts"

/**
 * The page's own tabs: the settings gathered by what the player wants to change, wherever the game's menu keeps them
 * (owner, 23/12/2026: the game's tabs split related settings apart). Each setting still says where it is in the game.
 */
export type SettingsTopicKey = "aim" | "camera" | "screen" | "talk" | "pictureSound" | "network" | "account"

export interface SettingsTopicSection {
  /** The section's heading; a topic with one section needs none. */
  name?: Words
  entries: readonly SettingsEntry[]
}

export interface SettingsTopic {
  key: SettingsTopicKey
  name: Words
  /** What the topic covers, in one short line. */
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
    key: "aim",
    name: ["Nhắm và chiêu", "Aim and skills"],
    blurb: ["Chọn mục tiêu, tung và hủy chiêu", "Picking targets, casting and cancelling"],
    sections: [
      {
        name: ["Chọn mục tiêu", "Picking a target"],
        entries: pick(
          "attack-mode",
          "auto-target",
          "precise-attack",
          "target-marker",
          "target-select",
          "skill-portraits",
          "chase-while-moving",
          "target-stats",
        ),
      },
      {
        name: ["Tung và hủy chiêu", "Casting and cancelling"],
        entries: pick(
          "cast-mode",
          "aim-anchor",
          "aim-sensitivity",
          "cancel-skill",
          "flicker-direction",
          "collision-hint",
          "cooldown-decimals",
          "skill-button-text",
          "skill-text-in-battle",
          "button-effects",
        ),
      },
    ],
  },
  {
    key: "camera",
    name: ["Camera", "Camera"],
    blurb: [
      "Tầm nhìn, góc quay và khung trên bản đồ nhỏ",
      "How far you see, what the camera follows, the minimap frame",
    ],
    sections: [{ entries: pick("camera", "camera-angle", "camera-follow-aim", "camera-frame", "enemy-edge") }],
  },
  {
    key: "screen",
    name: ["Màn hình trận", "Battle screen"],
    blurb: [
      "Chỗ đặt nút, shop, bản đồ nhỏ và những gì hiện lên",
      "Where buttons, shop and minimap sit, and what shows",
    ],
    sections: [
      {
        name: ["Chỗ đặt", "Where things sit"],
        entries: pick("button-layout", "joystick", "item-panel-side", "shop-side", "minimap-zoom-side"),
      },
      {
        name: ["Hiện trên màn hình", "What the screen shows"],
        entries: pick(
          "health-bar-colors",
          "fps-counter",
          "notice-effects",
          "item-descriptions",
          "hero-info",
          "power-rating",
          "highlight",
          "beginner-tips",
          "close-guide",
        ),
      },
    ],
  },
  {
    key: "talk",
    name: ["Ping và chat", "Pings and chat"],
    blurb: ["Báo hiệu, chat lẹ và lời qua lại với đồng đội", "Signals, quick chat and words with your team"],
    sections: [
      {
        name: ["Ping", "Pings"],
        entries: pick("minimap-ping", "tap-to-ping", "limit-pings"),
      },
      {
        name: ["Chat và tương tác", "Chat and gestures"],
        entries: pick(
          "quick-chat",
          "chat",
          "chat-ban-button",
          "quick-reply",
          "microphone",
          "like",
          "apologize",
          "answer-apology",
          "auto-decline-surrender",
        ),
      },
    ],
  },
  {
    key: "pictureSound",
    name: ["Hình ảnh và âm thanh", "Picture and sound"],
    blurb: ["Đồ họa, độ sáng, hiệu ứng và tiếng", "Graphics, brightness, effects and sound"],
    sections: [
      {
        name: ["Hình ảnh", "Picture"],
        entries: pick(
          "graphics-mode",
          "picture-quality",
          "brightness",
          "outline",
          "fog",
          "chase-indicator",
          "guardian-effect",
        ),
      },
      {
        name: ["Âm thanh", "Sound"],
        entries: pick("music", "sound-effects", "vibration"),
      },
    ],
  },
  {
    key: "network",
    name: ["Mạng", "Network"],
    blurb: ["Tối ưu mạng và đo độ trễ", "Network boosts and latency"],
    sections: [{ entries: pick("data-saver", "network-boost", "wifi-and-4g", "network-check") }],
  },
  {
    key: "account",
    name: ["Tài khoản và riêng tư", "Account and privacy"],
    blurb: ["Tài khoản, ngôn ngữ, ai được mời và thấy bạn", "Account, language, who can invite and see you"],
    sections: [
      {
        name: ["Tài khoản", "Account"],
        entries: pick("account", "language-and-tools"),
      },
      {
        name: ["Mời và lập đội", "Invites and teams"],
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
        name: ["Hồ sơ", "Profile"],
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

/** A topic's segment in the internal path, as in `/settings/picture-sound`. */
export const topicSegment = (key: SettingsTopicKey) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

export const topicBySegment = (segment: string | undefined) =>
  SETTINGS_TOPICS.find((topic) => topicSegment(topic.key) === segment)

/** The internal path of the settings page, or of one of its topics. */
export const settingsPath = (topic?: SettingsTopicKey) => (topic ? `/settings/${topicSegment(topic)}` : "/settings")

/** The internal address of one setting or panel: its topic's path with its anchor. */
export const settingAddress = (key: string) => `${settingsPath(topicOf(key).key)}#${key}`
