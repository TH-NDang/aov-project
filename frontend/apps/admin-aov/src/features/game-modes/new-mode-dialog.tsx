import { useId, useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@aov/ui/components/dialog"
import { NativeSelect } from "@/components/native-select"
import { Field } from "@/features/publishing/components/editing/fields"
import { errorMessage } from "@/lib/api/errors"
import { slugify } from "@/lib/text"
import { gameModeApi, gameModeKeys, type ModeGroup } from "./game-mode-api"

const CODE = "[a-z0-9]+(?:-[a-z0-9]+)*"

/** Starts a mode with what it cannot do without: its name, its code and its group. */
export function NewModeDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const client = useQueryClient()
  const groupId = useId()
  const [name, setName] = useState("")
  // The code follows the name until it is written by hand.
  const [typedCode, setTypedCode] = useState<string | null>(null)
  const [group, setGroup] = useState<ModeGroup>("ENTERTAINMENT")
  const code = typedCode ?? slugify(name)
  const create = useMutation({
    mutationFn: () => gameModeApi.create({ code, name: name.trim(), group }),
    onSuccess: async (mode) => {
      client.setQueryData(gameModeKeys.mode(mode.id), mode)
      await client.invalidateQueries({ queryKey: gameModeKeys.list })
      onCreated(mode.id)
    },
    meta: { silent: true },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    create.mutate()
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !create.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Thêm chế độ</DialogTitle>
          <DialogDescription>Bản nháp mở ra ngay để điền tiếp.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submit}>
          <Field label="Tên" value={name} onChange={setName} />
          <Field label="Mã" value={code} onChange={setTypedCode} pattern={CODE} />
          <div className="grid gap-1.5">
            <label htmlFor={groupId} className="type-label">
              Nhóm
            </label>
            <NativeSelect id={groupId} value={group} onChange={(event) => setGroup(event.target.value as ModeGroup)}>
              <option value="ENTERTAINMENT">Giải trí</option>
              <option value="PVP">PVP</option>
            </NativeSelect>
          </div>
          {create.error && (
            <p role="alert" className="type-body text-destructive">
              {errorMessage(create.error)}
            </p>
          )}
          <Button type="submit" className="justify-self-end" disabled={create.isPending || !name.trim() || !code}>
            {create.isPending ? "Đang tạo…" : "Tạo bản nháp"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
