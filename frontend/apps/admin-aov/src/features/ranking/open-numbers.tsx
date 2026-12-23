import { TriangleAlert } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import type { RankingDetail } from "./ranking-api"
import { namesOf, openNumbers } from "./ranking-model"
import "./open-numbers.css"

/** What the reader of the screenshots could not settle: whose numbers, what happens to them, and the way to them. */
export function OpenNumbers({
  detail,
  only,
  onOnly,
}: {
  detail: RankingDetail
  /** The table shows only these heroes. */
  only: boolean
  onOnly: (only: boolean) => void
}) {
  const { heroes, count, missing } = openNumbers(detail)
  const what = missing === count ? "chưa có trên ảnh" : missing ? "chưa có hoặc chưa chắc" : "chưa chắc"
  return (
    <section className="rko type-body" aria-label="Số còn trống">
      <TriangleAlert aria-hidden />
      <p>
        {count} số của <strong>{namesOf(heroes)}</strong> {what}. Không nhập thì Wiki để trống.
      </p>
      <Button type="button" size="sm" variant="outline" onClick={() => onOnly(!only)}>
        {only ? "Xem mọi tướng" : missing ? "Nhập tay" : "Xem lại"}
      </Button>
    </section>
  )
}
