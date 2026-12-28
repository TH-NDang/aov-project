import { HeadingHelp } from "../../../../components/heading-help"
import { useStreamLocale } from "../../../../components/stream-locale"

/** How the part of its country a team holds is worked out. */
export function LandHelp({ country, unclaimed = false }: { country: string; unclaimed?: boolean }) {
  const { text } = useStreamLocale()
  const won = text(
    `Điểm thành tích của đội so với tổng điểm các đội ở ${country}. Hạng 1 đến 4 có điểm, giải bậc cao được nhiều hơn. Cứ 8 tháng điểm giảm một nửa, sau ba năm thì hết.`,
    `The team's points against those of every team in ${country}. Places 1 to 4 give points, more at a higher tier. They halve every eight months and end after three years.`,
  )
  const rest = text("Khu vực ít thành tích thì còn đất trống.", "A region with few points keeps unclaimed land.")
  return (
    <HeadingHelp label={text("Cách tính lãnh thổ", "How land is worked out")}>
      {unclaimed ? `${won} ${rest}` : won}
    </HeadingHelp>
  )
}

/** How the teams of a country are put in order. */
export function RankHelp({ country }: { country: string }) {
  const { text } = useStreamLocale()
  return (
    <HeadingHelp label={text("Cách xếp hạng", "How teams are ranked")}>
      {text(
        `Đội có nhiều điểm thành tích nhất ở ${country} đứng hạng 1. Các đội chưa có điểm xếp theo tên.`,
        `The team with the most points in ${country} comes first. Teams without points go by name.`,
      )}
    </HeadingHelp>
  )
}
