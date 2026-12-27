import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { PostMeasure } from "@aov/community-contracts/post-figures"
import { Button } from "@aov/ui/components/button"
import { InfoPip } from "@aov/ui/components/info-pip"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { postDeskApi, postDeskKeys } from "../api/post-desk-api"
import { measureNames } from "../model/post-figures-model"
import { PostFigures, type FigureChoice } from "./post-figures"
import { TopWriters } from "./top-writers"
import "./all-figures.css"

/** The figures of every post together, and whose posts had the most. */
export function AllFigures({ actorKey, choice }: { actorKey: string; choice: FigureChoice }) {
  const { days, measure } = choice
  const read = useQuery({
    queryKey: postDeskKeys.figures(actorKey, days),
    queryFn: () => postDeskApi.figures(days),
    placeholderData: keepPreviousData,
  })
  const { data: writers } = useQuery({
    queryKey: postDeskKeys.writers(actorKey, measure, days),
    queryFn: () => postDeskApi.writers(measure, days),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <PostFigures read={read} choice={choice} aside={<CountingRule measure={measure} />} />
      {!!writers?.length && (
        <section className="grid gap-3">
          <h2 className="type-section-title">{measureNames[measure].writers}</h2>
          <TopWriters writers={writers} />
        </section>
      )}
    </>
  )
}

/** What makes one view or one like, for whoever asks where a number comes from. */
function CountingRule({ measure }: { measure: PostMeasure }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="alf-rule">
          <InfoPip size={14} /> Cách tính
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="alf-rules type-body">
        {measure === "VIEWS" ? (
          <>
            <p>Một lượt: mở bài, hoặc để bài trên màn hình 5 giây.</p>
            <p>Mỗi người một lượt cho mỗi bài trong 24 giờ.</p>
            <p>Người đăng tự xem thì không tính.</p>
          </>
        ) : (
          <>
            <p>Mỗi người một lượt cho mỗi bài, chọn cảm xúc nào cũng tính.</p>
            <p>Tính vào ngày người đọc bấm. Bỏ thích thì trừ đi.</p>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
