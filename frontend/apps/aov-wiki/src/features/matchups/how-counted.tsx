import { useState } from "react"
import { Dialog, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { patchDayLabel } from "../../lib/patch-day-label"
import { useMatchupsData } from "./use-matchups"
import "./how-counted.css"

/** What every figure of the page rests on, a part of the page at a time. */
function useMethod(): readonly { name: string; told: string }[] {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const { counted } = useMatchupsData().model
  const day = (value: string) => `${patchDayLabel(value, "UTC")}/${value.slice(0, 4)}`
  const count = (value: number) => value.toLocaleString(locale)
  const [games, events, drafts, timed, items] = [
    count(counted.games),
    count(counted.events),
    count(counted.drafts),
    count(counted.timed),
    count(counted.itemGames),
  ]
  const [since, until, listed, adjusted, abilities] = [
    day(counted.since),
    day(counted.until),
    day(counted.listed),
    day(counted.adjusted),
    day(counted.abilities),
  ]
  const week = counted.rankedWeek.map(day).join(" – ")
  const [faced, kept] = counted.faced.map(count)
  const latest = counted.latestEvent
  return [
    {
      name: text("Thứ hạng", "Tier list"),
      told: text(
        `Giải đấu 50%: ${games} ván của ${events} giải, ${since} đến ${until}, ván mới nặng hơn và ${latest} nặng nhất. Đấu hạng 25%: trung bình bốn khu vực, tuần ${week}. Tuyển thủ 25%: danh sách ngày ${listed}.`,
        `Tournaments 50%: ${games} games of ${events} events, ${since} to ${until}, newer games weigh more and ${latest} most. Ranked 25%: the mean of four regions, week of ${week}. Pro players 25%: the list of ${listed}.`,
      ),
    },
    {
      name: text("Chỉnh theo bản mới", "Adjusted to new updates"),
      told: text(
        `Danh sách tuyển thủ cũ hơn bản hiện tại, nên mỗi tướng được dời theo mức mạnh lên hay yếu đi đo được đến bản ${adjusted}.`,
        `The players' list is older than the current version, so each hero is moved by how much stronger or weaker it measures up to the update of ${adjusted}.`,
      ),
    },
    {
      name: text("Khắc chế", "Counters"),
      told: text(
        `Chỉ xét từng cặp, không cộng điểm cho tướng đang mạnh. Giải đấu 50%: tướng được chọn để đáp lại, hoặc bị cấm khi mình đang giữ tướng kia, nhiều hơn mức thường của chính nó, trong ${drafts} ván. Tuyển thủ 25%: chấm từng cặp. Đấu hạng 25%: cột "thắng nhiều khi gặp" của game, giữ ${kept} trong ${faced} cặp sau khi lọc nhiễu.`,
        `Only pairs count, with no credit for being strong. Tournaments 50%: a hero picked in answer, or banned while holding the other, more often than is usual for it, in ${drafts} games. Pro players 25%: each pair rated. Ranked 25%: the game's own list of heroes one wins against, ${kept} of ${faced} pairs kept once the noise is out.`,
      ),
    },
    {
      name: text("Ba vạch và dự đoán", "Three marks and guesses"),
      told: text(
        "Ba vạch là hai nguồn cùng nói, hoặc các giải cho thấy rất rõ. Dự đoán suy từ tướng có bộ chiêu giống, khoảng ba phần mười là đúng.",
        "Three marks: two sources agree, or tournaments show it very clearly. Guesses come from heroes with alike abilities, about three in ten are right.",
      ),
    },
    {
      name: text("Bộ chiêu", "Abilities"),
      told: text(
        `Đọc mô tả chiêu ngày ${abilities}, rồi ghép tướng làm được một việc với tướng sống nhờ đúng việc đó. Đây là suy luận nên không có vạch.`,
        `Read from the ability texts of ${abilities}: a hero who can do something is paired with one who relies on it. This is reasoning, so it gives no marks.`,
      ),
    },
    {
      name: text("Đồ khắc chế", "Counter items"),
      told: text(
        `Phần trăm: trang bị ở ${items} ván giải, chỉ ghi món lên nhiều hơn hẳn. Gợi ý: suy từ bộ chiêu và mô tả trang bị, xếp theo mức tuyển thủ hay lên. Sát thương chuẩn xuyên giáp và lá chắn nên không gợi ý hai thứ đó. Hồi máu và hút máu là hai chuyện khác nhau.`,
        `Percentages: items of ${items} tournament games, only those built clearly more often. Ideas: read from abilities and item texts, ordered by how often pros build them. True damage ignores armor and shields, so neither is suggested against it. Healing and life steal are two different things.`,
      ),
    },
    {
      name: text("Mạnh lúc nào", "When it is strong"),
      told: text(
        `Tỷ lệ thắng theo lúc ván kết thúc, ${timed} ván giải từ 2024, đã trừ sức hai đội và các tướng còn lại.`,
        `Win rate by how long the game lasted, ${timed} tournament games since 2024, with both teams and the other heroes taken out.`,
      ),
    },
    {
      name: text("Nguồn tuyển thủ", "The players' list"),
      told: text(
        "Tuyển thủ và người chơi hạng cao ở Thái Lan, QZADD tổng hợp. Độ khó của tướng cũng theo họ.",
        "Pro and top-ranked players in Thailand, gathered by QZADD. Hero difficulty is theirs too.",
      ),
    },
  ]
}

function Method() {
  return (
    <dl className="wiki-matchups-method">
      {useMethod().map(({ name, told }) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{told}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The button that tells what the figures of the page are made of. */
export function HowCounted() {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const title = text("Cách tính", "How it is counted")
  return (
    <>
      <button type="button" className="wiki-matchups-how" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <WikiIcon name="info" size={18} />
        {title}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="wiki-matchups-method-sheet" aria-describedby={undefined}>
          <header>
            <DialogTitle>{title}</DialogTitle>
          </header>
          <Method />
        </DialogContent>
      </Dialog>
    </>
  )
}
