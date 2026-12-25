import { Kbd, KbdGroup } from "@aov/ui/components/kbd"
import { Panel } from "@/lib/panel"
import { KEYS } from "./use-keys"

export function KeysDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Panel title="Phím tắt" open={open} onClose={onClose}>
      <dl className="grid gap-2.5">
        {KEYS.map(([keys, what]) => (
          <div key={keys} className="flex items-center justify-between gap-4 text-sm">
            <dt>{what}</dt>
            <dd>
              <KbdGroup>
                {keys.split(" ").map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </KbdGroup>
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
