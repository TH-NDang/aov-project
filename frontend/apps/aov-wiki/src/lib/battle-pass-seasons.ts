/**
 * What each battle pass (so su menh) of the VN server held: its days, the skins its levels gave, the picks it offered
 * and the skins on its wheel. Read on 2026-12-10 from the season lists of the Lien Quan Mobile wiki on Fandom
 * (arenaofvalor.fandom.com/vi/wiki/So_su_menh, CC BY-SA 3.0), which the page credits.
 *
 * A reward is named by a reference:
 * - a Wiki skin key (`astrid-nu-hoang-bat-bai-1`);
 * - `hero:<hero code>` for a hero given as a reward or offered in a pick;
 * - `<hero code>|<skin name>` for a skin the Wiki does not have yet, named as the VN server names it; a skin of a hero
 *   that left the game also has a row in `RETIRED_PASS_SKINS`.
 *
 * A new pass is one more row at the end: its first and last day, then its rewards by level. One that only offers the
 * skins of earlier passes again names those passes in `again` instead of rewards. A pass another market opens before
 * the VN server names its days is that market's row (`market`) until the VN days are out.
 */

/** One pass as the season lists give it. */
export interface PassSeasonRow {
  number: number
  /** First day, in VN time (yyyy-mm-dd). */
  from: string
  /** Last day, in VN time. */
  to: string
  /** What its levels give, lowest level first: skins, and in the first passes a hero. */
  rewards: readonly (readonly [level: number, reference: string])[]
  /** One of these to pick at a level; no level where the list gives none. */
  picks: readonly (readonly [level: number | null, references: readonly string[]])[]
  /** The skins its wheel could give. */
  wheel: readonly string[]
  /**
   * First and last of the earlier passes whose reward skins it offered again, for a pass without skins of its own: each
   * of its reward levels let the player pick one of the skins those passes gave at that level.
   */
  again?: readonly [from: number, to: number]
  /**
   * The market whose days, picks and wheel these are, for a pass the VN server has not named days for yet; absent for
   * the VN server's own. The VN values replace the row's once they are out, and this goes.
   */
  market?: PassMarket
}

/** A market a pass can open in before the VN server, with where its days and rewards were read. */
export interface PassMarket {
  code: "TW" | "TH" | "ID"
  source: string
}

/** Where the rewards come from, for the page's credit line. */
export const PASS_SEASONS_SOURCE = "https://arenaofvalor.fandom.com/vi/wiki/S%E1%BB%95_s%E1%BB%A9_m%E1%BB%87nh"

/** A word on the passes that changed how the battle pass works, or ran for an event. */
export const PASS_NOTES: Readonly<Record<number, readonly [string, string]>> = {
  1: ["Mùa đầu tiên.", "The first pass."],
  9: ["Mùa đầu tiên chỉ dài 4 tuần thay vì 6.", "The first pass to last 4 weeks instead of 6."],
  11: ["Giảm từ 60 xuống 50 cấp.", "Cut from 60 levels to 50."],
  14: ["Từ mùa này, mỗi mùa chạy trọn một tháng.", "From this pass on, each pass runs one calendar month."],
  24: ["Mùa cuối cùng có 80 cấp.", "The last pass with 80 levels."],
  26: [
    "Cấp 30 và 50 đổi thành phụ kiện của trang phục cấp 60, cấp 40 thành chọn tướng.",
    "Levels 30 and 50 now give accessories for the level 60 skin, level 40 a hero pick.",
  ],
  29: ["Ra mắt cùng đợt hợp tác Bleach.", "Came with the Bleach collaboration."],
  48: ["Chủ đề bóng đá dịp World Cup 2022, thay cho Giáng sinh.", "A football theme for the 2022 World Cup."],
  62: [
    "Mùa cuối trang phục thưởng mang bậc S+ hữu hạn.",
    "The last pass whose reward skins carry the limited S+ tier.",
  ],
  63: [
    "Từ mùa này, trang phục thưởng mang bậc Sổ sứ mệnh của mùa.",
    "From this pass on, reward skins carry the pass's own tier.",
  ],
  70: ["Trùng sinh nhật 8 tuổi của Liên Quân.", "Ran on the game's 8th birthday."],
  74: [
    "Chọn lại trang phục, phụ kiện và hiệu ứng của SSM 63–72.",
    "Pick again the skins, accessories and effects of passes 63–72.",
  ],
  86: [
    "Chọn lại trang phục, phụ kiện và hiệu ứng của SSM 73–83.",
    "Pick again the skins, accessories and effects of passes 73–83.",
  ],
  91: [
    "Sổ của APL 2026: 20% tiền mua sổ chia cho các đội dự giải.",
    "The APL 2026 pass: 20% of sales go to the teams.",
  ],
  96: [
    "Sổ của AIC 2026: 20% tiền mua sổ chia cho các đội dự giải.",
    "The AIC 2026 pass: 20% of sales go to the teams.",
  ],
}

/** Names for passes whose videos name none. */
export const PASS_NAMES: Readonly<Record<number, readonly [string, string]>> = {
  74: ["Hồi Ức 2024", "Memories 2024"],
  86: ["Hồi Ức 2025", "Memories 2025"],
  // The theme as Liquipedia names it in English; the VN titles name it once its film is out.
  97: ["Tidal Surge", "Tidal Surge"],
}

/** A skin of a hero that left the game. The Wiki keeps no page for that hero, so the pass page draws it from here. */
export interface RetiredPassSkin {
  /** The hero's name while it was in the game. */
  heroName: string
  /** The code of the hero that took its place, whose page the skin's look leads to. */
  successor: string
  /** Its wide artwork and a square crop of its face, in the Wiki's media library. */
  art: string
  head: string
  /** Where the artwork was found, credited on its look. */
  source: { label: string; url: string }
}

/** Skins of heroes that left the game, by the reference the season lists give them. */
export const RETIRED_PASS_SKINS: Readonly<Record<string, RetiredPassSkin>> = {
  // vi-only: the VN server's name for Payna Verdant, a pick of pass 2; Helen replaced Payna.
  "payna|Cảnh vệ rừng": {
    heroName: "Payna",
    successor: "helen",
    art: "https://img.athahub.com/assets/9fdad3dc-7a7e-4781-908f-afbed7d6a018/2fbb873a-9ff1-4d00-b08e-12c479eac988.jpg",
    head: "https://img.athahub.com/assets/a7f2286a-a739-4405-84f0-c7be38beef15/95612efa-12dd-4cc5-8b7b-f5a4bf02d101.jpg",
    source: { label: "Liquipedia", url: "https://liquipedia.net/honorofkings/File:Payna_Verdant.jpg" },
  },
}

/** The skin of a hero that left the game that a missing prize names, if it is one. */
export const retiredPassSkin = (heroCode: string, name: string): RetiredPassSkin | undefined =>
  RETIRED_PASS_SKINS[`${heroCode}|${name}`]

// vi-only: skin names of the VN server for skins the Wiki does not have yet
export const PASS_SEASONS: readonly PassSeasonRow[] = [
  {
    number: 1,
    from: "2018-09-03",
    to: "2018-10-28",
    rewards: [
      [1, "tel-annas-thanh-nu-mat-hoi-1"],
      [80, "murad-sieu-viet-1"],
    ],
    picks: [
      [20, ["toro-trung-phong-cam-1", "maloch-ac-ma-dia-nguc-1", "lu-bu-dac-nhiem-swat-1"]],
      [40, ["hero:fennik", "hero:zephys", "hero:lauriel"]],
      [60, ["hero:raz", "hero:xeniel", "hero:lindis"]],
      [70, ["mganga-tiec-banh-keo-1", "fennik-tiec-banh-keo-1", "cresht-ca-can-cap-1", "valhein-dai-cong-tuoc-1"]],
    ],
    wheel: ["zanis-dung-si-do-long-1", "preyta-bang-hoa-long-su-1"],
  },
  {
    number: 2,
    from: "2018-10-29",
    to: "2018-12-09",
    rewards: [
      [1, "arthur-sieu-sao-cricket-1"],
      [60, "hero:riktor"],
    ],
    picks: [
      [null, ["hero:wisp", "hero:ignis", "hero:arum"]],
      [null, ["xeniel-thien-su-huy-diet-1", "tulen-nha-tham-hiem-1", "payna|Cảnh vệ rừng"]],
      [null, ["omen-si-quan-vien-chinh-1", "violet-phi-cong-tre-1", "kriknak-yeu-trung-co-mo-1"]],
      [null, ["grakk-thuyen-truong-rau-do-1", "zuka-gau-nhoi-bong-1", "airi-cam-ve-nguyet-toc-1"]],
    ],
    wheel: ["krixi-xu-so-than-tien-1", "preyta-bang-hoa-long-su-1"],
  },
  {
    number: 3,
    from: "2018-12-10",
    to: "2019-02-03",
    rewards: [
      [1, "krixi-pho-van-nghe-1"],
      [40, "violet-pho-hoc-tap-1"],
      [80, "maloch-dai-tuong-robot-1"],
    ],
    picks: [
      [null, ["hero:rourke", "hero:moren", "hero:roxie"]],
      [null, ["max-hiep-si-nhi-1", "omega-nguoi-may-xanh-1", "butterfly-teen-nu-cong-nghe-1"]],
      [null, ["hero:murad", "hero:amily", "hero:annette"]],
      [null, ["the-flash-flash-tia-chop-tuong-lai-1", "kaine-doi-dia-nguc-1", "yorn-dac-nhiem-swat-1"]],
    ],
    wheel: ["airi-quai-xe-cong-nghe-1", "preyta-bang-hoa-long-su-1", "max-gang-tay-vang-1"],
  },
  {
    number: 4,
    from: "2019-02-04",
    to: "2019-03-17",
    rewards: [
      [1, "annette-xu-so-than-tien-1"],
      [40, "amily-thu-ky-1"],
      [60, "yorn-long-than-soai-1"],
    ],
    picks: [
      [null, ["hero:elsu", "hero:arum", "hero:liliana"]],
      [null, ["kahlii-quang-khan-do-1", "valhein-dai-cong-tuoc-1", "ormarr-giao-vien-the-hinh-1"]],
      [null, ["hero:omen", "hero:y-bneth", "hero:airi"]],
    ],
    wheel: ["veera-co-giao-hac-am-1", "zanis-dung-si-do-long-1"],
  },
  {
    number: 5,
    from: "2019-03-18",
    to: "2019-04-28",
    rewards: [
      [1, "hayate-bach-anh-1"],
      [30, "hero:hayate"],
      [60, "omen-quy-nguyet-tuong-1"],
    ],
    picks: [
      [15, ["veera-goa-phu-gia-kim-1", "butterfly-quan-chua-de-che-1", "thane-mat-vu-1"]],
      [40, ["astrid-sieu-sao-bong-chay-1", "jinnar-da-xoa-vuong-1", "stuart-vua-he-1"]],
      [50, ["hero:marja", "hero:helen", "hero:arduin"]],
    ],
    wheel: ["xeniel-kim-si-dieu-1", "maloch-samurai-tu-si-1", "rourke-biet-doi-sieu-hung-1"],
  },
  {
    number: 6,
    from: "2019-04-29",
    to: "2019-06-09",
    rewards: [
      [1, "errol-vuot-nguc-1"],
      [30, "hero:errol"],
      [60, "zuka-diet-nguyet-nguyen-soai-1"],
    ],
    picks: [
      [15, ["cresht-ca-can-cap-1", "fennik-tiec-banh-keo-1", "mina-tiec-banh-keo-1"]],
      [40, ["mganga-tiec-banh-keo-1", "nakroth-chien-binh-hoa-nguc-1", "zill-loc-dia-nguc-1"]],
      [50, ["hero:grakk", "hero:kriknak", "hero:tulen"]],
    ],
    wheel: ["lu-bu-long-ky-si-1", "natalya-nghe-nhan-lan-1"],
  },
  {
    number: 7,
    from: "2019-06-10",
    to: "2019-07-21",
    rewards: [
      [1, "yena-khuyen-bac-1"],
      [30, "hero:yena"],
      [60, "lindis-nu-vuong-phao-hoa-1"],
    ],
    picks: [
      [15, ["lu-bu-nam-vuong-1", "murad-m-tp-than-tuong-hoc-duong-1", "diaochan-hoa-hau-1"]],
      [40, ["krixi-co-tien-tho-1", "superman-bat-cong-ly-1", "alice-be-gau-tuyet-1"]],
      [50, ["hero:teemee", "hero:roxie", "hero:astrid"]],
    ],
    wheel: ["slimz-chu-tho-ngoc-1", "taara-tiec-bai-bien-1", "kahlii-co-dau-hac-am-1"],
  },
  {
    number: 8,
    from: "2019-07-22",
    to: "2019-09-01",
    rewards: [
      [1, "zip-ga-sieu-quay-1"],
      [30, "hero:zip"],
      [60, "sephera-than-tuong-am-nhac-1"],
    ],
    picks: [
      [15, ["veera-y-ta-bao-loan-1", "taara-hoa-ngoc-nu-de-1", "tel-annas-giam-thi-than-thien-1"]],
      [40, ["natalya-pho-nhay-nhi-nhanh-1", "zuka-giao-su-sung-so-1", "omen-am-tu-dao-1"]],
      [50, ["hero:ilumia", "hero:stuart", "hero:wonder-woman"]],
    ],
    wheel: ["elsu-canh-ve-thao-nguyen-1", "aleister-thieu-nien-hac-am-1"],
  },
  {
    number: 9,
    from: "2019-09-02",
    to: "2019-09-29",
    rewards: [
      [1, "celica-nu-cao-boi-1"],
      [30, "hero:celica"],
      [60, "lauriel-lac-than-1"],
    ],
    picks: [
      [15, ["gildur-phuot-thu-1", "natalya-quy-co-thuy-te-1", "lu-bu-ky-si-am-phu-1"]],
      [40, ["kahlii-kim-co-giao-chu-1", "liliana-than-tuong-am-nhac-1", "hero:skud"]],
      [50, ["hero:superman", "hero:kaine", "hero:the-flash"]],
    ],
    wheel: ["preyta-bang-hoa-long-su-1", "airi-quai-xe-cong-nghe-1"],
  },
  {
    number: 10,
    from: "2019-09-30",
    to: "2019-10-27",
    rewards: [
      [10, "volkath-da-huyet-toc-1"],
      [40, "hero:volkath"],
      [60, "krixi-tieu-yeu-nu-1"],
    ],
    picks: [
      [1, ["baldum-chu-tho-ong-nuoc-1", "wonder-woman-the-chien-1", "kil-groth-canh-ve-bien-1"]],
      [20, ["hero:annette", "hero:cresht", "hero:sephera"]],
      [30, ["lindis-quang-thanh-tien-1", "amily-dac-cong-nhen-do-1", "lauriel-hoa-phuong-hoang-1"]],
      [50, ["hero:ryoma", "hero:kil-groth", "hero:wiro"]],
    ],
    wheel: ["lu-bu-tiec-bai-bien-1", "diaochan-tiec-bai-bien-1", "gildur-tiec-bai-bien-1"],
  },
  {
    number: 11,
    from: "2019-10-28",
    to: "2019-11-27",
    rewards: [
      [30, "hero:eland-orr"],
      [35, "eland-orr-soai-tac-1"],
      [50, "yena-tho-may-man-1"],
    ],
    picks: [
      [20, ["airi-cam-ve-nguyet-toc-1", "the-flash-flash-tia-chop-tuong-lai-1", "xeniel-tong-lanh-tinh-he-1"]],
      [40, ["hero:slimz", "hero:arum", "hero:rourke"]],
    ],
    wheel: ["sephera-than-tuong-am-nhac-1", "liliana-than-tuong-am-nhac-1", "capheny-than-tuong-am-nhac-1"],
  },
  {
    number: 12,
    from: "2019-11-29",
    to: "2019-12-29",
    rewards: [
      [1, "quillen-sao-do-hoc-duong-1"],
      [20, "lauriel-hoa-khoi-giang-sinh-1"],
      [60, "yorn-nam-than-giang-sinh-1"],
    ],
    picks: [
      [10, ["hero:kriknak", "hero:grakk", "hero:zephys"]],
      [30, ["hero:baldum", "hero:zill", "hero:arthur"]],
      [40, ["tel-annas-chung-tinh-tien-1", "arthur-si-tinh-kiem-1", "roxie-ken-ai-tinh-1"]],
      [50, ["hero:lindis", "hero:murad", "hero:omen"]],
    ],
    wheel: ["alice-xu-so-than-tien-1", "slimz-xu-so-than-tien-1", "krixi-xu-so-than-tien-1"],
  },
  {
    number: 13,
    from: "2019-12-30",
    to: "2020-01-31",
    rewards: [
      [1, "hero:dirak"],
      [20, "dirak-canh-ve-bau-troi-1"],
      [60, "amily-tho-may-man-1"],
    ],
    picks: [
      [10, ["qi-tieu-long-1", "diaochan-hoa-hau-1", "quillen-truong-ngoai-khoa-1"]],
      [30, ["hero:moren", "hero:capheny", "hero:florentino"]],
      [40, ["arum-linh-tuong-vu-nu-1", "xeniel-tong-lanh-tinh-he-1", "kahlii-kim-co-giao-chu-1"]],
      [50, ["hero:quillen", "hero:elsu", "hero:d-arcy"]],
    ],
    wheel: ["valhein-vu-khi-toi-thuong-1", "yorn-the-tu-nguyet-toc-1", "liliana-nguyet-mi-ly-1"],
  },
  {
    number: 14,
    from: "2020-02-01",
    to: "2020-02-29",
    rewards: [
      [1, "astrid-to-truong-hoc-duong-1"],
      [20, "airi-my-ho-1"],
      [60, "hayate-ngan-lang-1"],
    ],
    picks: [
      [10, ["hero:ishar", "hero:helen", "hero:annette"]],
      [30, ["hero:yena", "hero:ormarr", "hero:lumburr"]],
      [40, ["ryoma-dai-tuong-nguyet-toc-1", "grakk-thuyen-truong-rau-do-1", "wisp-ech-nhoi-bong-1"]],
      [50, ["hero:riktor", "hero:hayate", "hero:astrid"]],
    ],
    wheel: ["tulen-tan-than-thien-ha-1", "lauriel-thanh-quang-su-1", "zill-cuu-than-thien-ha-1"],
  },
  {
    number: 15,
    from: "2020-03-01",
    to: "2020-03-31",
    rewards: [
      [1, "roxie-tiec-banh-keo-1"],
      [20, "qi-dac-vu-cao-tuyet-1"],
      [60, "wukong-dac-vu-bang-hau-1"],
    ],
    picks: [
      [10, ["hero:alice", "hero:max", "hero:sephera"]],
      [30, ["hero:florentino", "hero:elsu", "hero:roxie"]],
      [40, ["krixi-tiec-bai-bien-1", "murad-do-than-dao-1", "ormarr-giao-vien-the-hinh-1"]],
      [50, ["hero:qi", "hero:superman", "hero:marja"]],
    ],
    wheel: ["annette-than-tuong-am-nhac-1", "moren-linh-cuu-hoa-1", "taara-tiec-bai-bien-1"],
  },
  {
    number: 16,
    from: "2020-04-01",
    to: "2020-04-30",
    rewards: [
      [1, "ilumia-nu-hoang-khi-gioi-1"],
      [20, "liliana-nu-than-f1-1"],
      [60, "arum-tho-may-man-1"],
    ],
    picks: [
      [10, ["hero:ilumia", "hero:azzen-ka", "hero:teemee"]],
      [30, ["hero:chaugnar", "hero:wisp", "hero:liliana"]],
      [40, ["butterfly-quan-chua-de-che-1", "grakk-thuyen-truong-rau-do-1", "wisp-ech-nhoi-bong-1"]],
      [50, ["hero:arum", "hero:the-flash", "hero:capheny"]],
    ],
    wheel: ["quillen-thong-soai-de-che-1", "mina-luoi-hai-hoang-kim-1", "valhein-vu-khi-toi-thuong-1"],
  },
  {
    number: 17,
    from: "2020-05-01",
    to: "2020-05-31",
    rewards: [
      [1, "ishar-tieu-thu-gau-truc-1"],
      [20, "butterfly-cam-y-ve-chu-tuoc-1"],
      [60, "tel-annas-cam-y-ve-phi-ung-1"],
    ],
    picks: [
      [10, ["hero:butterfly", "hero:rourke", "hero:kil-groth"]],
      [30, ["hero:tel-annas", "hero:lauriel", "hero:errol"]],
      [40, ["superman-bat-cong-ly-1", "thane-mat-vu-1", "kaine-doi-dia-nguc-1"]],
      [50, ["hero:yena", "hero:volkath", "hero:ishar"]],
    ],
    wheel: ["riktor-thong-soai-khang-chien-1", "yorn-the-tu-nguyet-toc-1", "maloch-samurai-tu-si-1"],
  },
  {
    number: 18,
    from: "2020-06-01",
    to: "2020-06-30",
    rewards: [
      [1, "taara-tu-lenh-hai-au-1"],
      [20, "yena-chien-binh-nguyet-toc-1"],
      [60, "quillen-huyet-thu-nguyet-toc-1"],
    ],
    picks: [
      [10, ["hero:cresht", "hero:arduin", "hero:sephera"]],
      [30, ["hero:omen", "hero:amily", "hero:yena"]],
      [40, ["amily-dac-cong-nhen-do-1", "ormarr-giao-vien-the-hinh-1", "jinnar-da-xoa-vuong-1"]],
      [50, ["hero:quillen", "hero:lindis", "hero:murad"]],
    ],
    wheel: [
      "zuka-diet-nguyet-nguyen-soai-1",
      "butterfly-nu-quai-noi-loan-1",
      "skud-ta-linh-ma-tuong-1",
      "elsu-chien-binh-bong-toi-1",
    ],
  },
  {
    number: 19,
    from: "2020-07-01",
    to: "2020-07-31",
    rewards: [
      [1, "astrid-than-thoai-hy-lap-1"],
      [20, "annette-tiec-bai-bien-1"],
      [60, "lauriel-tiec-bai-bien-1"],
    ],
    picks: [
      [10, ["hero:omega", "hero:astrid", "hero:y-bneth"]],
      [30, ["hero:annette", "hero:preyta", "hero:helen"]],
      [40, ["lumburr-cu-than-vien-co-1", "arum-linh-tuong-vu-nu-1", "arduin-ta-linh-hiep-sy-1"]],
      [50, ["hero:lauriel", "hero:airi", "hero:qi"]],
    ],
    wheel: ["wukong-ngo-kha-trau-1", "liliana-nguyet-mi-ly-1", "moren-linh-cuu-hoa-1"],
  },
  {
    number: 20,
    from: "2020-08-01",
    to: "2020-08-31",
    rewards: [
      [1, "ata-cao-boi-1"],
      [20, "ryoma-chien-binh-cyborg-1"],
      [60, "diaochan-ta-linh-phap-truong-1"],
    ],
    picks: [
      [10, ["hero:max", "hero:roxie", "hero:thane"]],
      [30, ["hero:ata", "hero:diaochan", "hero:d-arcy"]],
      [40, ["veera-goa-phu-gia-kim-1", "arthur-si-tinh-kiem-1", "roxie-ken-ai-tinh-1"]],
      [50, ["hero:enzo", "hero:riktor", "hero:ryoma"]],
    ],
    wheel: ["taara-tiec-bai-bien-1", "marja-hoa-ngoc-nu-vuong-1", "quillen-dac-cong-mang-xa-1"],
  },
  {
    number: 21,
    from: "2020-09-01",
    to: "2020-09-30",
    rewards: [
      [1, "gildur-dai-vo-su-1"],
      [20, "amily-vo-than-thien-ha-1"],
      [60, "laville-tay-sung-diet-than-1"],
    ],
    picks: [
      [10, ["hero:moren", "hero:kil-groth", "hero:chaugnar"]],
      [30, ["hero:zill", "hero:amily", "hero:arthur"]],
      [40, ["zill-diet-nguyet-tu-si-1", "superman-bat-cong-ly-1", "stuart-vua-he-1"]],
      [50, ["hero:laville", "hero:marja", "hero:florentino"]],
    ],
    wheel: ["tulen-dong-em-dem-1", "annette-than-tuong-am-nhac-1", "yorn-the-tu-nguyet-toc-1"],
  },
  {
    number: 22,
    from: "2020-10-01",
    to: "2020-10-31",
    rewards: [
      [1, "grakk-sumo-1"],
      [20, "alice-tieu-quy-bi-ngo-1"],
      [60, "keera-sat-thu-bi-ngo-1"],
    ],
    picks: [
      [10, ["hero:teemee", "hero:ormarr", "hero:aleister"]],
      [30, ["hero:zip", "hero:celica", "hero:alice"]],
      [40, ["enzo-chien-binh-trang-khuyet-1", "ishar-tieu-thu-keo-ngot-1", "airi-cam-ve-nguyet-toc-1"]],
      [50, ["hero:keera", "hero:lindis", "hero:superman"]],
    ],
    wheel: ["lauriel-thanh-quang-su-1", "zill-cuu-than-thien-ha-1", "wukong-hoa-nhan-kim-tinh-1"],
  },
  {
    number: 23,
    from: "2020-11-01",
    to: "2020-11-30",
    rewards: [
      [1, "paine-phi-vu-the-ky-1"],
      [20, "arthur-hiep-si-trang-khuyet-1"],
      [60, "dirak-phap-su-trang-khuyet-1"],
    ],
    picks: [
      [10, ["hero:xeniel", "hero:tulen", "hero:baldum"]],
      [30, ["hero:grakk", "hero:zuka", "hero:skud"]],
      [40, ["kahlii-kim-co-giao-chu-1", "kriknak-yeu-trung-co-mo-1", "lindis-quang-thanh-tien-1"]],
      [50, ["hero:veres", "hero:slimz", "hero:liliana"]],
    ],
    wheel: ["tulen-tan-than-thien-ha-1", "omen-am-tu-dao-1", "volkath-ma-ky-tu-si-1"],
  },
  {
    number: 24,
    from: "2020-12-01",
    to: "2020-12-31",
    rewards: [
      [1, "xeniel-than-thoai-hy-lap-1"],
      [20, "valhein-hoang-tu-bang-1"],
      [60, "dextra-quan-chua-tuyet-1"],
      [80, "sinestrea-tieu-thu-bang-gia-1"],
    ],
    picks: [
      [10, ["hero:kil-groth", "hero:butterfly", "hero:volkath"]],
      [30, ["hero:zip", "hero:ishar", "hero:alice"]],
      [40, ["tel-annas-chung-tinh-tien-1", "arum-linh-tuong-vu-nu-1", "ormarr-giao-vien-the-hinh-1"]],
      [50, ["hero:fennik", "hero:omen", "hero:wisp"]],
    ],
    wheel: ["airi-kiemono-1", "elsu-chien-binh-bong-toi-1", "moren-linh-cuu-hoa-1"],
  },
  {
    number: 25,
    from: "2021-01-01",
    to: "2021-01-31",
    rewards: [
      [1, "baldum-than-thoai-hy-lap-1"],
      [20, "natalya-bang-tam-than-nu-1"],
      [60, "hayate-kim-ung-sat-thu-1"],
    ],
    picks: [
      [10, ["hero:chaugnar", "hero:kriknak", "hero:baldum"]],
      [30, ["hero:rourke", "hero:natalya", "hero:d-arcy"]],
      [40, ["butterfly-quan-chua-de-che-1", "murad-do-than-dao-1", "lu-bu-dac-nhiem-swat-1"]],
      [50, ["hero:diaochan", "hero:hayate", "hero:riktor"]],
    ],
    wheel: ["wukong-ngo-kha-trau-1", "valhein-vu-khi-toi-thuong-1", "mina-luoi-hai-hoang-kim-1"],
  },
  {
    number: 26,
    from: "2021-02-01",
    to: "2021-02-28",
    rewards: [
      [1, "krixi-than-thoai-hy-lap-1"],
      [20, "yena-giang-vien-tinh-ai-1"],
      [60, "murad-duoc-si-tinh-yeu-1"],
    ],
    picks: [
      [10, ["hero:yena", "hero:errol", "hero:arum"]],
      [40, ["hero:annette", "hero:murad", "hero:astrid"]],
    ],
    wheel: [
      "capheny-than-tuong-am-nhac-1",
      "zuka-diet-nguyet-nguyen-soai-1",
      "liliana-nguyet-mi-ly-1",
      "lauriel-lac-than-1",
      "amily-thu-ky-1",
      "omen-quy-nguyet-tuong-1",
    ],
  },
  {
    number: 27,
    from: "2021-03-01",
    to: "2021-03-31",
    rewards: [
      [1, "sephera-than-thoai-hy-lap-1"],
      [20, "capheny-sieu-cap-tin-tac-1"],
      [60, "raz-sieu-cap-tin-tac-1"],
    ],
    picks: [
      [10, ["hero:max", "hero:quillen", "hero:capheny"]],
      [40, ["hero:raz", "hero:roxie", "hero:ata"]],
    ],
    wheel: [
      "butterfly-nu-quai-noi-loan-1",
      "maloch-samurai-tu-si-1",
      "zill-cuu-than-thien-ha-1",
      "yena-tho-may-man-1",
      "lauriel-hoa-khoi-giang-sinh-1",
      "amily-tho-may-man-1",
    ],
  },
  {
    number: 28,
    from: "2021-04-01",
    to: "2021-04-30",
    rewards: [
      [1, "yorn-than-thoai-hy-lap-1"],
      [20, "nakroth-tiec-bai-bien-1"],
      [60, "keera-tiec-bai-bien-1"],
    ],
    picks: [
      [10, ["hero:nakroth", "hero:grakk", "hero:arthur"]],
      [40, ["hero:keera", "hero:zata", "hero:veres"]],
    ],
    wheel: [
      "marja-hoa-ngoc-nu-vuong-1",
      "lauriel-thanh-quang-su-1",
      "zanis-dung-si-do-long-1",
      "qi-dac-vu-cao-tuyet-1",
      "airi-my-ho-1",
      "ilumia-nu-hoang-khi-gioi-1",
    ],
  },
  {
    number: 29,
    from: "2021-05-01",
    to: "2021-05-31",
    rewards: [
      [1, "annette-nu-sinh-trung-hoc-1"],
      [20, "florentino-ta-long-kiem-si-1"],
      [60, "lu-bu-ichigo-kurosaki-1"],
    ],
    picks: [
      [10, ["hero:kil-groth", "hero:zephys", "hero:florentino"]],
      [40, ["hero:zip", "hero:tulen", "hero:lu-bu"]],
    ],
    wheel: [
      "cresht-dai-su-sushi-1",
      "quillen-dac-cong-mang-xa-1",
      "max-than-dong-sinh-hoa-1",
      "liliana-nu-than-f1-1",
      "hayate-ngan-lang-1",
      "wukong-dac-vu-bang-hau-1",
    ],
  },
  {
    number: 30,
    from: "2021-06-01",
    to: "2021-06-30",
    rewards: [
      [1, "teemee-than-thoai-hy-lap-1"],
      [20, "zata-su-gia-tinh-he-1"],
      [60, "tulen-hoa-than-long-toc-1"],
    ],
    picks: [
      [10, ["hero:teemee", "hero:xeniel", "hero:thane"]],
      [40, ["hero:omen", "hero:qi", "hero:lindis"]],
    ],
    wheel: [
      "airi-kiemono-1",
      "mina-luoi-hai-hoang-kim-1",
      "baldum-liet-hoa-dung-nham-1",
      "butterfly-cam-y-ve-chu-tuoc-1",
      "yena-chien-binh-nguyet-toc-1",
      "astrid-than-thoai-hy-lap-1",
    ],
  },
  {
    number: 31,
    from: "2021-07-01",
    to: "2021-07-31",
    rewards: [
      [1, "max-than-thoai-hy-lap-1"],
      [20, "zuka-manh-ho-1"],
      [60, "violet-lam-tuoc-1"],
    ],
    picks: [
      [10, ["hero:jinnar", "hero:maloch", "hero:liliana"]],
      [40, ["hero:helen", "hero:y-bneth", "hero:diaochan"]],
    ],
    wheel: [
      "tulen-dong-em-dem-1",
      "valhein-vu-khi-toi-thuong-1",
      "d-arcy-do-doc-tinh-he-1",
      "ishar-tieu-thu-gau-truc-1",
      "quillen-huyet-thu-nguyet-toc-1",
      "annette-tiec-bai-bien-1",
    ],
  },
  {
    number: 32,
    from: "2021-08-01",
    to: "2021-08-31",
    rewards: [
      [1, "kahlii-vu-hoi-bong-dem-1"],
      [20, "maloch-vu-hoi-bong-dem-1"],
      [60, "veera-vu-hoi-bong-dem-1"],
    ],
    picks: [
      [10, ["hero:quillen", "hero:azzen-ka", "hero:yena"]],
      [40, ["hero:nakroth", "hero:sephera", "hero:preyta"]],
    ],
    wheel: [
      "yorn-the-tu-nguyet-toc-1",
      "hayate-chien-binh-trang-khuyet-1",
      "volkath-da-huyet-toc-1",
      "taara-tu-lenh-hai-au-1",
      "tel-annas-cam-y-ve-phi-ung-1",
      "lauriel-tiec-bai-bien-1",
    ],
  },
  {
    number: 33,
    from: "2021-09-01",
    to: "2021-09-30",
    rewards: [
      [1, "annette-van-mong-tien-tu-1"],
      [20, "azzen-ka-quy-dien-lang-khach-1"],
      [60, "yorn-pha-van-tien-1"],
    ],
    picks: [
      [10, ["hero:omen", "hero:arum", "hero:paine"]],
      [40, ["hero:dirak", "hero:astrid", "hero:arduin"]],
    ],
    wheel: [
      "riktor-thong-soai-khang-chien-1",
      "tulen-tan-than-thien-ha-1",
      "wukong-hoa-nhan-kim-tinh-1",
      "grakk-sumo-1",
      "amily-vo-than-thien-ha-1",
      "diaochan-ta-linh-phap-truong-1",
    ],
  },
  {
    number: 34,
    from: "2021-10-01",
    to: "2021-10-31",
    rewards: [
      [1, "ishar-le-hoi-ma-quai-1"],
      [20, "paine-cong-tuoc-mau-1"],
      [60, "omen-nhac-si-huyen-thoai-1"],
    ],
    picks: [
      [10, ["hero:sinestrea", "hero:ata", "hero:allain"]],
      [40, ["hero:ilumia", "hero:celica", "hero:bright"]],
    ],
    wheel: [
      "tulen-dong-em-dem-1",
      "liliana-nguyet-mi-ly-1",
      "maloch-samurai-tu-si-1",
      "gildur-dai-vo-su-1",
      "alice-tieu-quy-bi-ngo-1",
      "ryoma-chien-binh-cyborg-1",
    ],
  },
  {
    number: 35,
    from: "2021-11-01",
    to: "2021-11-30",
    rewards: [
      [1, "ignis-thay-te-mat-troi-1"],
      [20, "ilumia-than-mat-troi-1"],
      [60, "allain-than-mat-troi-1"],
    ],
    picks: [
      [10, ["hero:d-arcy", "hero:errol", "hero:kriknak"]],
      [40, ["hero:cresht", "hero:zephys", "hero:omega"]],
    ],
    wheel: [
      "capheny-than-tuong-am-nhac-1",
      "butterfly-nu-quai-noi-loan-1",
      "wukong-ngo-kha-trau-1",
      "laville-tay-sung-diet-than-1",
      "keera-sat-thu-bi-ngo-1",
      "ata-cao-boi-1",
    ],
  },
  {
    number: 36,
    from: "2021-12-01",
    to: "2021-12-31",
    rewards: [
      [1, "rouie-tuan-loc-dang-yeu-1"],
      [20, "ryoma-dac-nhiem-giang-sinh-1"],
      [60, "wisp-may-phat-qua-1"],
    ],
    picks: [
      [10, ["hero:capheny", "hero:airi", "hero:amily"]],
      [40, ["hero:wukong", "hero:volkath", "hero:aleister"]],
    ],
    wheel: [
      "zill-cuu-than-thien-ha-1",
      "lauriel-thanh-quang-su-1",
      "florentino-giam-sat-tinh-he-1",
      "baldum-than-thoai-hy-lap-1",
      "dextra-quan-chua-tuyet-1",
      "arthur-hiep-si-trang-khuyet-1",
    ],
  },
  {
    number: 37,
    from: "2022-01-01",
    to: "2022-01-31",
    rewards: [
      [1, "arduin-chien-binh-co-dai-1"],
      [20, "wukong-te-thien-ma-hau-1"],
      [60, "aleister-am-duong-su-1"],
    ],
    picks: [
      [10, ["hero:baldum", "hero:ishar", "hero:zill"]],
      [40, ["hero:tulen", "hero:enzo", "hero:alice"]],
    ],
    wheel: [
      "ignis-bac-bang-vuong-1",
      "airi-kiemono-1",
      "rourke-biet-doi-sieu-hung-1",
      "natalya-bang-tam-than-nu-1",
      "dirak-phap-su-trang-khuyet-1",
      "xeniel-than-thoai-hy-lap-1",
    ],
  },
  {
    number: 38,
    from: "2022-02-01",
    to: "2022-02-28",
    rewards: [
      [1, "kriknak-bo-canh-cam-1"],
      [20, "lu-bu-than-ngoc-1"],
      [60, "diaochan-than-ngoc-1"],
    ],
    picks: [
      [10, ["hero:rourke", "hero:max", "hero:helen"]],
      [40, ["hero:florentino", "hero:annette", "hero:grakk"]],
    ],
    wheel: [
      "fennik-tuan-loc-lau-linh-1",
      "quillen-dac-cong-mang-xa-1",
      "ryoma-thanh-long-bang-chu-1",
      "hayate-kim-ung-sat-thu-1",
      "valhein-hoang-tu-bang-1",
      "paine-phi-vu-the-ky-1",
    ],
  },
  {
    number: 39,
    from: "2022-03-01",
    to: "2022-03-31",
    rewards: [
      [1, "florentino-xu-so-than-tien-1"],
      [20, "capheny-phi-hanh-gia-1"],
      [60, "annette-phi-hanh-gia-1"],
    ],
    picks: [
      [10, ["hero:elsu", "hero:lu-bu", "hero:murad"]],
      [40, ["hero:zip", "hero:hayate", "hero:moren"]],
    ],
    wheel: [
      "omen-am-tu-dao-1",
      "quillen-thong-soai-de-che-1",
      "yorn-the-tu-nguyet-toc-1",
      "sephera-than-thoai-hy-lap-1",
      "keera-tiec-bai-bien-1",
      "yena-giang-vien-tinh-ai-1",
    ],
  },
  {
    number: 40,
    from: "2022-04-01",
    to: "2022-04-30",
    rewards: [
      [1, "aoi-tiec-bai-bien-1"],
      [20, "liliana-tiec-bai-bien-1"],
      [60, "laville-tiec-bai-bien-1"],
    ],
    picks: [
      [10, ["hero:liliana", "hero:aoi", "hero:veres"]],
      [40, ["hero:laville", "hero:d-arcy", "hero:wisp"]],
    ],
    wheel: [
      "elsu-chien-binh-bong-toi-1",
      "mina-luoi-hai-hoang-kim-1",
      "tulen-tan-than-thien-ha-1",
      "murad-duoc-si-tinh-yeu-1",
      "capheny-sieu-cap-tin-tac-1",
      "yorn-than-thoai-hy-lap-1",
    ],
  },
  {
    number: 41,
    from: "2022-05-01",
    to: "2022-05-31",
    rewards: [
      [1, "wisp-rong-di-bo-1"],
      [20, "errol-huyet-thu-tu-la-1"],
      [60, "zill-phong-than-tu-la-1"],
    ],
    picks: [
      [10, ["hero:the-flash", "hero:errol", "hero:bright"]],
      [40, ["hero:ishar", "hero:ryoma", "hero:zill"]],
    ],
    wheel: [
      "zuka-diet-nguyet-nguyen-soai-1",
      "omen-dao-phu-tan-the-1",
      "max-than-dong-sinh-hoa-1",
      "raz-sieu-cap-tin-tac-1",
      "nakroth-tiec-bai-bien-1",
      "krixi-than-thoai-hy-lap-1",
    ],
  },
  {
    number: 42,
    from: "2022-06-01",
    to: "2022-06-30",
    rewards: [
      [1, "lumburr-may-dao-khoang-1"],
      [20, "ishar-gian-diep-hacker-1"],
      [60, "bright-mat-vu-hacker-1"],
    ],
    picks: [
      [10, ["hero:zata", "hero:rouie", "hero:mina"]],
      [40, ["hero:zanis", "hero:iggy", "hero:cresht"]],
    ],
    wheel: [
      "capheny-than-tuong-am-nhac-1",
      "airi-kiemono-1",
      "marja-hoa-ngoc-nu-vuong-1",
      "skud-ta-linh-ma-tuong-1",
      "d-arcy-do-doc-tinh-he-1",
      "florentino-ta-long-kiem-si-1",
    ],
  },
  {
    number: 43,
    from: "2022-07-01",
    to: "2022-07-31",
    rewards: [
      [1, "rouie-vet-cau-vong-1"],
      [20, "mina-nu-than-ai-cap-1"],
      [60, "volkath-chien-than-ai-cap-1"],
    ],
    picks: [
      [10, ["hero:volkath", "hero:teemee", "hero:wukong"]],
      [40, ["hero:diaochan", "hero:lauriel", "hero:xeniel"]],
    ],
    wheel: [
      "zephys-hiep-si-bi-ngo-1",
      "wukong-sieu-viet-1",
      "riktor-thong-soai-khang-chien-1",
      "zuka-manh-ho-1",
      "tulen-hoa-than-long-toc-1",
      "kahlii-vu-hoi-bong-dem-1",
    ],
  },
  {
    number: 44,
    from: "2022-08-01",
    to: "2022-08-31",
    rewards: [
      [1, "moren-binh-nhi-1"],
      [20, "sinestrea-sinestra-diep-vien-canh-cut-1"],
      [60, "tulen-dai-uy-athanor-1"],
    ],
    picks: [
      [10, ["hero:enzo", "hero:lorion", "hero:murad"]],
      [40, ["hero:airi", "hero:tachi", "hero:nakroth"]],
    ],
    wheel: [
      "d-arcy-do-doc-tinh-he-1",
      "liliana-nguyet-mi-ly-1",
      "max-than-dong-sinh-hoa-1",
      "violet-lam-tuoc-1",
      "maloch-vu-hoi-bong-dem-1",
      "teemee-than-thoai-hy-lap-1",
    ],
  },
  {
    number: 45,
    from: "2022-09-01",
    to: "2022-09-30",
    rewards: [
      [1, "thane-bac-ong-bay-vua-1"],
      [20, "annette-chi-ong-bay-thap-1"],
      [60, "eland-orr-chu-ong-bay-cao-1"],
    ],
    picks: [
      [10, ["hero:tulen", "hero:quillen", "hero:annette"]],
      [40, ["hero:allain", "hero:thane", "hero:capheny"]],
    ],
    wheel: [
      "baldum-liet-hoa-dung-nham-1",
      "omen-dao-phu-tan-the-1",
      "errol-diet-nguyet-tien-phong-1",
      "max-than-thoai-hy-lap-1",
      "zata-su-gia-tinh-he-1",
      "veera-vu-hoi-bong-dem-1",
    ],
  },
  {
    number: 46,
    from: "2022-10-01",
    to: "2022-10-31",
    rewards: [
      [1, "mganga-nha-hoa-hoc-1"],
      [20, "gildur-bac-hoc-thien-tai-1"],
      [60, "krixi-nang-tien-noi-loan-1"],
    ],
    picks: [
      [10, ["hero:thorne", "hero:zata", "hero:lauriel"]],
      [40, ["hero:hayate", "hero:yena", "hero:arum"]],
    ],
    wheel: [
      "hayate-chien-binh-trang-khuyet-1",
      "capheny-kimono-1",
      "veres-gian-diep-tinh-he-1",
      "azzen-ka-quy-dien-lang-khach-1",
      "paine-cong-tuoc-mau-1",
      "ignis-thay-te-mat-troi-1",
    ],
  },
  {
    number: 47,
    from: "2022-11-01",
    to: "2022-11-30",
    rewards: [
      [1, "marja-lam-hai-yeu-hau-1"],
      [20, "taara-lam-hai-chien-nu-1"],
      [60, "aoi-lam-hai-quan-chua-1"],
    ],
    picks: [
      [10, ["hero:laville", "hero:krizzix", "hero:cresht"]],
      [40, ["hero:ryoma", "hero:liliana", "hero:capheny"]],
    ],
    wheel: [
      "quillen-thong-soai-de-che-1",
      "raz-sieu-viet-1",
      "riktor-thong-soai-khang-chien-1",
      "ishar-le-hoi-ma-quai-1",
      "yorn-pha-van-tien-1",
      "ilumia-than-mat-troi-1",
    ],
  },
  {
    number: 48,
    from: "2022-12-01",
    to: "2022-12-31",
    rewards: [
      [1, "zip-vua-san-co-1"],
      [20, "quillen-nguoi-gac-den-1"],
      [60, "aya-mc-soc-nho-1"],
    ],
    picks: [
      [10, ["hero:raz", "hero:astrid", "hero:ignis"]],
      [40, ["hero:wukong", "hero:celica", "hero:maloch"]],
    ],
    wheel: [
      "ryoma-thanh-long-bang-chu-1",
      "lauriel-thanh-quang-su-1",
      "violet-meo-sieu-quay-1",
      "annette-van-mong-tien-tu-1",
      "allain-than-mat-troi-1",
      "omen-nhac-si-huyen-thoai-1",
    ],
  },
  {
    number: 49,
    from: "2023-01-01",
    to: "2023-01-31",
    rewards: [
      [1, "xeniel-hoa-than-tengu-1"],
      [20, "teemee-tanuki-chieu-tai-1"],
      [60, "qi-bup-be-daruma-1"],
    ],
    picks: [
      [10, ["hero:dextra", "hero:yue", "hero:arthur"]],
      [40, ["hero:elsu", "hero:gildur", "hero:paine"]],
    ],
    wheel: [
      "krixi-ho-thien-nga-1",
      "wukong-sieu-viet-1",
      "quillen-hoang-kim-soai-vuong-1",
      "kriknak-bo-canh-cam-1",
      "ryoma-dac-nhiem-giang-sinh-1",
      "aleister-am-duong-su-1",
    ],
  },
  {
    number: 50,
    from: "2023-02-01",
    to: "2023-02-28",
    rewards: [
      [1, "arduin-duong-vao-tim-em-1"],
      [20, "veera-danh-cap-trai-tim-1"],
      [60, "arum-ban-muon-hen-ho-1"],
    ],
    picks: [
      [10, ["hero:natalya", "hero:hayate", "hero:slimz"]],
      [40, ["hero:wukong", "hero:y-bneth", "hero:astrid"]],
    ],
    wheel: [
      "zill-cuu-than-thien-ha-1",
      "elsu-guitar-tinh-ai-1",
      "florentino-giam-sat-tinh-he-1",
      "wukong-te-thien-ma-hau-1",
      "rouie-tuan-loc-dang-yeu-1",
      "diaochan-than-ngoc-1",
    ],
  },
  {
    number: 51,
    from: "2023-03-01",
    to: "2023-03-31",
    rewards: [
      [1, "wisp-co-be-but-chi-1"],
      [20, "ishar-rong-be-bu-1"],
      [60, "helen-hong-lien-tien-tu-1"],
    ],
    picks: [
      [10, ["hero:elsu", "hero:allain", "hero:ilumia"]],
      [40, ["hero:taara", "hero:zephys", "hero:dirak"]],
    ],
    wheel: [
      "violet-meo-sieu-quay-1",
      "tel-annas-vu-khuc-yeu-ho-1",
      "annette-than-tuong-am-nhac-1",
      "arduin-chien-binh-co-dai-1",
      "lu-bu-than-ngoc-1",
      "wisp-may-phat-qua-1",
    ],
  },
  {
    number: 52,
    from: "2023-04-01",
    to: "2023-04-30",
    rewards: [
      [1, "skud-cuu-ho-1"],
      [20, "veres-tiec-bai-bien-1"],
      [60, "thorne-tiec-bai-bien-1"],
    ],
    picks: [
      [10, ["hero:baldum", "hero:rourke", "hero:mganga"]],
      [40, ["hero:errol", "hero:maloch", "hero:violet"]],
    ],
    wheel: [
      "volkath-ma-ky-tu-si-1",
      "quillen-dac-cong-mang-xa-1",
      "maloch-samurai-tu-si-1",
      "zill-phong-than-tu-la-1",
      "liliana-tiec-bai-bien-1",
      "florentino-xu-so-than-tien-1",
    ],
  },
  {
    number: 53,
    from: "2023-05-01",
    to: "2023-05-31",
    rewards: [
      [1, "errol-sat-thu-mafia-1"],
      [20, "aoi-tieu-thu-mafia-1"],
      [60, "grakk-can-ve-mafia-1"],
    ],
    picks: [
      [10, ["hero:eland-orr", "hero:nakroth", "hero:diaochan"]],
      [40, ["hero:yan", "hero:zip", "hero:ata"]],
    ],
    wheel: [
      "airi-tiec-bai-bien-1",
      "krixi-tiec-bai-bien-1",
      "grakk-tiec-bai-bien-1",
      "annette-phi-hanh-gia-1",
      "aoi-tiec-bai-bien-1",
      "wisp-rong-di-bo-1",
    ],
  },
  {
    number: 54,
    from: "2023-06-01",
    to: "2023-06-30",
    rewards: [
      [1, "marja-yeu-nu-san-moi-1"],
      [20, "aleister-mat-vu-than-tham-1"],
      [60, "lindis-dac-vu-than-tham-1"],
    ],
    picks: [
      [10, ["hero:ryoma", "hero:capheny", "hero:kriknak"]],
      [40, ["hero:nakroth", "hero:tulen", "hero:lauriel"]],
    ],
    wheel: [
      "zephys-hiep-si-bi-ngo-1",
      "laville-xa-than-tinh-ve-1",
      "skud-ta-linh-ma-tuong-1",
      "errol-huyet-thu-tu-la-1",
      "capheny-phi-hanh-gia-1",
      "laville-tiec-bai-bien-1",
    ],
  },
  {
    number: 55,
    from: "2023-07-01",
    to: "2023-07-31",
    rewards: [
      [1, "preyta-ma-doc-huyet-long-1"],
      [20, "murad-huyet-hoa-cuong-do-1"],
      [60, "mganga-doc-toan-than-1"],
    ],
    picks: [
      [10, ["hero:raz", "hero:wukong", "hero:annette"]],
      [40, ["hero:ishar", "hero:florentino", "hero:volkath"]],
    ],
    wheel: [
      "yorn-soai-ca-hoc-duong-1",
      "raz-sieu-viet-1",
      "wukong-hoa-nhan-kim-tinh-1",
      "lumburr-may-dao-khoang-1",
      "volkath-chien-than-ai-cap-1",
      "sinestrea-sinestra-diep-vien-canh-cut-1",
    ],
  },
  {
    number: 56,
    from: "2023-08-01",
    to: "2023-08-31",
    rewards: [
      [1, "d-arcy-chan-nhan-1"],
      [20, "fennik-phi-ho-an-si-1"],
      [60, "hayate-manh-ho-kim-cang-1"],
    ],
    picks: [
      [10, ["hero:enzo", "hero:helen", "hero:laville"]],
      [40, ["hero:veres", "hero:jinnar", "hero:airi"]],
    ],
    wheel: [
      "zephys-hiep-si-bi-ngo-1",
      "capheny-kimono-1",
      "ryoma-thanh-long-bang-chu-1",
      "rouie-vet-cau-vong-1",
      "bright-mat-vu-hacker-1",
      "tulen-dai-uy-athanor-1",
    ],
  },
  {
    number: 57,
    from: "2023-09-01",
    to: "2023-09-30",
    rewards: [
      [1, "toro-bach-mao-nguu-1"],
      [20, "paine-o-thuoc-dai-hiep-1"],
      [60, "tel-annas-o-thuoc-tien-nu-1"],
    ],
    picks: [
      [10, ["hero:murad", "hero:maloch", "hero:veera"]],
      [40, ["hero:cresht", "hero:lu-bu", "hero:kil-groth"]],
    ],
    wheel: [
      "marja-hoa-ngoc-nu-vuong-1",
      "omen-dao-phu-tan-the-1",
      "ignis-bac-bang-vuong-1",
      "mina-nu-than-ai-cap-1",
      "moren-binh-nhi-1",
      "ishar-gian-diep-hacker-1",
    ],
  },
  {
    number: 58,
    from: "2023-10-01",
    to: "2023-10-31",
    rewards: [
      [1, "sephera-co-thu-thu-1"],
      [20, "annette-tien-tri-tap-su-1"],
      [60, "tulen-giam-thi-sam-set-1"],
    ],
    picks: [
      [10, ["hero:iggy", "hero:yue", "hero:yena"]],
      [40, ["hero:zill", "hero:teeri", "hero:airi"]],
    ],
    wheel: [
      "zanis-quy-cong-tu-1",
      "wukong-sieu-viet-1",
      "max-than-dong-sinh-hoa-1",
      "marja-lam-hai-yeu-hau-1",
      "eland-orr-chu-ong-bay-cao-1",
      "gildur-bac-hoc-thien-tai-1",
    ],
  },
  {
    number: 59,
    from: "2023-11-01",
    to: "2023-11-30",
    rewards: [
      [1, "lumburr-ve-binh-hoa-diem-1"],
      [20, "tachi-xich-long-hoa-diem-1"],
      [60, "yue-vu-phien-hoa-diem-1"],
    ],
    picks: [
      [10, ["hero:amily", "hero:quillen", "hero:diaochan"]],
      [40, ["hero:y-bneth", "hero:sinestrea", "hero:enzo"]],
    ],
    wheel: [
      "skud-ta-linh-ma-tuong-1",
      "capheny-kimono-1",
      "ormarr-thong-thoa-thich-1",
      "thane-bac-ong-bay-vua-1",
      "krixi-nang-tien-noi-loan-1",
      "taara-lam-hai-chien-nu-1",
    ],
  },
  {
    number: 60,
    from: "2023-12-01",
    to: "2023-12-31",
    rewards: [
      [1, "celica-bang-lam-phao-thu-1"],
      [20, "arthur-bang-lam-kiem-ve-1"],
      [60, "natalya-bang-lam-nu-soai-1"],
    ],
    picks: [
      [10, ["hero:sephera", "hero:ormarr", "hero:omen"]],
      [40, ["hero:hayate", "hero:yena", "hero:ilumia"]],
    ],
    wheel: [
      "omen-am-tu-dao-1",
      "laville-xa-than-tinh-ve-1",
      "fennik-phi-hanh-gia-1",
      "mganga-nha-hoa-hoc-1",
      "aoi-lam-hai-quan-chua-1",
      "annette-chi-ong-bay-thap-1",
    ],
  },
  {
    number: 61,
    from: "2024-01-01",
    to: "2024-01-31",
    rewards: [
      [1, "astrid-xu-so-dieu-ky-1"],
      [20, "helen-xu-so-dieu-ky-1"],
      [60, "alice-xu-so-dieu-ky-1"],
    ],
    picks: [
      [10, ["hero:maloch", "hero:gildur", "hero:elsu"]],
      [40, ["hero:florentino", "hero:allain", "hero:enzo"]],
    ],
    wheel: [
      "omen-chien-binh-trang-khuyet-1",
      "raz-sieu-viet-1",
      "capheny-than-tuong-am-nhac-1",
      "quillen-nguoi-gac-den-1",
      "veera-danh-cap-trai-tim-1",
      "xeniel-hoa-than-tengu-1",
    ],
  },
  {
    number: 62,
    from: "2024-02-01",
    to: "2024-02-29",
    rewards: [
      [1, "marja-chu-hon-1"],
      [20, "allain-tinh-yeu-noi-loan-1"],
      [60, "butterfly-tinh-yeu-noi-loan-1"],
    ],
    picks: [
      [10, ["hero:allain", "hero:astrid", "hero:tulen"]],
      [40, ["hero:liliana", "hero:veres", "hero:rouie"]],
    ],
    wheel: [
      "baldum-liet-hoa-dung-nham-1",
      "elsu-guitar-tinh-ai-1",
      "mina-luoi-hai-hoang-kim-1",
      "arum-ban-muon-hen-ho-1",
      "teemee-tanuki-chieu-tai-1",
      "zip-vua-san-co-1",
    ],
  },
  {
    number: 63,
    from: "2024-03-01",
    to: "2024-03-31",
    rewards: [
      [1, "ata-ga-mo-1"],
      [20, "bright-vua-ve-nhi-1"],
      [60, "capheny-vua-tro-choi-1"],
    ],
    picks: [
      [10, ["hero:ata", "hero:bright", "hero:xeniel"]],
      [40, ["hero:capheny", "hero:grakk", "hero:elsu"]],
    ],
    wheel: [
      "sephera-chiem-tinh-gia-1",
      "riktor-kiem-than-susanoo-1",
      "liliana-than-tuong-am-nhac-1",
      "arduin-duong-vao-tim-em-1",
      "aya-mc-soc-nho-1",
      "qi-bup-be-daruma-1",
    ],
  },
  {
    number: 64,
    from: "2024-04-01",
    to: "2024-04-30",
    rewards: [
      [1, "ilumia-trong-tai-1"],
      [20, "sinestrea-giac-mong-bien-xanh-1"],
      [60, "zuka-ngu-ong-dac-loi-1"],
    ],
    picks: [
      [10, ["hero:errol", "hero:alice", "hero:omen"]],
      [40, ["hero:rourke", "hero:cresht", "hero:liliana"]],
    ],
    wheel: [
      "thorne-gia-kim-thuat-su-1",
      "tel-annas-vu-khuc-yeu-ho-1",
      "aoi-hoang-kim-cong-chua-1",
      "grakk-can-ve-mafia-1",
      "ishar-rong-be-bu-1",
      "skud-cuu-ho-1",
    ],
  },
  {
    number: 65,
    from: "2024-05-01",
    to: "2024-05-31",
    rewards: [
      [1, "jinnar-kim-giac-1"],
      [20, "aoi-sat-thu-da-ung-1"],
      [60, "grakk-thu-ve-da-ung-1"],
    ],
    picks: [
      [10, ["hero:teeri", "hero:nakroth", "hero:wukong"]],
      [40, ["hero:aleister", "hero:jinnar", "hero:diaochan"]],
    ],
    wheel: [
      "alice-be-gau-tuyet-1",
      "quillen-dac-cong-mang-xa-1",
      "astrid-sieu-sao-bong-chay-1",
      "thorne-tiec-bai-bien-1",
      "helen-hong-lien-tien-tu-1",
      "errol-sat-thu-mafia-1",
    ],
  },
  {
    number: 66,
    from: "2024-06-01",
    to: "2024-06-30",
    rewards: [
      [1, "rourke-canh-sat-truong-1"],
      [20, "alice-oc-que-tinh-nghich-1"],
      [60, "teeri-oc-que-ngot-ngao-1"],
    ],
    picks: [
      [10, ["hero:xeniel", "hero:iggy", "hero:bijan"]],
      [40, ["hero:toro", "hero:ilumia", "hero:arduin"]],
    ],
    wheel: [
      "lindis-quang-thanh-tien-1",
      "capheny-kimono-1",
      "ilumia-thien-nu-ao-dai-1",
      "wisp-rong-di-bo-1",
      "veres-tiec-bai-bien-1",
      "aoi-tieu-thu-mafia-1",
    ],
  },
  {
    number: 67,
    from: "2024-07-01",
    to: "2024-07-31",
    rewards: [
      [1, "xeniel-tay-trong-ngang-tang-1"],
      [20, "iggy-tieng-thet-hon-mang-1"],
      [60, "bijan-dap-vo-cay-dan-1"],
    ],
    picks: [
      [10, ["hero:aya", "hero:arduin", "hero:lu-bu"]],
      [40, ["hero:erin", "hero:ata", "hero:diaochan"]],
    ],
    wheel: [
      "murad-do-than-dao-1",
      "omen-dao-phu-tan-the-1",
      "enzo-chien-binh-trang-khuyet-1",
      "aleister-mat-vu-than-tham-1",
      "mganga-doc-toan-than-1",
      "d-arcy-chan-nhan-1",
    ],
  },
  {
    number: 68,
    from: "2024-08-01",
    to: "2024-08-31",
    rewards: [
      [1, "zephys-nghe-nhan-do-choi-1"],
      [20, "aleister-ac-nhan-do-choi-1"],
      [60, "murad-chien-binh-do-choi-1"],
    ],
    picks: [
      [10, ["hero:taara", "hero:helen", "hero:slimz"]],
      [40, ["hero:zanis", "hero:natalya", "hero:arum"]],
    ],
    wheel: [
      "zill-diet-nguyet-tu-si-1",
      "raz-sieu-viet-1",
      "lumburr-cu-than-vien-co-1",
      "preyta-ma-doc-huyet-long-1",
      "lindis-dac-vu-than-tham-1",
      "fennik-phi-ho-an-si-1",
    ],
  },
  {
    number: 69,
    from: "2024-09-01",
    to: "2024-09-30",
    rewards: [
      [1, "tachi-than-phong-ho-ve-1"],
      [20, "qi-than-phong-hiep-nu-1"],
      [60, "arum-than-phong-thong-linh-1"],
    ],
    picks: [
      [10, ["hero:liliana", "hero:sephera", "hero:rouie"]],
      [40, ["hero:yorn", "hero:jinnar", "hero:mganga"]],
    ],
    wheel: [
      "raz-bang-quyen-quan-quan-1",
      "laville-xa-than-tinh-ve-1",
      "sephera-chiem-tinh-gia-1",
      "marja-yeu-nu-san-moi-1",
      "murad-huyet-hoa-cuong-do-1",
      "hayate-manh-ho-kim-cang-1",
    ],
  },
  {
    number: 70,
    from: "2024-10-01",
    to: "2024-10-31",
    rewards: [
      [1, "jinnar-ma-thuat-si-1"],
      [20, "mganga-den-than-hau-dau-1"],
      [60, "airi-bup-be-mong-mi-1"],
    ],
    picks: [
      [10, ["hero:tulen", "hero:mina", "hero:zanis"]],
      [40, ["hero:diaochan", "hero:ilumia", "hero:bright"]],
    ],
    wheel: [
      "hayate-quy-dien-1",
      "yorn-long-than-soai-1",
      "quillen-hoang-kim-soai-vuong-1",
      "annette-tien-tri-tap-su-1",
      "paine-o-thuoc-dai-hiep-1",
      "lumburr-ve-binh-hoa-diem-1",
    ],
  },
  {
    number: 71,
    from: "2024-11-01",
    to: "2024-11-30",
    rewards: [
      [1, "max-khong-treu-ban-1"],
      [20, "zata-xich-huyet-ba-tuoc-1"],
      [60, "mina-xich-huyet-diem-quy-1"],
    ],
    picks: [
      [10, ["hero:teemee", "hero:nakroth", "hero:yue"]],
      [40, ["hero:elsu", "hero:ming", "hero:max"]],
    ],
    wheel: [
      "astrid-sieu-sao-bong-chay-1",
      "liliana-nguyet-mi-ly-1",
      "grakk-tiec-bai-bien-1",
      "tel-annas-o-thuoc-tien-nu-1",
      "sephera-co-thu-thu-1",
      "tachi-xich-long-hoa-diem-1",
    ],
  },
  {
    number: 72,
    from: "2024-12-01",
    to: "2024-12-31",
    rewards: [
      [1, "teemee-lau-nam-1"],
      [20, "y-bneth-titan-bang-gia-1"],
      [60, "yue-nu-hoang-bang-gia-1"],
    ],
    picks: [
      [10, ["hero:capheny", "hero:yena", "hero:aya"]],
      [40, ["hero:ilumia", "hero:erin", "hero:zanis"]],
    ],
    wheel: [
      "aoi-hoang-kim-cong-chua-1",
      "omen-dao-phu-tan-the-1",
      "laville-kim-quy-than-vuong-1",
      "yue-vu-phien-hoa-diem-1",
      "tulen-giam-thi-sam-set-1",
      "toro-bach-mao-nguu-1",
    ],
  },
  {
    number: 73,
    from: "2025-01-01",
    to: "2025-01-31",
    rewards: [
      [1, "krizzix-truong-lao-1"],
      [20, "d-arcy-tong-do-chan-ly-1"],
      [60, "keera-mon-do-xao-quyet-1"],
    ],
    picks: [
      [10, ["hero:qi", "hero:volkath", "hero:dirak"]],
      [40, ["hero:enzo", "hero:elsu", "hero:eland-orr"]],
    ],
    wheel: [
      "celica-dem-cuu-1",
      "capheny-kimono-1",
      "tachi-dao-khach-vo-tinh-1",
      "natalya-bang-lam-nu-soai-1",
      "marja-chu-hon-1",
      "helen-xu-so-dieu-ky-1",
    ],
  },
  {
    number: 74,
    from: "2025-02-01",
    to: "2025-02-28",
    again: [63, 72],
    rewards: [],
    picks: [
      [10, ["hero:krixi", "hero:eland-orr", "hero:zip"]],
      [40, ["hero:tachi", "hero:rouie", "hero:zill"]],
    ],
    wheel: [
      "bijan-hoang-kim-co-giap-1",
      "wukong-than-giap-xich-diem-1",
      "tel-annas-thien-vu-than-long-1",
      "zata-chi-ton-ta-phuong-1",
      "sephera-bach-nhan-ngan-linh-1",
      "celica-bang-lam-phao-thu-1",
      "butterfly-tinh-yeu-noi-loan-1",
      "alice-xu-so-dieu-ky-1",
    ],
  },
  {
    number: 75,
    from: "2025-03-01",
    to: "2025-03-31",
    rewards: [
      [1, "lindis-linh-hoa-than-nu-1"],
      [20, "slimz-linh-hoa-dao-si-1"],
      [60, "kahlii-linh-hoa-than-nu-1"],
    ],
    picks: [
      [10, ["hero:dextra", "hero:paine", "hero:arum"]],
      [40, ["hero:ilumia", "hero:teeri", "hero:quillen"]],
    ],
    wheel: [
      "lindis-quang-thanh-tien-1",
      "raz-sieu-viet-1",
      "jinnar-hoa-nhan-ma-vuong-1",
      "arthur-bang-lam-kiem-ve-1",
      "allain-tinh-yeu-noi-loan-1",
      "astrid-xu-so-dieu-ky-1",
    ],
  },
  {
    number: 76,
    from: "2025-04-01",
    to: "2025-04-30",
    rewards: [
      [1, "dextra-dao-thien-duong-1"],
      [20, "celica-vit-luot-bot-bien-1"],
      [60, "enzo-ca-heo-banh-choe-1"],
    ],
    picks: [
      [10, ["hero:zuka", "hero:veres", "hero:zephys"]],
      [40, ["hero:florentino", "hero:lorion", "hero:wisp"]],
    ],
    wheel: [
      "xeniel-tong-lanh-tinh-he-1",
      "riktor-kiem-than-susanoo-1",
      "fennik-phi-hanh-gia-1",
      "bright-vua-ve-nhi-1",
      "zuka-ngu-ong-dac-loi-1",
      "jinnar-kim-giac-1",
    ],
  },
  {
    number: 77,
    from: "2025-05-01",
    to: "2025-05-31",
    rewards: [
      [1, "moren-tho-cat-cap-1"],
      [20, "errol-di-nhan-tinh-he-1"],
      [60, "lorion-giao-chu-tinh-he-1"],
    ],
    picks: [
      [10, ["hero:baldum", "hero:roxie", "hero:fennik"]],
      [40, ["hero:bijan", "hero:rouie", "hero:thane"]],
    ],
    wheel: [
      "yorn-long-than-soai-1",
      "allain-bach-kiem-si-1",
      "tachi-dao-khach-vo-tinh-1",
      "ata-ga-mo-1",
      "sinestrea-giac-mong-bien-xanh-1",
      "grakk-thu-ve-da-ung-1",
    ],
  },
  {
    number: 78,
    from: "2025-06-01",
    to: "2025-06-30",
    rewards: [
      [1, "baldum-soi-quang-khan-do-1"],
      [20, "roxie-bach-tuyet-ky-la-1"],
      [60, "fennik-roi-go-tinh-quai-1"],
    ],
    picks: [
      [10, ["hero:yena", "hero:riktor", "hero:rourke"]],
      [40, ["hero:stuart", "hero:laville", "hero:zanis"]],
    ],
    wheel: [
      "wisp-ech-nhoi-bong-1",
      "quillen-dac-cong-mang-xa-1",
      "thorne-gia-kim-thuat-su-1",
      "capheny-vua-tro-choi-1",
      "ilumia-trong-tai-1",
      "aoi-sat-thu-da-ung-1",
    ],
  },
  {
    number: 79,
    from: "2025-07-01",
    to: "2025-07-31",
    rewards: [
      [1, "rourke-thanh-ve-1"],
      [20, "riktor-tong-lanh-thien-than-1"],
      [60, "yena-than-su-kieu-diem-1"],
    ],
    picks: [
      [10, ["hero:hayate", "hero:yorn", "hero:toro"]],
      [40, ["hero:bolt-baron", "hero:keera", "hero:ryoma"]],
    ],
    wheel: [
      "veera-goa-phu-gia-kim-1",
      "violet-than-long-ty-ty-1",
      "airi-cam-ve-nguyet-toc-1",
      "teeri-oc-que-ngot-ngao-1",
      "iggy-tieng-thet-hon-mang-1",
      "zephys-nghe-nhan-do-choi-1",
    ],
  },
  {
    number: 80,
    from: "2025-08-01",
    to: "2025-08-31",
    rewards: [
      [1, "ormarr-quy-ve-1"],
      [20, "sinestrea-nu-quy-say-ngu-1"],
      [60, "ryoma-thong-lanh-quy-binh-1"],
    ],
    picks: [
      [10, ["hero:zanis", "hero:mina", "hero:allain"]],
      [40, ["hero:stuart", "hero:capheny", "hero:d-arcy"]],
    ],
    wheel: [
      "yue-chiem-tinh-gia-1",
      "bijan-hoang-kim-co-giap-1",
      "tachi-dao-khach-vo-tinh-1",
      "xeniel-tay-trong-ngang-tang-1",
      "alice-oc-que-tinh-nghich-1",
      "aleister-ac-nhan-do-choi-1",
    ],
  },
  {
    number: 81,
    from: "2025-09-01",
    to: "2025-09-30",
    rewards: [
      [1, "xeniel-cam-ve-1"],
      [20, "mina-cam-y-ve-kim-o-1"],
      [60, "allain-cam-y-ve-xich-ho-1"],
    ],
    picks: [
      [10, ["hero:volkath", "hero:slimz", "hero:alice"]],
      [40, ["hero:kil-groth", "hero:astrid", "hero:skud"]],
    ],
    wheel: [
      "thorne-gia-kim-thuat-su-1",
      "riktor-kiem-than-susanoo-1",
      "eland-orr-sieu-tham-tu-1",
      "rourke-canh-sat-truong-1",
      "bijan-dap-vo-cay-dan-1",
      "murad-chien-binh-do-choi-1",
    ],
  },
  {
    number: 82,
    from: "2025-10-01",
    to: "2025-10-31",
    rewards: [
      [1, "kil-groth-hung-than-bien-sau-1"],
      [20, "skud-quai-than-thuy-vuc-1"],
      [60, "ilumia-hai-nu-oan-linh-1"],
    ],
    picks: [
      [10, ["hero:jinnar", "hero:qi", "hero:iggy"]],
      [40, ["hero:helen", "hero:veres", "hero:zata"]],
    ],
    wheel: [
      "murad-do-than-dao-1",
      "capheny-kimono-1",
      "kahlii-kim-co-giao-chu-1",
      "arum-than-phong-thong-linh-1",
      "airi-bup-be-mong-mi-1",
      "max-khong-treu-ban-1",
    ],
  },
  {
    number: 83,
    from: "2025-11-01",
    to: "2025-11-30",
    rewards: [
      [1, "wisp-tieu-ronin-1"],
      [20, "omega-samurai-co-hoa-1"],
      [60, "enzo-shinobi-doat-menh-1"],
    ],
    picks: [
      [10, ["hero:cresht", "hero:d-arcy", "hero:dextra"]],
      [40, ["hero:quillen", "hero:raz", "hero:riktor"]],
    ],
    wheel: [
      "nakroth-bboy-cong-nghe-1",
      "yorn-long-than-soai-1",
      "kriknak-yeu-trung-co-mo-1",
      "mganga-den-than-hau-dau-1",
      "tachi-than-phong-ho-ve-1",
      "mina-xich-huyet-diem-quy-1",
    ],
  },
  {
    number: 84,
    from: "2025-12-01",
    to: "2025-12-31",
    rewards: [
      [1, "helen-tro-ly-nghe-si-1"],
      [20, "zata-idol-giang-sinh-1"],
      [60, "veres-idol-giang-sinh-1"],
    ],
    picks: [
      [10, ["hero:chaugnar", "hero:bonnie", "hero:errol"]],
      [40, ["hero:aya", "hero:yue", "hero:natalya"]],
    ],
    wheel: [
      "capheny-quan-nhac-mildar-1",
      "lauriel-phi-thien-1",
      "bijan-chien-binh-sa-mac-1",
      "jinnar-ma-thuat-si-1",
      "qi-than-phong-hiep-nu-1",
      "zata-xich-huyet-ba-tuoc-1",
    ],
  },
  {
    number: 85,
    from: "2026-01-01",
    to: "2026-01-31",
    rewards: [
      [1, "bonnie-tan-binh-pixel-1"],
      [20, "chaugnar-ac-mong-arcade-1"],
      [60, "errol-dung-si-pixel-1"],
    ],
    picks: [
      [10, ["hero:omen", "hero:grakk", "hero:diaochan"]],
      [40, ["hero:lauriel", "hero:dolia", "hero:marja"]],
    ],
    wheel: [
      "allain-bach-kiem-si-1",
      "raz-sieu-viet-1",
      "kil-groth-chu-linh-chi-1",
      "teemee-lau-nam-1",
      "keera-mon-do-xao-quyet-1",
      "kahlii-linh-hoa-than-nu-1",
    ],
  },
  {
    number: 86,
    from: "2026-02-01",
    to: "2026-02-28",
    again: [73, 83],
    rewards: [],
    picks: [
      [10, ["hero:max", "hero:astrid", "hero:kriknak"]],
      [40, ["hero:tachi", "hero:rouie", "hero:zill"]],
    ],
    wheel: [
      "yorn-ve-binh-ngan-ha-1",
      "elsu-tran-thien-phi-ho-1",
      "tulen-tieu-dao-vu-than-1",
      "butterfly-thanh-nu-khoi-nguyen-1",
      "valhein-de-nhat-than-tham-1",
      "krizzix-truong-lao-1",
      "y-bneth-titan-bang-gia-1",
      "slimz-linh-hoa-dao-si-1",
    ],
  },
  {
    number: 87,
    from: "2026-03-01",
    to: "2026-03-31",
    rewards: [
      [1, "celica-ao-thuat-gia-1"],
      [20, "zip-tieu-quai-ganh-xiec-1"],
      [60, "ishar-doan-truong-tap-ky-1"],
    ],
    picks: [
      [10, ["hero:wisp", "hero:ormarr", "hero:aleister"]],
      [40, ["hero:lindis", "hero:murad", "hero:zuka"]],
    ],
    wheel: [
      "grakk-tiec-bai-bien-1",
      "lauriel-thanh-quang-su-1",
      "zata-than-mat-troi-1",
      "yue-nu-hoang-bang-gia-1",
      "d-arcy-tong-do-chan-ly-1",
      "lindis-linh-hoa-than-nu-1",
    ],
  },
  {
    number: 88,
    from: "2026-04-01",
    to: "2026-04-30",
    rewards: [
      [1, "astrid-tiec-bai-bien-1"],
      [20, "mina-tiec-bai-bien-1"],
      [60, "tel-annas-tiec-bai-bien-1"],
    ],
    picks: [
      [10, ["hero:volkath", "hero:billow", "hero:zill"]],
      [40, ["hero:yue", "hero:errol", "hero:wisp"]],
    ],
    wheel: [
      "tel-annas-vu-khuc-yeu-ho-1",
      "aoi-hoang-kim-cong-chua-1",
      "hayate-bach-vo-thuong-1",
      "enzo-ca-heo-banh-choe-1",
      "lorion-giao-chu-tinh-he-1",
      "baldum-soi-quang-khan-do-1",
    ],
  },
  {
    number: 89,
    from: "2026-05-01",
    to: "2026-05-31",
    rewards: [
      [1, "raz-le-hoi-te-nuoc-1"],
      [20, "teeri-le-hoi-te-nuoc-1"],
      [60, "arum-chi-dai-gangster-1"],
    ],
    picks: [
      [10, ["hero:aoi", "hero:cresht", "hero:nakroth"]],
      [40, ["hero:tachi", "hero:zephys", "hero:natalya"]],
    ],
    wheel: [
      "lorion-hoa-van-ta-than-1",
      "laville-xa-than-tinh-ve-1",
      "d-arcy-tien-si-thien-tai-1",
      "dextra-dao-thien-duong-1",
      "errol-di-nhan-tinh-he-1",
      "fennik-roi-go-tinh-quai-1",
    ],
  },
  {
    number: 90,
    from: "2026-06-01",
    to: "2026-06-30",
    rewards: [
      [1, "arduin-cu-than-bien-may-1"],
      [20, "y-bneth-dai-thu-am-nhac-1"],
      [60, "erin-nhac-cong-phieu-du-1"],
    ],
    picks: [
      [10, ["hero:keera", "hero:slimz", "hero:raz"]],
      [40, ["hero:thane", "hero:tulen", "hero:volkath"]],
    ],
    wheel: [
      "riktor-kiem-than-susanoo-1",
      "veres-men-lam-hon-gom-1",
      "teeri-thuyen-truong-song-luan-1",
      "celica-vit-luot-bot-bien-1",
      "moren-tho-cat-cap-1",
      "roxie-bach-tuyet-ky-la-1",
    ],
  },
  {
    number: 91,
    from: "2026-07-01",
    to: "2026-07-31",
    rewards: [
      [1, "teemee-fan-cuong-esports-1"],
      [20, "iggy-dai-chien-bung-no-1"],
      [60, "raz-dai-chien-bung-no-1"],
    ],
    picks: [
      [10, ["hero:paine", "hero:natalya", "hero:butterfly"]],
      [40, ["hero:hayate", "hero:florentino", "hero:krizzix"]],
    ],
    wheel: [
      "tachi-dao-khach-vo-tinh-1",
      "tulen-tan-nien-ve-than-1",
      "hayate-bong-nguoi-duoi-trang-1",
      "yena-than-su-kieu-diem-1",
      "sinestrea-nu-quy-say-ngu-1",
      "xeniel-cam-ve-1",
    ],
  },
  {
    number: 92,
    from: "2026-08-01",
    to: "2026-08-31",
    rewards: [
      [1, "krizzix-tien-si-tac-ke-1"],
      [20, "taara-huyet-no-cam-ve-1"],
      [60, "marja-huyet-mau-ta-linh-1"],
    ],
    picks: [
      [10, ["hero:billow", "hero:gildur", "hero:bijan"]],
      [40, ["hero:rouie", "hero:laville", "hero:zip"]],
    ],
    wheel: [
      "yena-wave-1",
      "zata-than-mat-troi-1",
      "natalya-mi-muon-di-choi-1",
      "rourke-thanh-ve-1",
      "ryoma-thong-lanh-quy-binh-1",
      "allain-cam-y-ve-xich-ho-1",
    ],
  },
  {
    number: 93,
    from: "2026-09-01",
    to: "2026-09-30",
    rewards: [
      [1, "max-nguoi-dua-thu-1"],
      [20, "annette-thien-su-may-man-1"],
      [60, "fennik-su-gia-may-man-1"],
    ],
    picks: [
      [10, ["hero:yorn", "hero:hayate", "hero:biron"]],
      [40, ["hero:goverra", "hero:quillen", "hero:grakk"]],
    ],
    wheel: [
      "zata-chi-ton-ta-phuong-1",
      "hayate-quy-dien-1",
      "tachi-dao-khach-vo-tinh-1",
      "ormarr-quy-ve-1",
      "riktor-tong-lanh-thien-than-1",
      "mina-cam-y-ve-kim-o-1",
    ],
  },
  {
    number: 94,
    from: "2026-10-01",
    to: "2026-10-31",
    rewards: [
      [1, "thane-dung-si-diet-yeu-1"],
      [20, "kahlii-oan-nu-tai-uong-1"],
      [60, "tachi-dao-khach-tru-yeu-1"],
    ],
    picks: [
      [10, ["hero:veres", "hero:yue", "hero:violet"]],
      [40, ["hero:ryoma", "hero:ilumia", "hero:kil-groth"]],
    ],
    wheel: [
      "natalya-mi-muon-di-choi-1",
      "raz-sieu-viet-1",
      "veres-men-lam-hon-gom-1",
      "helen-tro-ly-nghe-si-1",
      "ilumia-hai-nu-oan-linh-1",
      "enzo-shinobi-doat-menh-1",
    ],
  },
  {
    number: 95,
    from: "2026-11-01",
    to: "2026-11-30",
    rewards: [
      [1, "ming-dai-hoc-gia-1"],
      [20, "eland-orr-lanh-chua-doc-hanh-1"],
      [60, "astrid-nu-hoang-bat-bai-1"],
    ],
    picks: [
      [10, ["hero:tachi", "hero:bolt-baron", "hero:qi"]],
      [40, ["hero:celica", "hero:krizzix", "hero:eland-orr"]],
    ],
    wheel: [
      "grakk-tiec-bai-bien-1",
      "tel-annas-vu-khuc-yeu-ho-1",
      "mganga-phap-su-meo-1",
      "kil-groth-hung-than-bien-sau-1",
      "zata-idol-giang-sinh-1",
      "omega-samurai-co-hoa-1",
    ],
  },
  {
    number: 96,
    from: "2026-12-01",
    to: "2027-01-13",
    rewards: [
      [1, "xeniel-dai-chien-dinh-cao-1"],
      [20, "aoi-dai-chien-dinh-cao-1"],
      [60, "stuart-dai-chien-dinh-cao-1"],
    ],
    picks: [
      [10, ["hero:kil-groth", "hero:d-arcy", "hero:toro"]],
      [40, ["hero:ormarr", "hero:sephera", "hero:sinestrea"]],
    ],
    wheel: [
      "butterfly-kim-ngu-than-nu-1",
      "krixi-quan-quan-1",
      "aoi-quan-quan-1",
      "skud-quai-than-thuy-vuc-1",
      "wisp-tieu-ronin-1",
      "veres-idol-giang-sinh-1",
    ],
  },
  {
    number: 97,
    from: "2027-01-06",
    to: "2027-01-31",
    rewards: [
      [1, "ata-tidal-surge-wavebreaker-1"],
      [20, "helen-tidal-surge-song-of-the-tides-1"],
      [60, "omen-tidal-surge-raging-seas-1"],
    ],
    picks: [[40, ["hero:arduin", "hero:celica", "hero:dextra", "hero:lorion", "hero:ming"]]],
    wheel: ["quillen-nguoi-gac-den-1", "astrid-tiec-bai-bien-1"],
    market: { code: "TW", source: "https://moba.garena.tw/news/show/5824" },
  },
]
