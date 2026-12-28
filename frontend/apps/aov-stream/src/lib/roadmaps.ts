import type { CompetitionView } from "@aov/community-contracts"
import picture2027 from "../assets/roadmaps/2027.webp"
import small2027 from "../assets/roadmaps/2027-small.webp"

/** The announcement a year of events is known by: an organizer's article and the picture in it. */
export type Roadmap = {
  year: number
  /** The article, which every event entered from it names as its source. */
  url: string
  publisher: string
  /** The day it was published. */
  day: string
  picture: string
  /** The same picture, small, for its place on a page. */
  small: string
  /** Where the article and its picture tell different months, by the circuit it is about, in Vietnamese and in English. */
  differs?: { circuit: string; words: readonly [string, string] }
}

/** The roadmaps the site has the picture of. A year without one shows its calendar alone. */
const ROADMAPS: Roadmap[] = [
  {
    year: 2027,
    url: "https://lienquan.garena.vn/lo-trinh-the-thao-dien-tu-lien-quan-mobile-nam-2027/",
    publisher: "Garena",
    day: "2026-12-26",
    picture: picture2027,
    small: small2027,
    differs: {
      circuit: "arena-of-valor-champions-league",
      words: [
        "Tháng của ACL lấy theo bài viết, ảnh vẽ sớm hơn một tháng.",
        "The months of ACL follow the article; the picture has it a month earlier.",
      ],
    },
  },
]

/** The roadmap an event was entered from. */
export const roadmapOf = ({ content: { plan } }: CompetitionView) => ROADMAPS.find(({ url }) => url === plan.sourceUrl)
