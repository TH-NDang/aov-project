import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { Panel } from "@/lib/panel"
import type { Money, Project, ProjectSummary } from "@/model/project"
import { clock, count, day, dollars, dong, lasting, modelName } from "@/model/words"
import { addUp, modelsOf, stepRows, type Row } from "./summary"
import "./summary-dialog.css"

/** What one video has taken so far, step by step. */
export function VideoSummary({ project, onClose }: { project: Project; onClose: () => void }) {
  const rows = stepRows(project.spent)
  const minutes = project.duration / 60
  return (
    <Summary
      rows={rows}
      of="Bước"
      what="Video này"
      onClose={onClose}
      none={
        project.unrecorded
          ? "Video này làm từ trước khi có phần tổng kết nên chưa có số liệu. Việc làm từ giờ sẽ được ghi lại."
          : "Chưa làm bước nào."
      }
    >
      {(money) => {
        const { seconds, usd } = addUp(rows)
        return (
          <>
            {minutes > 0 && (
              <p>
                Tính ra mỗi phút video: {lasting(seconds / minutes)} máy chạy
                {usd ? ` và khoảng ${dong(usd / minutes, money)}` : ""}.
              </p>
            )}
            {modelsOf(project.spent).map(([model, { asked, answered }]) => (
              <p key={model}>
                {modelName(model)}: {count(asked)} token đọc vào, {count(answered)} token viết ra.
              </p>
            ))}
            {project.unrecorded && <p>Phần làm từ trước khi có tổng kết không tính ở đây.</p>}
          </>
        )
      }}
    </Summary>
  )
}

/** The same over every video that is there. */
export function AllSummary({ projects, onClose }: { projects: ProjectSummary[]; onClose: () => void }) {
  const rows = projects
    .filter(({ spent }) => spent.seconds >= 1 || spent.tokens > 0)
    .map(({ id, name, spent }) => ({ id, name, ...spent }))
  return (
    <Summary
      rows={rows}
      of="Video"
      what={`${rows.length} video`}
      onClose={onClose}
      none="Các video này làm từ trước khi có phần tổng kết nên chưa có số liệu."
    >
      {() => <p>Không tính video đã xóa và phần làm từ trước khi có tổng kết.</p>}
    </Summary>
  )
}

type SummaryProps = {
  rows: Row[]
  /** What a row is, and what all of them are together. */
  of: string
  what: string
  none: string
  onClose: () => void
  children: (money: Money) => ReactNode
}

function Summary({ rows, of, what, none, onClose, children }: SummaryProps) {
  const { data: program } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  if (!program) return null
  const { money } = program
  const whole = addUp(rows)
  const price = (usd: number | null, tokens: number) =>
    tokens === 0 ? "" : usd === null ? "chưa rõ giá" : dong(usd, money)
  return (
    <Panel title="Tổng kết" open onClose={onClose}>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">{none}</p>
      ) : (
        <>
          <p className="dub-summary-whole">
            {what} hết <b>{lasting(whole.seconds)}</b> máy chạy
            {whole.tokens > 0 && whole.usd !== null && (
              <>
                {" "}
                và khoảng <b>{dong(whole.usd, money)}</b> ({dollars(whole.usd)}) tiền Claude
              </>
            )}
            .
          </p>
          <table className="dub-summary">
            <thead>
              <tr>
                <th scope="col">{of}</th>
                <th scope="col">Thời gian</th>
                <th scope="col">Token</th>
                <th scope="col">Tiền</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, name, seconds, tokens, usd }) => (
                <tr key={id}>
                  <th scope="row">{name}</th>
                  <td>{clock(Math.round(seconds))}</td>
                  <td>{tokens > 0 && count(tokens)}</td>
                  <td>{price(usd, tokens)}</td>
                </tr>
              ))}
            </tbody>
            {rows.length > 1 && (
              <tfoot>
                <tr>
                  <th scope="row">Cộng</th>
                  <td>{clock(Math.round(whole.seconds))}</td>
                  <td>{whole.tokens > 0 && count(whole.tokens)}</td>
                  <td>{price(whole.usd, whole.tokens)}</td>
                </tr>
              </tfoot>
            )}
          </table>
          <div className="dub-summary-notes">
            {children(money)}
            <p>
              Tiền là ước tính theo giá Claude ngày {day(money.pricedOn)}, 1 US$ = {count(money.dong)} đ
              {money.dongOn && ` (${day(money.dongOn)})`}. Số thật ở{" "}
              <a href="https://platform.claude.com/" target="_blank" rel="noreferrer">
                Claude Console
              </a>
              . Các bước không có token chạy ngay trên máy, không tốn tiền.
            </p>
          </div>
        </>
      )}
    </Panel>
  )
}
