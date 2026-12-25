import type { HeroTraitCode } from "@aov/ui/lib/hero-traits"
import type { Words } from "./settings-types.ts"

/*
 * The settings sorted by what the reader needs, not by the game's menu: what almost everyone gains from, what pays
 * off only with some heroes, what depends on the phone and the network, and what is down to habit. A setting that has
 * no line here is shown only on its tab.
 *
 * The suggestions follow what guides agree on: cellphones.com.vn/sforum/cach-cai-dat-lien-quan-2025 and
 * hoanghamobile.com/tin-tuc/cai-dat-lien-quan-2025 (precise basic attack with Veera, Wukong and Butterfly, lowest
 * health first, no chasing while moving) and samurai-gamers.com/arena-of-valor/recommended-settings (camera on and
 * fast, the minion and tower buttons, cancelling by distance, auto aim for new players). The rest is what the game
 * itself writes about the setting.
 */

export type NeedKey = "first" | "heroes" | "device" | "taste"

/** What the Wiki suggests: options by their place in the game's row, a slider's end, or a switch on or off. */
export type SettingPick = { options: readonly number[] } | { end: "low" | "high" } | { on: boolean }

export interface PickCase {
  /** The reader's situation, such as a phone that runs hot. */
  when: Words
  pick: SettingPick
}

/** Who a setting pays off for: in words, with the heroes the Wiki names, or every hero with a trait. */
export interface SettingFit {
  who: Words
  /** Hero codes, for heroes the sources name. */
  heroes?: readonly string[]
  /** A trait of the Wiki's hero pages: every hero tagged with it is listed. */
  trait?: HeroTraitCode
}

export interface SettingAdvice {
  /** The setting's key in the catalog. */
  setting: string
  /** Why, or what changes, in one line. */
  why?: Words
  /** The suggestion for everyone. */
  pick?: SettingPick
  /** One suggestion per situation, instead of one for everyone. */
  cases?: readonly PickCase[]
  fit?: SettingFit
}

export interface SettingNeed {
  key: NeedKey
  name: Words
  /** One short line under the name. */
  lead: Words
  advice: readonly SettingAdvice[]
}

const option = (...places: number[]): SettingPick => ({ options: places })

export const SETTING_NEEDS: readonly SettingNeed[] = [
  {
    key: "first",
    name: ["Nên chỉnh trước", "Set these first"],
    lead: ["Gần như ai cũng lợi khi đổi.", "Worth changing for almost everyone."],
    advice: [
      {
        setting: "attack-mode",
        pick: option(1),
        why: [
          "Có nút riêng cho lính và cho trụ: đẩy trụ không bị kéo sang lính, giữ trụ thì dọn lính trước.",
          "Separate minion and tower buttons: you keep hitting the tower, and clear minions first when defending.",
        ],
      },
      {
        setting: "auto-target",
        pick: option(1),
        why: [
          "% máu thấp nhất dễ dồn chiêu vào đỡ đòn còn nhiều máu; Gần nhất dễ bỏ qua tướng sắp chết.",
          "Lowest HP % can pour skills into a tank with plenty of health left; Closest can skip an enemy about to die.",
        ],
      },
      {
        setting: "chase-while-moving",
        pick: option(1),
        why: [
          "Đang rút mà lỡ bấm đánh, tướng không quay lại đuổi địch.",
          "Press attack while retreating and your hero does not turn back to chase.",
        ],
      },
      {
        setting: "camera",
        pick: option(1, 2),
        why: [
          "Nhìn chỗ khác trên bản đồ mà tướng không phải chạy tới; để Tắt thì chỉ xem được qua bản đồ nhỏ.",
          "Look elsewhere on the map without moving your hero; with it off, only the minimap shows other places.",
        ],
      },
      {
        setting: "camera-speed",
        pick: { end: "high" },
        why: ["Vuốt ngắn là nhìn được xa.", "A short swipe looks far away."],
      },
      {
        setting: "camera-angle",
        pick: option(1),
        why: [
          "Thấy nhiều bản đồ quanh tướng hơn, thấy địch tới sớm hơn.",
          "Shows more of the map around your hero, so enemies show up sooner.",
        ],
      },
    ],
  },
  {
    key: "heroes",
    name: ["Chỉ hợp vài tướng", "For some heroes"],
    lead: ["Bật khi chơi đúng kiểu tướng cần nó.", "Turn these on for the heroes that need them."],
    advice: [
      {
        setting: "precise-attack",
        pick: option(0),
        why: [
          "Kéo nút đánh thường về đúng tướng địch, đòn cường hóa không trúng nhầm lính hay quái.",
          "Drag the attack button onto the enemy you want, so an empowered attack does not land on a minion.",
        ],
        fit: {
          who: ["Tướng đánh thường ngay sau chiêu", "Heroes that basic-attack right after a skill"],
          heroes: ["veera", "wukong", "butterfly"],
        },
      },
      {
        setting: "collision-hint",
        pick: { on: true },
        why: [
          "Vẽ điểm rơi thật khi chiêu lướt chạm tường, biết trước có qua được hay không.",
          "Draws where a dash really lands at a wall, so you know before casting whether it gets across.",
        ],
        fit: { who: ["Tướng có chiêu lướt", "Heroes with a dash"], trait: "DASH" },
      },
      {
        setting: "skill-portraits",
        pick: { on: true },
        why: [
          "Ảnh địch hiện trên nút chiêu trước khi giữ; kéo chiêu vào đó để khóa đúng người trước khi tung.",
          "An enemy's portrait shows on the button before you hold it; drag the skill onto it to lock the right target first.",
        ],
        fit: { who: ["Đã thử, thấy rõ với", "Tried and seen clearly with"], heroes: ["max"] },
      },
      {
        setting: "flicker-direction",
        pick: option(2),
        why: [
          "Tốc biến tự khóa mục tiêu ngay sau chiêu, như game ghi: “Chiêu trước Tốc biến sau”.",
          "Flicker locks on right after a skill; the game made it for casting first and flickering after.",
        ],
        fit: { who: ["Ai hay tung chiêu rồi mới Tốc biến", "Players who cast first and Flicker after"] },
      },
    ],
  },
  {
    key: "device",
    name: ["Theo máy và mạng", "For your phone and network"],
    lead: ["Chọn theo máy và đường mạng đang dùng.", "Pick by the phone and connection you play on."],
    advice: [
      {
        setting: "graphics-mode",
        cases: [
          { when: ["Máy nóng, giật, hao pin", "Phone runs hot, stutters or drains"], pick: option(0) },
          { when: ["Máy mạnh, muốn đẹp", "Strong phone, want it sharp"], pick: option(1) },
        ],
        why: [
          "Game ghi: chất lượng cao hơn có thể giảm độ mượt và làm máy nóng.",
          "The game warns that higher quality can cost smoothness and heat the phone.",
        ],
      },
      {
        setting: "frame-rate",
        cases: [
          { when: ["Cần giữ pin", "Saving battery"], pick: option(0) },
          { when: ["Máy chịu được", "The phone keeps up"], pick: option(2) },
        ],
        why: [
          "FPS cao chuyển động mượt hơn, đổi lại máy nóng và hao pin.",
          "A higher frame rate moves more smoothly, at the cost of heat and battery.",
        ],
      },
      {
        setting: "wifi-and-4g",
        cases: [{ when: ["Wifi chập chờn", "Patchy Wi-Fi"], pick: { on: true } }],
        why: [
          "Game ghi: cùng mở Wifi và 4G giúp mạng ổn định hơn. Trận đấu sẽ dùng thêm dữ liệu 4G.",
          "The game says Wi-Fi and 4G together keep the connection steadier. Battles then use some mobile data.",
        ],
      },
    ],
  },
  {
    key: "taste",
    name: ["Tùy tay bạn", "Down to habit"],
    lead: ["Không có đúng sai: thử trong chế độ huấn luyện.", "No right answer: try them in training mode."],
    advice: [
      { setting: "aim-sensitivity" },
      {
        setting: "cancel-skill",
        why: [
          "Chọn cự ly hủy nhanh hơn và ít hủy nhầm, nhưng cần thời gian quen.",
          "Cancel distance is quicker and cancels by mistake less, but takes getting used to.",
        ],
      },
      {
        setting: "cast-mode",
        why: [
          "Tung chiêu tự nhắm dễ cho người mới nhưng khó trúng địch đang chạy.",
          "Auto aim is easy for new players but struggles to hit moving enemies.",
        ],
      },
      { setting: "aim-anchor" },
      { setting: "target-select" },
      { setting: "joystick" },
      {
        setting: "camera-follow-aim",
        why: [
          "Chỉ thấy khác khi điểm ngắm ra ngoài màn hình, như chiêu cuối của Rouie kéo thẳng xuống.",
          "It only shows when the aim point leaves the screen, as with Rouie's ultimate aimed straight down.",
        ],
      },
      {
        setting: "shop-side",
        why: [
          "Bên phải thì mua đồ bằng ngón cái phải trong lúc vẫn chạy.",
          "On the right, your right thumb buys while your left keeps moving.",
        ],
      },
      { setting: "item-panel-side" },
      { setting: "minimap-zoom-side" },
      {
        setting: "health-bar-colors",
        why: [
          "Game ghi: chỉ đổi màu thanh máu địch trong Đấu sinh tử.",
          "The game says it only recolours enemy health bars in the deathmatch mode.",
        ],
      },
      { setting: "minimap-ping" },
      { setting: "brightness" },
    ],
  },
]

/** The need a setting is shown under, by the setting's key. */
export const needOfSetting = (key: string): SettingNeed | undefined =>
  SETTING_NEEDS.find((need) => need.advice.some((advice) => advice.setting === key))

/** Whether a pick names an option, by its place in the setting's row. */
export const picksOption = (pick: SettingPick | undefined, place: number) =>
  !!pick && "options" in pick && pick.options.includes(place)
