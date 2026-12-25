/** What a step wrote: how to take it back, and what did not go through while the rest did. */
export interface Written {
  undo?: () => Promise<void>
  failed?: { count: number; error: unknown }
}

/**
 * Writes entries one after another and keeps going past one that fails. Taking the step back takes back what was
 * written, the last one first. When nothing was written the first error is thrown, so the whole step fails.
 */
export async function writeEach<T>(entries: readonly T[], write: (entry: T) => Promise<() => Promise<unknown>>) {
  const undos: (() => Promise<unknown>)[] = []
  const errors: unknown[] = []
  for (const entry of entries) {
    try {
      undos.unshift(await write(entry))
    } catch (error) {
      errors.push(error)
    }
  }
  if (!undos.length && errors.length) throw errors[0]
  const written: Written = {
    undo: async () => {
      for (const undo of undos) await undo()
    },
  }
  if (errors.length) written.failed = { count: errors.length, error: errors[0] }
  return written
}

export const failedText = ({ count, error }: { count: number; error: unknown }, text: (error: unknown) => string) =>
  `${count} mục chưa lưu được: ${text(error)}`
