import {
  isSetting,
  type GameHint,
  type Setting,
  type SettingPicture,
  type SettingsTab,
  type SettingsTabKey,
  type ToggleSetting,
  type Words,
} from "./settings-types.ts"

/*
 * The Settings menu of the VN game, read from the owner's screenshots of 13/12/2026, tab by tab in the game's order.
 * Names, options and the "?" cards are as the game writes them; `explain` and `tip` are the Wiki's own words, written
 * only where what the setting does is certain. English names follow the game's English client where a source quotes
 * it (samurai-gamers.com/arena-of-valor, the 2017 to 2018 global client): Attack Mode, Targeting Priority, Ability
 * Cancellation, Camera Distance and the like; the others are the Wiki's translation.
 */

/** A plain on/off setting. */
function toggle(
  key: string,
  name: Words,
  more: Partial<Omit<ToggleSetting, "key" | "name" | "kind">> = {},
): ToggleSetting {
  return { key, name, kind: "toggle", ...more }
}

const picture = (art: string, alt: Words, more: Partial<SettingPicture> = {}): SettingPicture => ({ art, alt, ...more })

const hint = (lines: readonly Words[], title?: Words): GameHint => ({ title, lines })

const graphics: SettingsTab = {
  key: "graphics",
  name: ["Đồ họa", "Graphics"],
  blurb: ["Độ nét, hiệu ứng và FPS", "Sharpness, effects and frame rate"],
  entries: [
    {
      key: "graphics-mode",
      name: ["Chế độ hình ảnh", "Graphics mode"],
      kind: "choice",
      compare: true,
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
      key: "detail-quality",
      name: ["Chất lượng chi tiết", "Detail quality"],
      under: "graphics-mode",
      kind: "scale",
      options: [{ label: ["Mượt", "Smooth"] }, { label: ["Cao", "High"] }, { label: ["Tối cao", "Ultra"] }],
    },
    {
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
      key: "hd-resolution",
      name: ["Độ phân giải HD", "HD Display"],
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
      key: "aim-sensitivity",
      name: ["Độ nhạy xoay chiêu", "Ability Wheel Sensitivity"],
      kind: "level",
      low: ["Chậm", "Slow"],
      high: ["Cao", "High"],
      explain: [
        "Hướng chiêu xoay nhanh hay chậm theo ngón tay khi bạn kéo nút chiêu.",
        "How fast the aim turns with your finger as you drag a skill button.",
      ],
    },
    {
      key: "camera",
      name: ["Camera", "Camera Movement"],
      kind: "scale",
      options: [{ label: ["Tắt", "Off"] }, { label: ["Giữ", "Hold"] }, { label: ["Trượt", "Slide"] }],
    },
    {
      key: "camera-speed",
      name: ["Tốc độ camera", "Camera Sensitivity"],
      under: "camera",
      kind: "level",
      low: ["Thấp", "Low"],
      high: ["Cao", "High"],
    },
    {
      key: "attack-mode",
      name: ["Chế độ công chỉ định", "Attack Mode"],
      kind: "choice",
      options: [
        {
          label: ["Tự đánh", "Auto attack"],
          isDefault: true,
          picture: picture("attack-mode-auto", ["Chỉ có nút đánh thường", "Only the attack button"], { shape: "tall" }),
        },
        {
          label: ["Ăn lính + Đẩy trụ", "Minions and Towers"],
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
        "Minions and Towers adds two small buttons by the attack button: one hits only minions, one only towers. Pick the target adds a minion button and a hero button.",
      ],
    },
    {
      key: "cancel-skill",
      name: ["Hủy chiêu", "Ability Cancellation"],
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
      key: "target-select",
      name: ["Cách chọn mục tiêu", "Target Lock Mode"],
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
      key: "auto-target",
      name: ["Phương pháp lựa chọn mục tiêu", "Targeting Priority"],
      kind: "choice",
      options: [
        { label: ["% máu thấp nhất", "Lowest HP %"], isDefault: true },
        { label: ["Máu thấp nhất", "Lowest HP amount"] },
        { label: ["Gần nhất", "Closest"] },
      ],
      explain: [
        "Đánh thường và chiêu tự nhắm ưu tiên ai khi có nhiều mục tiêu trong tầm.",
        "Whom basic attacks and auto-aimed skills go for when several targets are in range.",
      ],
      tip: [
        "% máu thấp nhất có thể nhắm vào đỡ đòn còn nhiều máu; Máu thấp nhất dễ kết liễu hơn.",
        "Lowest HP % may go for a tank with lots of health left; Lowest HP amount finishes kills more easily.",
      ],
    },
    {
      key: "cast-mode",
      name: ["Phương pháp tung chiêu", "Ability Targeting"],
      kind: "choice",
      options: [
        { label: ["Hỗ trợ xoay chiêu", "Aim assist"], isDefault: true },
        { label: ["Tung chiêu tự nhắm", "Auto aim"], note: ["Tân thủ", "For new players"] },
      ],
    },
    {
      key: "aim-anchor",
      name: ["Vị trí xoay chiêu", "Ability Wheel Placement"],
      under: "cast-mode",
      kind: "choice",
      options: [
        { label: ["Định vị thủ công", "Manual"], isDefault: true },
        { label: ["Định vị ngón tay", "Finger"], note: ["Lướt ngón tay", "Swipe"] },
      ],
    },
    {
      key: "minimap-ping",
      name: ["Cách ping nhanh trên bản đồ", "Quick ping on the minimap"],
      kind: "choice",
      options: [{ label: ["Ấn gửi", "Tap to send"] }, { label: ["Ấn lâu gửi", "Hold to send"] }],
    },
    {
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
      key: "joystick",
      name: ["Lệnh di chuyển", "Move stick"],
      kind: "choice",
      options: [
        { label: ["Đi theo", "Follows"], isDefault: true },
        { label: ["Không theo", "Stays"], note: ["Cố định", "Fixed"] },
      ],
    },
    {
      key: "camera-follow-aim",
      name: ["Góc quay theo định vị", "Camera follows aim"],
      kind: "choice",
      options: [
        { label: ["Không đi theo", "Does not follow"], isDefault: true },
        { label: ["Đi theo chỉ dẫn", "Follows the aim"] },
      ],
    },
    toggle("auto-decline-surrender", ["Tự động từ chối đầu hàng", "Decline surrender votes"], { hintUnread: true }),
    toggle("collision-hint", ["Chú ý va chạm", "Collision hint"], {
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
      key: "item-panel-side",
      name: ["Hiển thị trang bị", "Item panel"],
      kind: "choice",
      options: [
        { label: ["Trái", "Left"], isDefault: true },
        { label: ["Phải", "Right"], note: ["Không hiển thị đề cử", "No suggested items"] },
      ],
    },
    {
      key: "minimap-zoom-side",
      name: ["Phóng to vị trí bản đồ nhỏ", "Expanded Mini-Map Placement"],
      kind: "choice",
      options: [
        { label: ["Hiện bên trái", "On the left"], isDefault: true },
        { label: ["Hiện bên phải", "On the right"] },
      ],
    },
    {
      key: "shop-side",
      name: ["Vị trí shop", "Quick-Buy Placement"],
      kind: "choice",
      options: [{ label: ["Trái", "Left"] }, { label: ["Phải", "Right"] }],
    },
    {
      key: "minimap-colors",
      name: ["Màu", "Minimap colours"],
      kind: "choice",
      options: [
        { label: ["Hiển thị hai phe", "Both teams"], isDefault: true },
        { label: ["Bãi quái", "Jungle camps"] },
      ],
    },
    toggle("item-descriptions", ["Ẩn/Hiện mô tả trang bị", "Item descriptions"]),
    toggle("target-stats", ["Thông số mục tiêu", "Target Info"], {
      hint: hint([["Có thể thiết lập hiện/tắt thông tin mục tiêu", "Shows or hides the target's information"]]),
      pictures: [picture("target-stats", ["Bảng thông số của mục tiêu", "The target's stats panel"])],
    }),
    toggle("camera-frame", ["Khung camera", "Camera frame"]),
    toggle("chat", ["Trò chuyện", "Chat Room"]),
    toggle("chat-ban-button", ["Đóng mở cấm chat", "Mute chat button"]),
    toggle("minimap-avatar", ["Avatar mẫu", "Your face on the minimap"], {
      hint: hint([["Vị trí của bạn, nhìn bản đồ nhỏ là thấy ngay", "Your position, seen at a glance on the minimap"]]),
      pictures: [picture("minimap-avatar", ["Ảnh tướng của bạn trên bản đồ nhỏ", "Your hero's face on the minimap"])],
    }),
    toggle("cooldown-decimals", ["Thời gian hồi số thập phân", "Cooldown decimals"], {
      explain: ["Hồi chiêu dưới vài giây hiện thêm số lẻ, như 1.5.", "Short cooldowns show a decimal, such as 1.5."],
    }),
    toggle("skill-portraits", ["Hiển thị ảnh tướng tung chiêu", "Portraits for skills"], {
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
    toggle("hero-info", ["Xem thông tin Tướng", "Hero info"]),
    toggle("power-rating", ["Chiến lực", "Power rating"]),
    toggle("like", ["Like trong trận", "Likes in battle"]),
    toggle("apologize", ["Nhận lỗi trong trận", "Apologise in battle"]),
    toggle("answer-apology", ["Đáp lỗi trong trận", "Answer an apology"]),
    toggle("quick-reply", ["Trả lời nhanh", "Quick replies"]),
    toggle("enemy-edge", ["Vị trí tướng địch rìa màn hình", "Enemies at the screen edge"]),
    toggle("fps-counter", ["FPS", "FPS counter"], {
      explain: ["Hiện số khung hình mỗi giây ở góc màn hình.", "Shows the frames per second in a corner."],
    }),
    toggle("close-guide", ["Đóng hướng dẫn", "Hide guides"]),
    toggle("skill-text-in-battle", ["Miêu tả chiêu trong trận", "Skill text in battle"]),
    toggle("highlight", ["HighLight", "Highlight"]),
    toggle("skill-button-text", ["Miêu tả nút chiêu", "Skill button labels"]),
    toggle("button-effects", ["Hiệu ứng nút bấm", "Button effects"]),
  ],
}

const display: SettingsTab = {
  key: "display",
  name: ["Thiết lập", "Display"],
  blurb: ["Góc camera, độ sáng, viền và ping", "Camera angle, brightness, outlines and pings"],
  entries: [
    {
      key: "camera-angle",
      name: ["Góc Camera", "Camera Distance"],
      kind: "choice",
      options: [
        { label: ["Gần", "Near"], picture: picture("camera-near", ["Góc camera gần", "Near camera"]) },
        { label: ["Xa", "Far"], picture: picture("camera-far", ["Góc camera xa", "Far camera"]) },
      ],
      explain: ["Xa thấy được nhiều bản đồ hơn quanh tướng.", "Far shows more of the map around your hero."],
    },
    {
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
    toggle("outline", ["Viền", "Outlines"]),
    toggle("chase-indicator", ["Bật/tắt chỉ báo truy kích", "Chase indicator"]),
    toggle("guardian-effect", ["Hiện hiệu ứng Vệ thần không?", "Guardian effect"]),
    toggle("notice-effects", ["Dùng hiệu ứng thông báo", "Notice effects"], { hintUnread: true }),
    toggle("limit-pings", ["Hạn chế ping nhanh", "Limit quick pings"], { hintUnread: true }),
    toggle("fog", ["Hiệu ứng sương mù", "Fog effect"]),
    toggle("tap-to-ping", ["Ấn để gửi ping nhanh", "Tap to ping"], { hintUnread: true }),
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
    toggle("team-invites", ["Mở mời đội", "Allow Invitations"], { group: TEAM }),
    toggle("invite-to-team", ["Mời nhập đội", "Invite to team"], { under: "team-invites", hintUnread: true }),
    toggle("recent-teammates", ["Đánh cùng gần đây", "Played with recently"], {
      under: "team-invites",
      hintUnread: true,
    }),
    toggle("match-requests", ["Hẹn đấu", "Match requests"]),
    toggle("join", ["Gia nhập", "Join"], { hintUnread: true }),
    toggle("outside-invite-popup", ["Hiện cửa sổ khi nhận lời mời ngoài phòng", "Invite pop-up outside a room"]),
    toggle("team-suggestions", ["Đề cử người để lập đội", "Teammate suggestions"]),
    toggle("recent-heroes", ["Tướng dùng gần đây", "Display Recent Heroes"], { hintUnread: true }),
    toggle("private-chat", ["Đóng mở chat riêng", "Private chat"]),
    toggle("offline-invites", ["Nhận thông báo mời khi offline", "Invites while offline"], { hintUnread: true }),
    toggle("match-history", ["Lịch sử chiến tích", "Match history"], { group: RECORDS, hintUnread: true }),
    toggle("favourite-heroes", ["Tướng hay dùng", "Most played heroes"]),
    toggle("match-data", ["Hiện dữ liệu trận", "Match data"]),
    toggle("power-board", ["Vào sẽ hiện BXH lực chiến cá nhân", "Power ranking on entry"]),
    toggle("intimacy", ["Độ thân mật", "Intimacy"], { group: SOCIAL }),
    toggle("close-friends-online", ["Bạn thân online", "Close friends online"]),
    toggle("tell-friends-online", ["Gửi đến bạn bè online", "Tell friends I am online"]),
    toggle("soulmate-online", ["Nhắc bạn tri kỷ online (offline)", "Soulmate online alerts (offline)"], {
      hintUnread: true,
    }),
    toggle("friends-back-online", ["Thông báo bạn bè trở lại online (offline)", "Friends back online (offline)"], {
      hintUnread: true,
    }),
    toggle("auto-share", ["Tự chia sẻ", "Auto share"], { group: OTHER, hintUnread: true }),
    toggle("allow-forwarding", ["Cho phép chuyển tiếp", "Allow forwarding"], { hintUnread: true }),
    toggle("visitors", ["Hiện khách", "Show visitors"]),
    toggle("suggest-friends", ["Đề cử bạn bè", "Friend suggestions"], { group: SUGGEST_FRIENDS }),
    toggle("suggest-school", ["Đề cử trường", "Same school"], { under: "suggest-friends", hintUnread: true }),
    toggle("suggest-city", ["Đề cử cùng thành phố", "Same city"], { under: "suggest-friends", hintUnread: true }),
    toggle("suggest-best", ["Đề cử tốt nhất", "Best matches"], { under: "suggest-friends", hintUnread: true }),
    toggle("suggested-to", ["Bạn đề cử", "Suggest me"], { group: SUGGESTED_TO }),
    toggle("suggested-school", ["Đề cử trường", "Same school"], { under: "suggested-to", hintUnread: true }),
    toggle("suggested-city", ["Đề cử cùng thành phố", "Same city"], { under: "suggested-to", hintUnread: true }),
    toggle("suggested-best", ["Đề cử tốt nhất", "Best matches"], { under: "suggested-to", hintUnread: true }),
  ],
}

const sound: SettingsTab = {
  key: "sound",
  name: ["SFX", "Sound"],
  blurb: ["Rung, nhạc, hiệu ứng âm thanh, mic", "Vibration, music, sound effects, mic"],
  entries: [
    toggle("vibration", ["Rung", "Vibration"]),
    toggle("music", ["Âm thanh", "Music"]),
    {
      key: "music-volume",
      name: ["Âm lượng", "Volume"],
      under: "music",
      kind: "level",
      low: ["0", "0"],
      high: ["Tối đa", "Max"],
    },
    toggle("sound-effects", ["Hiệu ứng âm thanh", "Sound Effects"]),
    {
      key: "effects-volume",
      name: ["Âm lượng", "Volume"],
      under: "sound-effects",
      kind: "level",
      low: ["0", "0"],
      high: ["Tối đa", "Max"],
    },
    toggle("microphone", ["Bật/Tắt mic", "Microphone"]),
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
    toggle("data-saver", ["Tối ưu dữ liệu", "Data optimisation"], {
      hint: hint([
        [
          "Bật tối ưu mạng sẽ giúp giảm độ trễ và tránh bị mất kết nối",
          "Network optimisation lowers latency and helps avoid disconnects",
        ],
      ]),
    }),
    toggle("network-boost", ["Tối ưu mạng", "Network optimisation"], {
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
    toggle("wifi-and-4g", ["Chế độ WIFI + 3G/4G", "Wi-Fi + 3G/4G"], {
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

/** Every setting of every tab, in the game's order. */
export const ALL_SETTINGS: readonly Setting[] = SETTINGS_TABS.flatMap((tab) => tab.entries.filter(isSetting))

/** The tab a setting is on. */
export const tabOfSetting = (setting: Setting) =>
  SETTINGS_TABS.find((tab) => tab.entries.some((entry) => entry === setting))!

/** A tab's segment in the internal path, as in `/settings/quick-chat`. */
export const tabSegment = (key: SettingsTabKey) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

export const tabBySegment = (segment: string | undefined) =>
  SETTINGS_TABS.find((tab) => tabSegment(tab.key) === segment)

/** The internal path of the settings page, or of one of its tabs. */
export const settingsPath = (tab?: SettingsTabKey) => (tab ? `/settings/${tabSegment(tab)}` : "/settings")
