import { useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Textarea } from "@aov/ui/components/textarea"
import { dubApi, dubKeys } from "@/api/dubbing-api"

/** Names the program does not know by itself, listened for and spelled this way in every video. */
export function OwnNames() {
  const { data } = useQuery({ queryKey: dubKeys.names, queryFn: dubApi.names })
  return (
    <section className="grid gap-2">
      <h3 id="own-names" className="text-sm font-medium">
        Tên riêng
      </h3>
      {data ? <NamesField kept={data.text} /> : <div className="h-16" />}
      <p id="own-names-note" className="text-sm text-muted-foreground">
        Mỗi dòng một tên. Sau dấu hai chấm là chữ máy hay ghi nhầm.
      </p>
    </section>
  )
}

const WRITTEN_AFTER = 600

/** Kept a moment after the last key, and at once when the panel is closed. */
function NamesField({ kept }: { kept: string }) {
  const client = useQueryClient()
  const [text, setText] = useState(kept)
  const { mutate } = useMutation({
    scope: { id: "names" },
    mutationFn: dubApi.putNames,
    onSuccess: (names) => client.setQueryData(dubKeys.names, names),
  })
  const waiting = useRef<{ timer: number; write: () => void }>(null)

  function change(next: string) {
    setText(next)
    window.clearTimeout(waiting.current?.timer)
    const write = () => {
      waiting.current = null
      mutate(next)
    }
    waiting.current = { timer: window.setTimeout(write, WRITTEN_AFTER), write }
  }
  useEffect(
    () => () => {
      window.clearTimeout(waiting.current?.timer)
      waiting.current?.write()
    },
    [],
  )

  return (
    <Textarea
      aria-labelledby="own-names"
      aria-describedby="own-names-note"
      className="max-h-48"
      placeholder={"FPT: em p, ép pê\nTNG"}
      spellCheck={false}
      maxLength={20_000}
      value={text}
      onChange={(event) => change(event.target.value)}
    />
  )
}
