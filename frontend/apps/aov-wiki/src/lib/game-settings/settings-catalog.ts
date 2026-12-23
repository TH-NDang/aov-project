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
 * Names, options and the "?" cards are as the game writes them (the cards left unread then were read on 23/12/2026);
 * `explain` and `tip` are the Wiki's own words, written only where what the setting does is certain: the in-battle
 * pictures and what they show come from the training ground on 23/12/2026, one setting changed between two shots.
 * Only the menu's own previews (graphics, network) are the game's art; its "?" card art shows an older battle screen,
 * so those pictures were taken again. English names follow the game's English client where a source quotes it
 * (samurai-gamers.com/arena-of-valor, the 2017 to 2018 global client): Attack Mode, Targeting Priority, Ability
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

const general: SettingsTab = {
  key: "general",
  name: ["Chung", "General"],
  blurb: ["Tài khoản, ngôn ngữ và đăng xuất", "Account, language and log out"],
  entries: [
    {
      kind: "panel",
      key: "account",
      name: ["Tài khoản", "Account"],
      lines: [
        ["Tên kiện tướng của bạn, kèm nút OpenID.", "Your player name, with an OpenID button."],
        [
          "Nối tài khoản Garena, Facebook, Google; game ghi: liên kết tài khoản mạng xã hội để nhận thưởng thêm.",
          "Link a Garena, Facebook or Google account; the game says linking a social account earns extra rewards.",
        ],
        [
          "Cấp quyền Google Play Games, mục Xóa TK, và nút Đăng xuất ở cuối tab.",
          "Google Play Games access, the account deletion row, and Log out at the bottom.",
        ],
      ],
    },
    {
      kind: "panel",
      key: "language-and-tools",
      name: ["Ngôn ngữ và công cụ", "Language and tools"],
      lines: [
        ["Ngôn ngữ: đổi ngôn ngữ của game.", "Language: switches the game's language."],
        [
          "Hỗ trợ khác › Công cụ có nút Khôi phục; cạnh Ngôn ngữ là Gói dọn dẹp tài nguyên.",
          "Other support › Tools has a Restore button; Resource cleanup sits beside Language.",
        ],
      ],
    },
  ],
}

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
      compare: true,
      pictures: [
        picture("graphics-battle-smooth", ["Krixi tung chiêu, chất lượng Mượt", "Krixi casting at Smooth"], {
          caption: ["Mượt", "Smooth"],
        }),
        picture("graphics-battle-high", ["Krixi tung chiêu, chất lượng Siêu cao", "Krixi casting at Very high"], {
          caption: ["Siêu cao", "Very high"],
        }),
      ],
      tip: [
        "Hai ảnh cùng một chỗ, ba thanh còn lại để mức cao nhất. Máy chụp chỉ lên tới Siêu cao.",
        "Both shots are from one spot with the other three sliders at their highest. The phone used stops at Very high.",
      ],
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
      hint: hint(
        [
          [
            "Điều chỉnh độ phân giải của game, chỉnh càng cao thì càng nét nhưng sẽ tiêu hao nhiều tài nguyên.",
            "Sets the game's resolution: the higher, the sharper, and the more the device works.",
          ],
          ["Tiêu chuẩn: Hiển thị ngoài trận và trong trận ở mức 720.", "Standard: 720 in the lobby and in battle."],
          [
            "Cao: Hiển thị ngoài trận theo phân giải của màn hình thiết bị, hiển thị trong trận ở mức 1080.",
            "High: the screen's own resolution in the lobby, 1080 in battle.",
          ],
          [
            "Siêu cao: Hiển thị ngoài trận hay trong trận đều theo độ phân giải của màn hình thiết bị.",
            "Very high: the screen's own resolution in the lobby and in battle.",
          ],
        ],
        ["Hiển thị HD", "HD Display"],
      ),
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
      explain: [
        "Mở thì giữ nút đánh thường sẽ hiện vòng ngắm quanh tướng; kéo về phía ai thì đánh người đó, kéo vào nút X để hủy.",
        "When on, holding the attack button shows an aiming ring around your hero: drag toward a target to hit it, or onto the X to cancel.",
      ],
      tip: [
        "Hợp với tướng cần chọn đúng mục tiêu bằng đánh thường, như Veera, Ngộ Không, Butterfly.",
        "Helps heroes that need their basic attack on the right target, such as Veera, Wukong and Butterfly.",
      ],
      pictures: [
        picture("precise-attack", [
          "Ngộ Không giữ nút đánh thường: vòng ngắm quanh tướng, nút X để hủy",
          "Wukong holding the attack button: an aiming ring around him and an X to cancel",
        ]),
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
      explain: [
        "Tắt thì khung hình luôn bám theo tướng. Giữ và Trượt cho kéo khung hình sang chỗ khác bằng tay phải để nhìn quanh.",
        "Off keeps the view on your hero. Hold and Slide let your right hand move the view elsewhere to look around.",
      ],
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
          picture: picture("cancel-area", [
            "Đang kéo chiêu, nút X hiện phía trên",
            "Dragging a skill, with the X shown above",
          ]),
        },
        {
          label: ["Chọn cự ly", "Cancel distance"],
          picture: picture("cancel-distance", [
            "Kéo ngón ra xa nút chiêu, vòng ngắm chuyển đỏ",
            "Dragging far from the skill button turns the aim red",
          ]),
        },
      ],
      explain: [
        "Chọn vùng: kéo chiêu vào nút X phía trên để hủy. Chọn cự ly: không có nút X; kéo ngón ra xa nút chiêu tới khi vòng ngắm chuyển đỏ rồi thả là hủy.",
        "Cancel area: drag the skill onto the X above to cancel it. Cancel distance: there is no X; drag your finger away from the button until the aim turns red, then let go.",
      ],
    },
    {
      key: "target-marker",
      name: ["Hiển thị mục tiêu chỉ định", "Target portraits"],
      kind: "choice",
      compare: true,
      options: [
        {
          label: ["Ẩn biểu tượng chỉ định", "Hide the portraits"],
          picture: picture("target-marker-hide", ["Cụm chiêu khi ẩn", "The skill buttons with the portraits hidden"]),
        },
        {
          label: ["Hiện biểu tượng chỉ định", "Show the portraits"],
          picture: picture("target-marker-show", [
            "Ảnh tròn của tướng địch cạnh cụm chiêu",
            "An enemy hero's round portrait by the skill buttons",
          ]),
        },
      ],
      hint: hint(
        [["Ấn vào hoạt họa của tướng địch để công kích", "Tap an enemy hero's portrait to attack it"]],
        ["Mô tả Chọn mục tiêu theo hình", "Targeting by portrait"],
      ),
      explain: [
        "Hiện thì ảnh tròn của tướng địch ở gần hiện cạnh cụm chiêu, ấn vào để đánh tướng đó. Chỉ hiện với tướng địch, không với con rối. Khi Ẩn, lựa chọn Chọn theo hình địch ở Cách chọn mục tiêu bị khóa.",
        "Show puts a round portrait of each nearby enemy hero by the skill buttons; tap one to attack that hero. Only enemy heroes get one, not dummies. While hidden, Tap the enemy portrait under Target Lock Mode is locked.",
      ],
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
            "Veera kéo chiêu vào ảnh tròn của Allain cạnh cụm chiêu",
            "Veera dragging a skill onto Allain's round portrait by the skill buttons",
          ]),
        },
        {
          label: ["Vòng tròn khóa mục tiêu", "Lock-on ring"],
          hint: [
            "Kéo nút định vị thả vào tướng địch để khóa mục tiêu cần tấn công",
            "Drag the targeting button onto an enemy hero to lock it as your target",
          ],
          picture: picture("target-lock-ring", [
            "Veera kéo vòng khóa lên người Allain",
            "Veera dragging the lock-on ring onto Allain",
          ]),
        },
        {
          label: ["Chọn theo mặc định", "Default"],
          picture: picture("target-default", [
            "Veera giữ chiêu cuối, không có cách chọn riêng",
            "Veera holding her ultimate, with no extra way to pick",
          ]),
        },
      ],
      explain: [
        "Chọn theo hình địch chỉ chọn được khi Hiển thị mục tiêu chỉ định để Hiện; khi Ẩn thì lựa chọn này mờ đi.",
        "Tap the enemy portrait can only be picked while Target portraits is set to Show; otherwise it is greyed out.",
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
        {
          label: ["Định vị thủ công", "Manual"],
          isDefault: true,
          picture: picture("aim-anchor-manual", ["Giữ chiêu, định vị thủ công", "Holding a skill, manual placement"]),
        },
        {
          label: ["Định vị ngón tay", "Finger"],
          note: ["Lướt ngón tay", "Swipe"],
          picture: picture("aim-anchor-finger", ["Giữ chiêu, định vị ngón tay", "Holding a skill, finger placement"]),
        },
      ],
      compare: true,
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
        {
          label: ["Đi theo", "Follows"],
          isDefault: true,
          picture: picture("joystick-follow", [
            "Cụm di chuyển dời tới chỗ ngón tay",
            "The move stick moved to the finger",
          ]),
        },
        {
          label: ["Không theo", "Stays"],
          note: ["Cố định", "Fixed"],
          picture: picture("joystick-fixed", ["Cụm di chuyển nằm yên một chỗ", "The move stick stays in its place"]),
        },
      ],
      compare: true,
      explain: [
        "Đi theo: chạm ở đâu bên trái màn hình thì cụm di chuyển dời tới đó. Không theo: cụm nằm yên một chỗ.",
        "Follows: the move stick jumps to wherever you touch on the left. Stays: it keeps its place.",
      ],
    },
    {
      key: "camera-follow-aim",
      name: ["Góc quay theo định vị", "Camera follows aim"],
      kind: "choice",
      compare: true,
      options: [
        {
          label: ["Không đi theo", "Does not follow"],
          isDefault: true,
          picture: picture("camera-follow-aim-off", [
            "Chiêu cuối của Rouie kéo xuống, vùng ngắm ra ngoài màn hình",
            "Rouie's ultimate aimed down, its area off the screen",
          ]),
        },
        {
          label: ["Đi theo chỉ dẫn", "Follows the aim"],
          picture: picture("camera-follow-aim-on", [
            "Khung hình chạy xuống theo vùng ngắm",
            "The view moved down to the aimed area",
          ]),
        },
      ],
      explain: [
        "Đi theo chỉ dẫn: khi điểm ngắm của chiêu ra ngoài màn hình, khung hình chạy theo để thấy trọn vùng ngắm. Ngắm trong màn hình thì không khác.",
        "Follows the aim: when a skill's aim point leaves the screen, the view moves to show the whole aimed area. Aiming on screen looks the same.",
      ],
    },
    toggle("auto-decline-surrender", ["Tự động từ chối đầu hàng", "Decline surrender votes"], {
      hint: hint([
        [
          "1. Mở tự động từ chối đầu hàng sẽ tự động từ chối kêu gọi đầu hàng từ đồng đội nhưng bản thân có thể gửi đầu hàng.",
          "1. When on, it turns down your teammates' surrender calls for you, but you can still call one yourself.",
        ],
        [
          "2. Trong thiết lập chung sẽ có nút đóng mở tự động từ chối đầu hàng.",
          "2. The general settings have a switch for it.",
        ],
        [
          "3. Sau khi đồng đội phát tín hiệu đầu hàng, bạn có thể ấn từ chối đầu hàng trong hiệp này. Tính năng này sẽ không ảnh hưởng đến công năng tự động từ chối đầu hàng vào hiệp khác.",
          "3. When a teammate calls a surrender you can turn it down for that vote; that does not change the setting for later votes.",
        ],
      ]),
    }),
    toggle("collision-hint", ["Chú ý va chạm", "Collision hint"], {
      hint: hint(
        [["Bật tính năng chú ý va chạm để hiển thị điểm rơi thực tế", "Turn it on to see where a dash really lands"]],
        ["Chú ý di chuyển va chạm", "Collision when moving"],
      ),
      explain: [
        "Bật thì khi hướng lướt bị tường hay đá chặn, một cột sáng hiện ở chỗ sát vật cản phía bạn. Tắt thì không có.",
        "When on and a wall or rock blocks the dash, a beam of light shows at its near side. Off shows nothing.",
      ],
      compare: true,
      pictures: [
        picture(
          "collision-1",
          ["Nakroth kéo chiêu 1 qua tảng đá, khi Tắt", "Nakroth aiming skill 1 across a rock, off"],
          {
            caption: ["Tắt", "Off"],
          },
        ),
        picture(
          "collision-2",
          ["Cùng hướng lướt khi Bật: cột sáng sát tảng đá", "The same dash when on: a beam by the rock"],
          {
            caption: ["Bật", "On"],
          },
        ),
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
        {
          label: ["Trái", "Left"],
          isDefault: true,
          picture: picture("item-panel-left", ["Ô trang bị gợi ý ở bên trái", "The suggested item on the left"]),
        },
        {
          label: ["Phải", "Right"],
          note: ["Không hiển thị đề cử", "No suggested items"],
          picture: picture("item-panel-right", [
            "Ô trang bị gợi ý ở góc phải trên",
            "The suggested item at the top right",
          ]),
        },
      ],
      compare: true,
      explain: [
        "Phải: ô trang bị gợi ý lên góc phải trên, tỉ số và đồng hồ dời sang trái.",
        "Right moves the suggested item to the top right corner, and the score and clock to the left.",
      ],
    },
    {
      key: "minimap-zoom-side",
      name: ["Phóng to vị trí bản đồ nhỏ", "Expanded Mini-Map Placement"],
      kind: "choice",
      options: [
        {
          label: ["Hiện bên trái", "On the left"],
          isDefault: true,
          picture: picture("minimap-zoom-left", ["Bản đồ nhỏ phóng to bên trái", "The expanded minimap on the left"]),
        },
        {
          label: ["Hiện bên phải", "On the right"],
          picture: picture("minimap-zoom-right", ["Bản đồ nhỏ phóng to bên phải", "The expanded minimap on the right"]),
        },
      ],
      compare: true,
    },
    {
      key: "shop-side",
      name: ["Vị trí shop", "Quick-Buy Placement"],
      kind: "choice",
      options: [
        {
          label: ["Trái", "Left"],
          picture: picture("shop-left", ["Shop với các nhóm đồ bên trái", "The shop with its groups on the left"]),
        },
        {
          label: ["Phải", "Right"],
          picture: picture("shop-right", ["Shop với các nhóm đồ bên phải", "The shop with its groups on the right"]),
        },
      ],
      compare: true,
      explain: [
        "Bên nào thì các nhóm đồ của shop (Đề cử, Công, Phép...) nằm bên đó.",
        "The shop's item groups (Suggested, Attack, Magic...) sit on that side.",
      ],
    },
    {
      key: "health-bar-colors",
      name: ["Màu", "Health bar colours"],
      kind: "choice",
      options: [
        { label: ["Hiển thị hai phe", "Both teams"], isDefault: true },
        { label: ["Bãi quái", "Jungle camps"] },
      ],
      hint: hint([
        [
          "Trong Đấu sinh tử, thanh máu của địch sẽ đổi màu theo vị trí phe địch xuất hiện",
          "In the deathmatch mode, enemy health bars change colour by where the enemy team appears",
        ],
      ]),
    },
    toggle("item-descriptions", ["Ẩn/Hiện mô tả trang bị", "Item descriptions"]),
    toggle("target-stats", ["Thông số mục tiêu", "Target Info"], {
      hint: hint([["Có thể thiết lập hiện/tắt thông tin mục tiêu", "Shows or hides the target's information"]]),
      explain: [
        "Bật thì đầu màn hình hiện máu và bốn chỉ số của mục tiêu đang đánh: công vật lý, công phép, giáp, giáp phép.",
        "When on, the top of the screen shows the health and four stats of what you are hitting: attack, magic, armour and magic defence.",
      ],
      compare: true,
      pictures: [
        picture("target-stats-off", ["Tắt: đầu màn hình trống", "Off: nothing at the top"], {
          caption: ["Tắt", "Off"],
        }),
        picture("target-stats", ["Bật: máu và chỉ số của Allain", "On: Allain's health and stats"], {
          caption: ["Bật", "On"],
        }),
      ],
    }),
    toggle("camera-frame", ["Khung camera", "Camera frame"], {
      hint: hint(
        [["Vị trí của bạn, nhìn bản đồ nhỏ là thấy ngay", "Your position, seen at a glance on the minimap"]],
        ["Avatar mẫu", "Your spot on the minimap"],
      ),
      explain: [
        "Bật thì bản đồ nhỏ có khung trắng quanh chỗ màn hình đang nhìn.",
        "When on, the minimap draws a white frame around the part of the map on your screen.",
      ],
      compare: true,
      pictures: [
        picture("camera-frame", ["Bật: khung trắng trên bản đồ nhỏ", "On: a white frame on the minimap"], {
          caption: ["Bật", "On"],
        }),
        picture("camera-frame-off", ["Tắt: không có khung", "Off: no frame"], { caption: ["Tắt", "Off"] }),
      ],
    }),
    toggle("chat", ["Trò chuyện", "Chat Room"]),
    toggle("chat-ban-button", ["Đóng mở cấm chat", "Mute chat button"]),
    toggle("beginner-tips", ["Mẹo tân thủ", "Beginner tips"], {
      hint: hint(
        [["Giúp bạn nhanh chóng làm quen thao tác trong game", "Helps you get used to the controls quickly"]],
        ["Gợi ý chiêu thức", "Skill tips"],
      ),
      explain: [
        "Thẻ của game cho thấy ba kiểu nhắc trong trận: nhắc kỹ xảo, nguyên nhân bị hạ, nhắc tăng cấp chiêu.",
        "The game's card shows three kinds of tips in battle: tricks, why you were killed, and which skill to level up.",
      ],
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
      explain: [
        "Bật thì trước khi bạn giữ nút, ảnh nhỏ của tướng địch ở gần hiện trên nút chiêu. Đang giữ nút thì ảnh hiện cả khi Tắt. Thấy rõ với chiêu cuối lần hai của Max; chiêu 2 của Veera và chiêu cuối của Tulen thì không khác.",
        "When on, a small portrait of a nearby enemy sits on the skill button before you hold it. While held, portraits show even when off. Clearest with Max's second ultimate cast; Veera's second skill and Tulen's ultimate looked the same.",
      ],
      compare: true,
      pictures: [
        picture("skill-portraits-off", ["Tắt: nút chiêu không có ảnh địch", "Off: no enemy portrait on the button"], {
          caption: ["Tắt", "Off"],
        }),
        picture(
          "skill-portraits",
          ["Bật: ảnh Allain trên nút chiêu cuối của Max", "On: Allain's portrait on Max's ultimate"],
          {
            caption: ["Bật", "On"],
          },
        ),
      ],
    }),
    toggle("hero-info", ["Xem thông tin Tướng", "Hero info"]),
    toggle("power-rating", ["Chiến lực", "Power rating"]),
    toggle("like", ["Like trong trận", "Likes in battle"]),
    toggle("apologize", ["Nhận lỗi trong trận", "Apologise in battle"]),
    toggle("answer-apology", ["Đáp lỗi trong trận", "Answer an apology"]),
    toggle("quick-reply", ["Trả lời nhanh", "Quick replies"]),
    toggle("enemy-edge", ["Vị trí tướng địch rìa màn hình", "Enemies at the screen edge"], {
      compare: true,
      pictures: [
        picture(
          "enemy-edge-on",
          ["Bật: ảnh tướng địch ở mép trái dưới", "On: an enemy's face at the bottom left edge"],
          {
            caption: ["Bật", "On"],
          },
        ),
        picture("enemy-edge-off", ["Tắt: không có dấu ở mép", "Off: nothing at the edge"], { caption: ["Tắt", "Off"] }),
      ],
      explain: [
        "Tướng địch ở ngay ngoài màn hình hiện thành ảnh nhỏ nơi mép, phía có địch.",
        "An enemy just off the screen shows as a small face on the edge it is behind.",
      ],
    }),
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
      compare: true,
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
      hint: hint(
        [
          [
            "Tính năng này cho phép tinh chỉnh độ sáng của nền đất, rừng, các công trình (không ảnh hưởng đến độ sáng của thiết bị, cũng như mức độ sử dụng pin)",
            "Fine-tunes the brightness of the ground, jungle and buildings (not the device's brightness, and no change in battery use)",
          ],
        ],
        ["Điều chỉnh độ sáng", "Brightness"],
      ),
      compare: true,
      pictures: [
        picture("brightness-dark", ["Độ sáng mức Tối", "Brightness at Dark"], { caption: ["Tối", "Dark"] }),
        picture("brightness-bright", ["Độ sáng mức Sáng", "Brightness at Bright"], { caption: ["Sáng", "Bright"] }),
      ],
    },
    toggle("outline", ["Viền", "Outlines"], {
      explain: [
        "Bật thì tướng có một đường viền sáng mảnh, dễ tách khỏi nền.",
        "When on, heroes get a thin light outline that sets them apart from the ground.",
      ],
      compare: true,
      pictures: [
        picture("outline-off", ["Tướng không có viền", "Heroes without outlines"], { caption: ["Tắt", "Off"] }),
        picture("outline-on", ["Tướng có viền", "Heroes with outlines"], { caption: ["Bật", "On"] }),
      ],
    }),
    toggle("chase-indicator", ["Bật/tắt chỉ báo truy kích", "Chase indicator"]),
    toggle("guardian-effect", ["Hiện hiệu ứng Vệ thần không?", "Guardian effect"]),
    toggle("notice-effects", ["Dùng hiệu ứng thông báo", "Notice effects"], {
      hint: hint(
        [
          ["Mở thông báo chuỗi hạ đặc biệt.", "On: special kill streak notices."],
          ["Đóng thông báo chuỗi hạ đặc biệt.", "Off: no special kill streak notices."],
        ],
        ["H.ứng thông báo trong trận", "Notices in battle"],
      ),
      explain: [
        "Thẻ của game cho thấy: mở thì thông báo chuỗi hạ có khung lớn kèm hình tướng, đóng thì chỉ là dòng nhỏ.",
        "The game's card shows a large banner with the hero's art when on, and a plain small line when off.",
      ],
    }),
    toggle("limit-pings", ["Hạn chế ping nhanh", "Limit quick pings"], {
      hint: hint(
        [["Ấn nút này để tắt phát ngôn mà người chơi khác gửi", "Press this button to mute what another player sends"]],
        ["Giới thiệu tính năng ping nhanh", "About quick pings"],
      ),
      explain: [
        "Nút nằm trên bảng tỉ số, cạnh từng người chơi.",
        "The button sits on the scoreboard, beside each player.",
      ],
    }),
    toggle("fog", ["Hiệu ứng sương mù", "Fog effect"]),
    toggle("tap-to-ping", ["Ấn để gửi ping nhanh", "Tap to ping"], {
      hint: hint(
        [
          [
            "Khi bật sẽ hỗ trợ hai cách gửi ping nhanh là ấn và kéo; khi tắt sẽ chỉ hỗ trợ kéo và thả để gửi ping nhanh",
            "On: send a quick ping by tapping or by dragging. Off: only drag and release sends one.",
          ],
        ],
        ["Ấn để gửi ping nhanh", "Tap to ping"],
      ),
      pictures: [
        picture("ping-wheel", [
          "Vòng ping khi giữ nút chấm than",
          "The ping wheel while holding the exclamation button",
        ]),
      ],
    }),
  ],
}

const TEAM: Words = ["Đội ngũ", "Teams"]
const RECORDS: Words = ["Tư liệu", "Profile"]
const SOCIAL: Words = ["Tương tác", "Interaction"]
const OTHER: Words = ["Khác", "Other"]
const SUGGEST_FRIENDS: Words = ["Đề cử bạn bè", "Friend suggestions"]
const SUGGESTED_TO: Words = ["Bạn đề cử", "Suggest me to others"]

/** The "?" card each switch of the friend suggestions opens. */
const SUGGEST_FRIENDS_HINT = hint([
  [
    "Mặc định mở. Bạn sẽ nhận được lời mời vào phòng đội tương tự, nếu đóng sẽ không nhận được nữa",
    "On by default: you get invites to similar team rooms; turn it off to stop them",
  ],
])

/** The "?" card each switch of "suggest me to others" opens. */
const SUGGESTED_TO_HINT = hint([
  [
    "Mặc định mở. Khi bạn đang trong phòng đội, danh sách của người khác sẽ đề cử bạn. Đóng để không bị đề cử nữa.",
    "On by default: while you are in a team room, other players' lists suggest you. Turn it off to stop that.",
  ],
])

const privacy: SettingsTab = {
  key: "privacy",
  name: ["Ẩn", "Privacy"],
  blurb: ["Ai được mời, xem và tìm thấy bạn", "Who can invite, see and find you"],
  entries: [
    toggle("team-invites", ["Mở mời đội", "Allow Invitations"], { group: TEAM }),
    toggle("invite-to-team", ["Mời nhập đội", "Invite to team"], {
      under: "team-invites",
      hint: hint(
        [
          [
            "Mở mặc định - khi bạn đang tìm đội thì nhận được lời mời tổ đội. Đóng để không nhận lời mời nữa",
            "On by default: you get team invites while looking for a team. Turn it off to stop them.",
          ],
        ],
        ["Mời nhập đội", "Invite to team"],
      ),
    }),
    toggle("recent-teammates", ["Đánh cùng gần đây", "Played with recently"], {
      under: "team-invites",
      hint: hint(
        [
          [
            "Sau khi tắt sẽ không nhận lời mời vào đội của bạn bè",
            "Once off, you get no team invites from these friends",
          ],
        ],
        ["Đội đấu cùng gần nhất", "Recent teammates"],
      ),
    }),
    toggle("match-requests", ["Hẹn đấu", "Match requests"]),
    toggle("join", ["Gia nhập", "Join"], {
      hint: hint(
        [
          [
            "Mở mặc định - có người xin gia nhập khi bạn đang tổ đội. Đóng để không nhận tin nữa",
            "On by default: players can ask to join while you are in a team. Turn it off to stop the requests.",
          ],
        ],
        ["Gia nhập", "Join"],
      ),
    }),
    toggle("outside-invite-popup", ["Hiện cửa sổ khi nhận lời mời ngoài phòng", "Invite pop-up outside a room"]),
    toggle("team-suggestions", ["Đề cử người để lập đội", "Teammate suggestions"]),
    toggle("recent-heroes", ["Tướng dùng gần đây", "Display Recent Heroes"], {
      hint: hint(
        [
          [
            "Hiện tướng dùng gần đây để đồng đội hiểu hơn về lối chơi của bạn",
            "Shows your recent heroes so teammates understand how you play",
          ],
        ],
        ["Tướng dùng gần đây", "Recent heroes"],
      ),
    }),
    toggle("private-chat", ["Đóng mở chat riêng", "Private chat"]),
    toggle("offline-invites", ["Nhận thông báo mời khi offline", "Invites while offline"], {
      hint: hint([
        [
          "Mặc định mở, nếu bật chế độ này, bạn sẽ nhận được thông báo khi chưa đăng nhập game mà được bạn bè mời",
          "On by default: you get a notification when a friend invites you while you are not in the game",
        ],
      ]),
    }),
    toggle("match-history", ["Lịch sử chiến tích", "Match history"], {
      group: RECORDS,
      hint: hint(
        [
          [
            "Sau khi đóng, lịch sử đấu của người chơi sẽ không hiện lên cho người khác nhìn thấy.",
            "Once off, others can no longer see your match history.",
          ],
        ],
        ["Hiện Lịch sử đấu", "Show match history"],
      ),
    }),
    toggle("favourite-heroes", ["Tướng hay dùng", "Most played heroes"]),
    toggle("match-data", ["Hiện dữ liệu trận", "Match data"]),
    toggle("power-board", ["Vào sẽ hiện BXH lực chiến cá nhân", "Power ranking on entry"]),
    toggle("intimacy", ["Độ thân mật", "Intimacy"], { group: SOCIAL }),
    toggle("close-friends-online", ["Bạn thân online", "Close friends online"]),
    toggle("tell-friends-online", ["Gửi đến bạn bè online", "Tell friends I am online"]),
    toggle("soulmate-online", ["Nhắc bạn tri kỷ online (offline)", "Soulmate online alerts (offline)"], {
      hint: hint(
        [
          [
            "Khi bạn và bạn bè đều bật tính năng này và quyền thông báo của ứng dụng này đã được mở thì:",
            "When you and your friend both turn this on, and the app may send notifications:",
          ],
          [
            "Khi bạn thân online, bạn sẽ nhận được thông báo ngoài ứng dụng",
            "you get a notification outside the app when your close friend comes online",
          ],
        ],
        ["Bạn tri kỷ online, thông báo ngoài trò chơi", "Soulmate online, notified outside the game"],
      ),
    }),
    toggle("friends-back-online", ["Thông báo bạn bè trở lại online (offline)", "Friends back online (offline)"], {
      hint: hint(
        [
          [
            "Khi bạn và bạn bè bật tính năng này và quyền thông báo của ứng dụng này được mở thì: Nếu bạn bè trở lại đăng nhập vào game, bạn sẽ nhận được thông báo ngay cả khi đang ở bên ngoài ứng dụng.",
            "When you and your friend turn this on, and the app may send notifications: if the friend logs back into the game, you are told even while outside the app.",
          ],
        ],
        ["Thông báo bạn bè trở lại online", "Friends back online"],
      ),
    }),
    toggle("auto-share", ["Tự chia sẻ", "Auto share"], {
      group: OTHER,
      hint: hint([
        [
          "Mở sẽ tự động chia sẻ thành tựu vào Khoảnh khắc",
          "When on, your achievements are shared to Moments automatically",
        ],
      ]),
    }),
    toggle("allow-forwarding", ["Cho phép chuyển tiếp", "Allow forwarding"], {
      hint: hint([["Nếu đóng thì người khác không chuyển tin được", "When off, others cannot forward your messages"]]),
    }),
    toggle("visitors", ["Hiện khách", "Show visitors"]),
    toggle("suggest-friends", ["Đề cử bạn bè", "Friend suggestions"], { group: SUGGEST_FRIENDS }),
    toggle("suggest-school", ["Đề cử trường", "Same school"], { under: "suggest-friends", hint: SUGGEST_FRIENDS_HINT }),
    toggle("suggest-city", ["Đề cử cùng thành phố", "Same city"], {
      under: "suggest-friends",
      hint: SUGGEST_FRIENDS_HINT,
    }),
    toggle("suggest-best", ["Đề cử tốt nhất", "Best matches"], {
      under: "suggest-friends",
      hint: SUGGEST_FRIENDS_HINT,
    }),
    toggle("suggested-to", ["Bạn đề cử", "Suggest me"], { group: SUGGESTED_TO }),
    toggle("suggested-school", ["Đề cử trường", "Same school"], { under: "suggested-to", hint: SUGGESTED_TO_HINT }),
    toggle("suggested-city", ["Đề cử cùng thành phố", "Same city"], { under: "suggested-to", hint: SUGGESTED_TO_HINT }),
    toggle("suggested-best", ["Đề cử tốt nhất", "Best matches"], { under: "suggested-to", hint: SUGGESTED_TO_HINT }),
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
      pictures: [
        picture(
          "quick-chat-wheel",
          ["Bảng chat lẹ khi bấm nút chat", "The quick chat list after tapping the chat button"],
          {
            caption: ["Bấm nút chat", "Tap the chat button"],
          },
        ),
        picture("quick-emote-wheel", ["Vòng biểu cảm khi kéo từ nút chat", "The emote wheel when dragging from it"], {
          caption: ["Kéo từ nút chat", "Drag from the chat button"],
        }),
      ],
    },
  ],
}

const network: SettingsTab = {
  key: "network",
  name: ["Mạng", "Network"],
  blurb: ["Tối ưu mạng và dùng cùng lúc WIFI với 4G", "Network boosts and Wi-Fi with 4G together"],
  entries: [
    toggle("data-saver", ["Tối ưu dữ liệu", "Data optimisation"], {
      hint: hint(
        [
          [
            "Bật tối ưu hóa lưu lượng có thể giảm hao lượng dữ liệu trong trận đấu. Hãy bật chế độ này thường xuyên",
            "Turning on data optimisation can lower the data a battle uses. Keep it on.",
          ],
        ],
        ["Giới thiệu tối ưu dữ liệu", "About data optimisation"],
      ),
      explain: [
        "Dòng chữ nhỏ dưới tên mục này trong menu là của Tối ưu mạng; thẻ “?” mới đúng.",
        "The small line under this name in the menu belongs to Network optimisation; the “?” card is the right one.",
      ],
    }),
    toggle("network-boost", ["Tối ưu mạng", "Network optimisation"], {
      hint: hint(
        [
          [
            "Mở chế độ tối ưu sẽ giúp giảm lag mạng, hãy bật chế độ này thường xuyên",
            "Turning it on helps cut network lag. Keep it on.",
          ],
        ],
        ["Giới thiệu tối ưu mạng", "About network optimisation"],
      ),
      explain: [
        "Dòng chữ nhỏ dưới tên mục này trong menu là của Tối ưu dữ liệu; thẻ “?” mới đúng.",
        "The small line under this name in the menu belongs to Data optimisation; the “?” card is the right one.",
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
  general,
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
