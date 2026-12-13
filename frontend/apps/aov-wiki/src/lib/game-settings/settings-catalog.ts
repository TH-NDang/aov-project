import type {
  GameHint,
  Setting,
  SettingOption,
  SettingPicture,
  SettingsTab,
  SettingsTabKey,
  ToggleSetting,
  Words,
} from "./settings-types.ts"

/*
 * The Settings menu of the VN game, read from the owner's screenshots of 13/12/2026, tab by tab in the game's order.
 * Names, options and the "?" cards are as the game writes them; `explain` and `tip` are the Wiki's own words, written
 * only where what the setting does is certain.
 *
 * Every setting has a number `n` for shared setup codes: never change or reuse one, and add options only at the end of
 * a list, since a code stores the place of the option picked. The next free number is 97.
 */

/** The two values of a toggle, in the order a setup code stores them. */
export const TOGGLE_OPTIONS: readonly SettingOption[] = [{ label: ["Tắt", "Off"] }, { label: ["Bật", "On"] }]

/** A plain on/off setting, which the game writes Off/On. */
function toggle(
  n: number,
  key: string,
  name: Words,
  more: Partial<Omit<ToggleSetting, "n" | "key" | "name" | "kind">> = {},
): ToggleSetting {
  return { n, key, name, kind: "toggle", ...more }
}

const picture = (art: string, alt: Words, more: Partial<SettingPicture> = {}): SettingPicture => ({ art, alt, ...more })

const hint = (lines: readonly Words[], title?: Words): GameHint => ({ title, lines })

const graphics: SettingsTab = {
  key: "graphics",
  name: ["Đồ họa", "Graphics"],
  blurb: ["Độ nét, hiệu ứng và FPS", "Sharpness, effects and frame rate"],
  entries: [
    {
      n: 1,
      key: "graphics-mode",
      name: ["Chế độ hình ảnh", "Graphics mode"],
      kind: "choice",
      options: [
        {
          label: ["Ưu tiên độ mượt", "Smoothness first"],
          note: ["Mượt, tiết kiệm pin", "Smooth, saves battery"],
          picture: picture("graphics-smooth-scene", ["Bản đồ ở chế độ ưu tiên độ mượt", "The map in smoothness mode"]),
        },
        {
          label: ["Ưu tiên chất lượng", "Quality first"],
          note: ["Đồ họa cao, hao pin", "Rich graphics, uses more battery"],
          picture: picture("graphics-quality-scene", ["Bản đồ ở chế độ ưu tiên chất lượng", "The map in quality mode"]),
        },
        { label: ["Tùy chỉnh", "Custom"] },
      ],
      hint: hint(
        [
          ["Ưu tiên mượt mà: Đảm bảo trải nghiệm game mượt mà.", "Smoothness first: keeps the game running smoothly."],
          ["Ưu tiên cấu hình: Cung cấp chất lượng hình ảnh cao hơn.", "Quality first: gives sharper pictures."],
          [
            "Tùy chỉnh: Điều chỉnh cài đặt cấu hình. Tăng chất lượng hình ảnh có thể ảnh hưởng độ mượt và khiến thiết bị tỏa nhiệt, yêu cầu thiết bị có hiệu năng đủ mạnh.",
            "Custom: set each part yourself. Higher quality can cost smoothness and heat the device, so it needs a strong one.",
          ],
        ],
        ["Giới thiệu chi tiết chế độ hình ảnh", "About the graphics modes"],
      ),
      explain: [
        "Hai chế độ có sẵn tự đặt bốn thanh bên dưới. Chọn Tùy chỉnh để kéo từng thanh; dấu 👍 trên thanh là mức game gợi ý cho máy của bạn.",
        "The two presets set the four sliders below. Pick Custom to move each one; the 👍 on a slider is the level the game suggests for your device.",
      ],
      pictures: [
        picture("graphics-smooth", ["Hiệu ứng chiêu ở chế độ ưu tiên độ mượt", "A skill effect in smoothness mode"], {
          caption: ["Ưu tiên độ mượt", "Smoothness first"],
        }),
        picture("graphics-quality", ["Hiệu ứng chiêu ở chế độ ưu tiên chất lượng", "A skill effect in quality mode"], {
          caption: ["Ưu tiên chất lượng", "Quality first"],
        }),
      ],
    },
    {
      n: 2,
      key: "picture-quality",
      name: ["Chất lượng hình ảnh", "Picture quality"],
      under: "graphics-mode",
      kind: "scale",
      options: [
        { label: ["Mượt", "Smooth"] },
        { label: ["Tầm Trung", "Medium"] },
        { label: ["Cao", "High"] },
        { label: ["Siêu cao", "Very high"] },
        { label: ["Tối cao", "Ultra"] },
      ],
      explain: ["Độ nét của cả màn hình trận đấu.", "How sharp the whole battle screen is drawn."],
    },
    {
      n: 3,
      key: "detail-quality",
      name: ["Chất lượng chi tiết", "Detail quality"],
      under: "graphics-mode",
      kind: "scale",
      options: [{ label: ["Mượt", "Smooth"] }, { label: ["Cao", "High"] }, { label: ["Tối cao", "Ultra"] }],
    },
    {
      n: 4,
      key: "frame-rate",
      name: ["FPS", "Frame rate (FPS)"],
      under: "graphics-mode",
      kind: "scale",
      options: [
        { label: ["Tiết kiệm pin", "Battery saver"] },
        { label: ["Tầm Trung", "Medium"] },
        { label: ["Cao", "High"] },
      ],
      explain: [
        "Số khung hình mỗi giây: càng cao chuyển động càng mượt, máy càng nóng và tốn pin.",
        "Frames per second: the higher, the smoother the motion, and the warmer the device and the faster the battery drains.",
      ],
    },
    {
      n: 5,
      key: "hd-resolution",
      name: ["Độ phân giải HD", "HD resolution"],
      under: "graphics-mode",
      kind: "scale",
      options: [{ label: ["Mượt", "Smooth"] }, { label: ["Cao", "High"] }, { label: ["Tối cao", "Ultra"] }],
      hintUnread: true,
    },
  ],
}

const controls: SettingsTab = {
  key: "controls",
  name: ["Điều khiển", "Controls"],
  blurb: ["Nhắm chiêu, chọn mục tiêu, camera", "Aiming, targeting and camera"],
  entries: [
    {
      n: 6,
      key: "precise-attack",
      name: ["Đánh thường chính xác", "Precise basic attack"],
      kind: "choice",
      options: [{ label: ["Mở", "On"] }, { label: ["Đóng", "Off"] }],
      hint: hint([
        ["Kéo nút đánh thường để chọn mục tiêu chính xác", "Drag the attack button to pick the exact target"],
      ]),
      tip: [
        "Hợp với tướng cần chọn đúng mục tiêu bằng đánh thường, như Veera, Ngộ Không, Butterfly.",
        "Helps heroes that need their basic attack on the right target, such as Veera, Wukong and Butterfly.",
      ],
      pictures: [
        picture("precise-attack", ["Kéo nút đánh thường về một tướng địch", "Dragging the attack button to an enemy"]),
      ],
    },
    {
      n: 7,
      key: "aim-sensitivity",
      name: ["Độ nhạy xoay chiêu", "Aiming sensitivity"],
      kind: "level",
      low: ["Chậm", "Slow"],
      high: ["Cao", "High"],
      explain: [
        "Hướng chiêu xoay nhanh hay chậm theo ngón tay khi bạn kéo nút chiêu.",
        "How fast the aim turns with your finger as you drag a skill button.",
      ],
    },
    {
      n: 8,
      key: "camera",
      name: ["Camera", "Camera"],
      kind: "scale",
      options: [{ label: ["Tắt", "Off"] }, { label: ["Giữ", "Hold"] }, { label: ["Trượt", "Slide"] }],
    },
    {
      n: 9,
      key: "camera-speed",
      name: ["Tốc độ camera", "Camera speed"],
      under: "camera",
      kind: "level",
      low: ["Thấp", "Low"],
      high: ["Cao", "High"],
    },
    {
      n: 10,
      key: "attack-mode",
      name: ["Chế độ công chỉ định", "Attack buttons"],
      kind: "choice",
      options: [
        {
          label: ["Tự đánh", "Auto attack"],
          isDefault: true,
          picture: picture("attack-mode-auto", ["Chỉ có nút đánh thường", "Only the attack button"], { shape: "tall" }),
        },
        {
          label: ["Ăn lính + Đẩy trụ", "Minions + towers"],
          picture: picture(
            "attack-mode-minion-tower",
            ["Thêm nút đánh lính và nút đánh trụ", "Extra minion and tower buttons"],
            {
              shape: "tall",
            },
          ),
        },
        {
          label: ["Tự chọn mục tiêu", "Pick the target"],
          picture: picture(
            "attack-mode-pick",
            ["Thêm nút đánh lính và nút đánh tướng", "Extra minion and hero buttons"],
            {
              shape: "tall",
            },
          ),
        },
      ],
      explain: [
        "Ăn lính + Đẩy trụ thêm hai nút nhỏ cạnh nút đánh thường: một nút chỉ đánh lính, một nút chỉ đánh trụ. Tự chọn mục tiêu thêm nút đánh lính và nút đánh tướng.",
        "Minions + towers adds two small buttons by the attack button: one hits only minions, one only towers. Pick the target adds a minion button and a hero button.",
      ],
    },
    {
      n: 11,
      key: "cancel-skill",
      name: ["Hủy chiêu", "Cancel a skill"],
      kind: "choice",
      options: [
        {
          label: ["Chọn vùng", "Cancel area"],
          picture: picture("cancel-area", ["Kéo chiêu vào nút X để hủy", "Dragging the skill onto the X to cancel"], {
            shape: "tall",
          }),
        },
        {
          label: ["Chọn cự ly", "Cancel distance"],
          picture: picture(
            "cancel-distance",
            ["Kéo chiêu ra quá vạch cung để hủy", "Dragging the skill past the arc to cancel"],
            {
              shape: "tall",
            },
          ),
        },
      ],
      explain: [
        "Chọn vùng: kéo chiêu vào nút X phía trên để hủy. Chọn cự ly: kéo ngón tay ra xa quá vạch cung để hủy.",
        "Cancel area: drag the skill onto the X above to cancel it. Cancel distance: drag your finger out past the arc.",
      ],
    },
    {
      n: 12,
      key: "target-marker",
      name: ["Hiển thị mục tiêu chỉ định", "Target marker"],
      kind: "choice",
      options: [
        { label: ["Ẩn biểu tượng chỉ định", "Hide the marker"] },
        { label: ["Hiện biểu tượng chỉ định", "Show the marker"] },
      ],
      hintUnread: true,
    },
    {
      n: 13,
      key: "target-select",
      name: ["Cách chọn mục tiêu", "Choosing a target"],
      kind: "choice",
      options: [
        {
          label: ["Chọn theo hình địch", "Tap the enemy portrait"],
          hint: ["Ấn vào hoạt họa của tướng địch để công kích", "Tap an enemy hero's portrait to attack it"],
          picture: picture("target-tap-hero", [
            "Ảnh tướng địch hiện cạnh nút đánh",
            "Enemy portraits beside the attack button",
          ]),
        },
        {
          label: ["Vòng tròn khóa mục tiêu", "Lock-on ring"],
          hint: [
            "Kéo nút định vị thả vào tướng địch để khóa mục tiêu cần tấn công",
            "Drag the targeting button onto an enemy hero to lock it as your target",
          ],
          picture: picture("target-lock-ring", [
            "Vòng khóa mục tiêu quanh tướng địch",
            "The lock-on ring around an enemy",
          ]),
        },
        { label: ["Chọn theo mặc định", "Default"] },
      ],
    },
    {
      n: 14,
      key: "flicker-direction",
      name: ["Hướng tốc biến mặc định", "Flicker direction"],
      kind: "choice",
      options: [
        {
          label: ["Bám theo hướng chạy", "Where you move"],
          hint: ["Tốc biến theo hướng của cụm điều khiển di chuyển.", "Flicker goes the way the move stick points."],
        },
        {
          label: ["Bám theo hướng chiêu", "Where you face"],
          hint: ["Tốc biến theo phía mặt tướng đang hướng về.", "Flicker goes the way the hero faces."],
        },
        {
          label: ["Tự động tìm địch", "Toward the enemy"],
          hint: [
            "Thoáng chốc sau khi dùng chiêu, Tốc biến sẽ tự động khóa mục tiêu. Phù hợp với thao tác “Chiêu trước Tốc biến sau”",
            "Right after a skill, Flicker locks on its target. Made for casting first and flickering after.",
          ],
        },
      ],
    },
    {
      n: 15,
      key: "auto-target",
      name: ["Phương pháp lựa chọn mục tiêu", "Auto targeting"],
      kind: "choice",
      options: [
        { label: ["% máu thấp nhất", "Lowest health %"], isDefault: true },
        { label: ["Máu thấp nhất", "Lowest health"] },
        { label: ["Gần nhất", "Closest"] },
      ],
      explain: [
        "Đánh thường và chiêu tự nhắm ưu tiên ai khi có nhiều mục tiêu trong tầm.",
        "Whom basic attacks and auto-aimed skills go for when several targets are in range.",
      ],
      tip: [
        "% máu thấp nhất có thể nhắm vào đỡ đòn còn nhiều máu; Máu thấp nhất dễ kết liễu hơn.",
        "Lowest health % may go for a tank with lots of health left; Lowest health finishes kills more easily.",
      ],
    },
    {
      n: 16,
      key: "cast-mode",
      name: ["Phương pháp tung chiêu", "Casting"],
      kind: "choice",
      options: [
        { label: ["Hỗ trợ xoay chiêu", "Aim assist"], isDefault: true },
        { label: ["Tung chiêu tự nhắm", "Auto aim"], note: ["Tân thủ", "For new players"] },
      ],
    },
    {
      n: 17,
      key: "aim-anchor",
      name: ["Vị trí xoay chiêu", "Aim anchor"],
      under: "cast-mode",
      kind: "choice",
      options: [
        { label: ["Định vị thủ công", "Manual"], isDefault: true },
        { label: ["Định vị ngón tay", "Finger"], note: ["Lướt ngón tay", "Swipe"] },
      ],
    },
    {
      n: 18,
      key: "minimap-ping",
      name: ["Cách ping nhanh trên bản đồ", "Quick ping on the minimap"],
      kind: "choice",
      options: [{ label: ["Ấn gửi", "Tap to send"] }, { label: ["Ấn lâu gửi", "Hold to send"] }],
    },
    {
      n: 19,
      key: "chase-while-moving",
      name: ["Ưu tiên công kích địch khi di chuyển", "Chase while moving"],
      kind: "choice",
      options: [{ label: ["Mở", "On"], isDefault: true }, { label: ["Đóng", "Off"] }],
      hint: hint([
        [
          "Khi chọn mở, tướng sẽ tự động đuổi theo truy kích mục tiêu ngoài tầm đánh.",
          "On: your hero chases targets outside its attack range.",
        ],
        [
          "Khi chọn đóng, tướng sẽ không tự động đuổi theo mục tiêu ngoài tầm đánh",
          "Off: your hero does not chase targets outside its attack range.",
        ],
      ]),
      tip: [
        "Nhiều người chọn Đóng để lúc rút lui tướng không quay lại đuổi địch.",
        "Many players turn it off so the hero does not turn back after an enemy while retreating.",
      ],
    },
    {
      n: 20,
      key: "joystick",
      name: ["Lệnh di chuyển", "Move stick"],
      kind: "choice",
      options: [
        { label: ["Đi theo", "Follows"], isDefault: true },
        { label: ["Không theo", "Stays"], note: ["Cố định", "Fixed"] },
      ],
    },
    {
      n: 21,
      key: "camera-follow-aim",
      name: ["Góc quay theo định vị", "Camera follows aim"],
      kind: "choice",
      options: [
        { label: ["Không đi theo", "Does not follow"], isDefault: true },
        { label: ["Đi theo chỉ dẫn", "Follows the aim"] },
      ],
    },
    toggle(22, "auto-decline-surrender", ["Tự động từ chối đầu hàng", "Decline surrender votes"], { hintUnread: true }),
    toggle(23, "collision-hint", ["Chú ý va chạm", "Collision hint"], {
      hint: hint(
        [["Bật tính năng chú ý va chạm để hiển thị điểm rơi thực tế", "Turn it on to see where a dash really lands"]],
        ["Chú ý di chuyển va chạm", "Collision when moving"],
      ),
      pictures: [
        picture("collision-1", ["Điểm rơi khi lướt vào tường", "Where a dash into a wall lands"]),
        picture("collision-2", ["Điểm rơi thực tế được vẽ ra", "The real landing point drawn"]),
      ],
    }),
  ],
}

const interfaceTab: SettingsTab = {
  key: "interface",
  name: ["Giao diện", "Interface"],
  blurb: ["Nút, bản đồ nhỏ, shop và những gì hiện trên màn hình", "Buttons, minimap, shop and what the screen shows"],
  entries: [
    {
      kind: "panel",
      key: "button-layout",
      name: ["Tự thiết lập nút", "Button layout"],
      lines: [
        [
          "Nút Tùy chỉnh mở màn hình kéo, phóng to thu nhỏ từng nút trong trận.",
          "Its Customize button opens a screen to move and resize each battle button.",
        ],
      ],
      pictures: [picture("button-layout", ["Màn hình tự thiết lập nút", "The button layout screen"])],
    },
    {
      n: 24,
      key: "item-panel-side",
      name: ["Hiển thị trang bị", "Item panel"],
      kind: "choice",
      options: [
        { label: ["Trái", "Left"], isDefault: true },
        { label: ["Phải", "Right"], note: ["Không hiển thị đề cử", "No suggested items"] },
      ],
    },
    {
      n: 25,
      key: "minimap-zoom-side",
      name: ["Phóng to vị trí bản đồ nhỏ", "Enlarged minimap"],
      kind: "choice",
      options: [
        { label: ["Hiện bên trái", "On the left"], isDefault: true },
        { label: ["Hiện bên phải", "On the right"] },
      ],
    },
    {
      n: 26,
      key: "shop-side",
      name: ["Vị trí shop", "Shop button"],
      kind: "choice",
      options: [{ label: ["Trái", "Left"] }, { label: ["Phải", "Right"] }],
    },
    {
      n: 27,
      key: "minimap-colors",
      name: ["Màu", "Minimap colours"],
      kind: "choice",
      options: [
        { label: ["Hiển thị hai phe", "Both teams"], isDefault: true },
        { label: ["Bãi quái", "Jungle camps"] },
      ],
    },
    toggle(28, "item-descriptions", ["Ẩn/Hiện mô tả trang bị", "Item descriptions"]),
    toggle(29, "target-stats", ["Thông số mục tiêu", "Target stats"], {
      hint: hint([["Có thể thiết lập hiện/tắt thông tin mục tiêu", "Shows or hides the target's information"]]),
      pictures: [picture("target-stats", ["Bảng thông số của mục tiêu", "The target's stats panel"])],
    }),
    toggle(30, "camera-frame", ["Khung camera", "Camera frame"]),
    toggle(31, "chat", ["Trò chuyện", "Chat"]),
    toggle(32, "chat-ban-button", ["Đóng mở cấm chat", "Mute chat button"]),
    toggle(33, "minimap-avatar", ["Avatar mẫu", "Your face on the minimap"], {
      hint: hint([["Vị trí của bạn, nhìn bản đồ nhỏ là thấy ngay", "Your position, seen at a glance on the minimap"]]),
      pictures: [picture("minimap-avatar", ["Ảnh tướng của bạn trên bản đồ nhỏ", "Your hero's face on the minimap"])],
    }),
    toggle(34, "cooldown-decimals", ["Thời gian hồi số thập phân", "Cooldown decimals"], {
      explain: ["Hồi chiêu dưới vài giây hiện thêm số lẻ, như 1.5.", "Short cooldowns show a decimal, such as 1.5."],
    }),
    toggle(35, "skill-portraits", ["Hiển thị ảnh tướng tung chiêu", "Portraits for skills"], {
      hint: hint(
        [
          [
            "Kéo chiêu vào mặt tướng địch mà hệ thống gợi ý để khóa trước mục tiêu cần tấn công",
            "Drag a skill onto the enemy face the game suggests to lock that target first",
          ],
        ],
        ["Chiêu thức chuẩn xác khi chọn ảnh tướng địch", "Precise skills with enemy portraits"],
      ),
      pictures: [
        picture("skill-portraits", ["Ảnh tướng địch hiện quanh nút chiêu", "Enemy faces around a skill button"]),
      ],
    }),
    toggle(36, "hero-info", ["Xem thông tin Tướng", "Hero info"]),
    toggle(37, "power-rating", ["Chiến lực", "Power rating"]),
    toggle(38, "like", ["Like trong trận", "Likes in battle"]),
    toggle(39, "apologize", ["Nhận lỗi trong trận", "Apologise in battle"]),
    toggle(40, "answer-apology", ["Đáp lỗi trong trận", "Answer an apology"]),
    toggle(41, "quick-reply", ["Trả lời nhanh", "Quick replies"]),
    toggle(42, "enemy-edge", ["Vị trí tướng địch rìa màn hình", "Enemies at the screen edge"]),
    toggle(43, "fps-counter", ["FPS", "FPS counter"], {
      explain: ["Hiện số khung hình mỗi giây ở góc màn hình.", "Shows the frames per second in a corner."],
    }),
    toggle(44, "close-guide", ["Đóng hướng dẫn", "Hide guides"]),
    toggle(45, "skill-text-in-battle", ["Miêu tả chiêu trong trận", "Skill text in battle"]),
    toggle(46, "highlight", ["HighLight", "Highlight"]),
    toggle(47, "skill-button-text", ["Miêu tả nút chiêu", "Skill button labels"]),
    toggle(48, "button-effects", ["Hiệu ứng nút bấm", "Button effects"]),
  ],
}

const display: SettingsTab = {
  key: "display",
  name: ["Thiết lập", "Display"],
  blurb: ["Góc camera, độ sáng, viền và ping", "Camera angle, brightness, outlines and pings"],
  entries: [
    {
      n: 49,
      key: "camera-angle",
      name: ["Góc Camera", "Camera angle"],
      kind: "choice",
      options: [
        { label: ["Gần", "Near"], picture: picture("camera-near", ["Góc camera gần", "Near camera"]) },
        { label: ["Xa", "Far"], picture: picture("camera-far", ["Góc camera xa", "Far camera"]) },
      ],
      explain: ["Xa thấy được nhiều bản đồ hơn quanh tướng.", "Far shows more of the map around your hero."],
    },
    {
      n: 50,
      key: "brightness",
      name: ["Độ sáng", "Brightness"],
      kind: "scale",
      options: [
        { label: ["Tối", "Dark"] },
        { label: ["2 - Tối", "2 - Dark"] },
        { label: ["Đề cử 3", "3 - Suggested"], isDefault: true },
        { label: ["4 - Sáng", "4 - Bright"] },
        { label: ["Sáng", "Bright"] },
      ],
      hintUnread: true,
    },
    toggle(51, "outline", ["Viền", "Outline"]),
    toggle(52, "chase-indicator", ["Bật/tắt chỉ báo truy kích", "Chase indicator"]),
    toggle(53, "guardian-effect", ["Hiện hiệu ứng Vệ thần không?", "Guardian effect"]),
    toggle(54, "notice-effects", ["Dùng hiệu ứng thông báo", "Notice effects"], { hintUnread: true }),
    toggle(55, "limit-pings", ["Hạn chế ping nhanh", "Limit quick pings"], { hintUnread: true }),
    toggle(56, "fog", ["Hiệu ứng sương mù", "Fog effect"]),
    toggle(57, "tap-to-ping", ["Ấn để gửi ping nhanh", "Tap to ping"], { hintUnread: true }),
  ],
}

const TEAM: Words = ["Đội ngũ", "Teams"]
const RECORDS: Words = ["Tư liệu", "Profile"]
const SOCIAL: Words = ["Tương tác", "Interaction"]
const OTHER: Words = ["Khác", "Other"]
const SUGGEST_FRIENDS: Words = ["Đề cử bạn bè", "Friend suggestions"]
const SUGGESTED_TO: Words = ["Bạn đề cử", "Suggest me to others"]

const privacy: SettingsTab = {
  key: "privacy",
  name: ["Ẩn", "Privacy"],
  blurb: ["Ai được mời, xem và tìm thấy bạn", "Who can invite, see and find you"],
  entries: [
    toggle(58, "team-invites", ["Mở mời đội", "Team invites"], { group: TEAM }),
    toggle(59, "invite-to-team", ["Mời nhập đội", "Invite to team"], { under: "team-invites", hintUnread: true }),
    toggle(60, "recent-teammates", ["Đánh cùng gần đây", "Played with recently"], {
      under: "team-invites",
      hintUnread: true,
    }),
    toggle(61, "match-requests", ["Hẹn đấu", "Match requests"]),
    toggle(62, "join", ["Gia nhập", "Join"], { hintUnread: true }),
    toggle(63, "outside-invite-popup", ["Hiện cửa sổ khi nhận lời mời ngoài phòng", "Invite pop-up outside a room"]),
    toggle(64, "team-suggestions", ["Đề cử người để lập đội", "Teammate suggestions"]),
    toggle(65, "recent-heroes", ["Tướng dùng gần đây", "Recently played heroes"], { hintUnread: true }),
    toggle(66, "private-chat", ["Đóng mở chat riêng", "Private chat"]),
    toggle(67, "offline-invites", ["Nhận thông báo mời khi offline", "Invites while offline"], { hintUnread: true }),
    toggle(68, "match-history", ["Lịch sử chiến tích", "Match history"], { group: RECORDS, hintUnread: true }),
    toggle(69, "favourite-heroes", ["Tướng hay dùng", "Most played heroes"]),
    toggle(70, "match-data", ["Hiện dữ liệu trận", "Match data"]),
    toggle(71, "power-board", ["Vào sẽ hiện BXH lực chiến cá nhân", "Power ranking on entry"]),
    toggle(72, "intimacy", ["Độ thân mật", "Intimacy"], { group: SOCIAL }),
    toggle(73, "close-friends-online", ["Bạn thân online", "Close friends online"]),
    toggle(74, "tell-friends-online", ["Gửi đến bạn bè online", "Tell friends I am online"]),
    toggle(75, "soulmate-online", ["Nhắc bạn tri kỷ online (offline)", "Soulmate online alerts (offline)"], {
      hintUnread: true,
    }),
    toggle(76, "friends-back-online", ["Thông báo bạn bè trở lại online (offline)", "Friends back online (offline)"], {
      hintUnread: true,
    }),
    toggle(77, "auto-share", ["Tự chia sẻ", "Auto share"], { group: OTHER, hintUnread: true }),
    toggle(78, "allow-forwarding", ["Cho phép chuyển tiếp", "Allow forwarding"], { hintUnread: true }),
    toggle(79, "visitors", ["Hiện khách", "Show visitors"]),
    toggle(80, "suggest-friends", ["Đề cử bạn bè", "Friend suggestions"], { group: SUGGEST_FRIENDS }),
    toggle(81, "suggest-school", ["Đề cử trường", "Same school"], { under: "suggest-friends", hintUnread: true }),
    toggle(82, "suggest-city", ["Đề cử cùng thành phố", "Same city"], { under: "suggest-friends", hintUnread: true }),
    toggle(83, "suggest-best", ["Đề cử tốt nhất", "Best matches"], { under: "suggest-friends", hintUnread: true }),
    toggle(84, "suggested-to", ["Bạn đề cử", "Suggest me"], { group: SUGGESTED_TO }),
    toggle(85, "suggested-school", ["Đề cử trường", "Same school"], { under: "suggested-to", hintUnread: true }),
    toggle(86, "suggested-city", ["Đề cử cùng thành phố", "Same city"], { under: "suggested-to", hintUnread: true }),
    toggle(87, "suggested-best", ["Đề cử tốt nhất", "Best matches"], { under: "suggested-to", hintUnread: true }),
  ],
}

const sound: SettingsTab = {
  key: "sound",
  name: ["SFX", "Sound"],
  blurb: ["Rung, nhạc, hiệu ứng âm thanh, mic", "Vibration, music, sound effects, mic"],
  entries: [
    toggle(88, "vibration", ["Rung", "Vibration"]),
    toggle(89, "music", ["Âm thanh", "Music"]),
    {
      n: 90,
      key: "music-volume",
      name: ["Âm lượng", "Volume"],
      under: "music",
      kind: "level",
      low: ["0", "0"],
      high: ["Tối đa", "Max"],
    },
    toggle(91, "sound-effects", ["Hiệu ứng âm thanh", "Sound effects"]),
    {
      n: 92,
      key: "effects-volume",
      name: ["Âm lượng", "Volume"],
      under: "sound-effects",
      kind: "level",
      low: ["0", "0"],
      high: ["Tối đa", "Max"],
    },
    toggle(93, "microphone", ["Bật/Tắt mic", "Microphone"]),
  ],
}

const quickChat: SettingsTab = {
  key: "quickChat",
  name: ["Chat lẹ", "Quick chat"],
  blurb: ["Sáu câu ping nhanh mang vào trận", "The six quick messages you take into battle"],
  entries: [
    {
      kind: "panel",
      key: "quick-chat",
      name: ["Chat lẹ", "Quick chat"],
      view: "quickChat",
      lines: [
        [
          "Chọn tối đa 6 câu trong các nhóm Cố thủ, Tiến công, Trao đổi; Mặc định trả lại bộ câu ban đầu.",
          "Pick up to 6 lines from the Defend, Attack and Talk groups; Default brings back the starting set.",
        ],
      ],
      pictures: [picture("quick-chat-wheel", ["Vòng chat lẹ trong trận", "The quick chat wheel in battle"])],
    },
  ],
}

const network: SettingsTab = {
  key: "network",
  name: ["Mạng", "Network"],
  blurb: ["Tối ưu mạng và dùng cùng lúc WIFI với 4G", "Network boosts and Wi-Fi with 4G together"],
  entries: [
    toggle(94, "data-saver", ["Tối ưu dữ liệu", "Data optimisation"], {
      hint: hint([
        [
          "Bật tối ưu mạng sẽ giúp giảm độ trễ và tránh bị mất kết nối",
          "Network optimisation lowers latency and helps avoid disconnects",
        ],
      ]),
    }),
    toggle(95, "network-boost", ["Tối ưu mạng", "Network optimisation"], {
      hint: hint([
        [
          "Bật tối ưu hóa lưu lượng có thể giảm hao lượng dữ liệu trong trận đấu",
          "Data optimisation can lower the data a battle uses",
        ],
      ]),
      explain: [
        "Hai dòng giải thích của game cho Tối ưu dữ liệu và Tối ưu mạng có vẻ bị đặt ngược nhau.",
        "The game's lines for these two settings look swapped.",
      ],
    }),
    toggle(96, "wifi-and-4g", ["Chế độ WIFI + 3G/4G", "Wi-Fi + 3G/4G"], {
      pictures: [
        picture("wifi-4g", ["Wifi và 4G cùng mở", "Wi-Fi and 4G on together"], {
          caption: [
            "Cùng mở Wifi và 4G sẽ giúp ổn định mạng hơn",
            "Wi-Fi and 4G together keep the connection steadier",
          ],
        }),
      ],
    }),
  ],
}

const networkCheck: SettingsTab = {
  key: "networkCheck",
  name: ["Kiểm tra mạng", "Network check"],
  blurb: ["Đo độ trễ mạng và router", "Measures network and router latency"],
  entries: [
    {
      kind: "panel",
      key: "network-check",
      name: ["Kiểm tra mạng", "Network check"],
      view: "networkCheck",
      lines: [
        [
          "Mạng có thể biến động, vui lòng kiểm tra thường xuyên để đảm bảo",
          "The network can change, so check it often to be sure",
        ],
      ],
    },
  ],
}

export const SETTINGS_TABS: readonly SettingsTab[] = [
  graphics,
  controls,
  interfaceTab,
  display,
  privacy,
  sound,
  quickChat,
  network,
  networkCheck,
]

/** Every setting a setup can hold, by number. */
export const SETTINGS_BY_NUMBER: ReadonlyMap<number, Setting> = new Map(
  SETTINGS_TABS.flatMap((tab) => tab.entries.flatMap((entry) => (entry.kind === "panel" ? [] : [[entry.n, entry]]))),
)

/** The tab a setting is on. */
export const tabOfSetting = (setting: Setting) =>
  SETTINGS_TABS.find((tab) => tab.entries.some((entry) => entry === setting))!

/** A tab's segment in the internal path, as in `/settings/quick-chat`. */
export const tabSegment = (key: SettingsTabKey) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

export const tabBySegment = (segment: string | undefined) =>
  SETTINGS_TABS.find((tab) => tabSegment(tab.key) === segment)

/** The internal path of the settings page, or of one of its tabs. */
export const settingsPath = (tab?: SettingsTabKey) => (tab ? `/settings/${tabSegment(tab)}` : "/settings")
