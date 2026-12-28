import { HeadingHelp } from "../../../../components/heading-help"
import { useStreamLocale } from "../../../../components/stream-locale"

/** The three years whose places count, back from now or from the end of a year gone by. */
export const spanWords = (until: number | null, text: (vi: string, en: string) => string) =>
  until
    ? text(`ba năm tới cuối ${until}`, `the three years to the end of ${until}`)
    : text("ba năm gần đây", "the last three years")

/** What gives a team its part of its country, and that titles of long ago do not. */
export function LandHelp({ until = null }: { until?: number | null }) {
  const { text } = useStreamLocale()
  const span = spanWords(until, text)
  return (
    <HeadingHelp label={text("Cách tính lãnh thổ", "How land is worked out")}>
      {text(
        `Chỉ tính thành tích ${span}, không phải tổng số lần vô địch từ trước tới nay. Giải càng lớn, hạng càng cao và càng gần đây thì góp càng nhiều.`,
        `Only the results of ${span} count, not every title ever won. A bigger tournament, a higher place and a newer result give more.`,
      )}
    </HeadingHelp>
  )
}

/** How the teams of a country are put in order, and why the one with the most titles may not come first. */
export function RankHelp({ country }: { country: string }) {
  const { text } = useStreamLocale()
  return (
    <HeadingHelp label={text("Cách xếp hạng", "How teams are ranked")}>
      {text(
        `Đội giữ nhiều lãnh thổ nhất ở ${country} đứng hạng 1. Đội từng vô địch nhiều hơn vẫn có thể xếp sau, nếu các lần đó đã lâu.`,
        `The team that holds the most land in ${country} comes first. A team with more titles may stand behind it when they are old.`,
      )}
    </HeadingHelp>
  )
}
