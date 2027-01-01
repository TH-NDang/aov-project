import type { CompetitionView } from "@aov/community-contracts"

/** The pictures are kept with the media: they belong to the organizer, not to the code (NOTICE.md). */
const ASSETS = "https://img.athahub.com/assets"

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
    picture: `${ASSETS}/6f752b2b-5e3e-4480-83a2-6c3c13ac3831/3f92fbc1-b9f6-4fdb-9e94-52a5d3ed10d6.webp`,
    small: `${ASSETS}/56ea34fc-fc39-4d2a-82ca-77427d93f445/a3a13c2b-8d46-4be5-9f51-515a82c0d518.webp`,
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
