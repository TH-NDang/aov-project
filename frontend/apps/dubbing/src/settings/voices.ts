import { LANGS, shortName, speaks, type EngineId, type Lang, type ProgramState, type VoiceId } from "@/model/project"

export const ENGINE_NAMES: Record<EngineId, [name: string, what: string]> = {
  clone: ["Giống người nói", "Theo giọng và cảm xúc của từng câu gốc."],
  near: ["Gần giống", "Phỏng theo giọng người nói."],
  light: ["Giọng có sẵn", "Giọng đọc chung."],
}

export const ENGINES = Object.keys(ENGINE_NAMES) as EngineId[]

export const VOICE_NAMES: Record<VoiceId, [name: string, what: string]> = {
  vieneu: ["Giọng tiếng Việt", "Giống người nói hoặc sáu giọng có sẵn, chạy nhanh."],
  voxcpm: ["Giống người nói", "Tiếng Anh, Thái, Indonesia, Trung. Chạy chậm."],
  pocket: ["Gần giống", "Chỉ tiếng Anh, chạy nhanh."],
  supertonic: ["Giọng có sẵn", "Tiếng Anh và Indonesia, chạy nhanh."],
}

/** Which languages a kind of voice can say here, out of those a video can be dubbed into. */
export const saidBy = (program: ProgramState | undefined, engine: EngineId, spoken: Lang | null) =>
  LANGS.filter((lang) => lang !== spoken && speaks(program, engine, lang))

/** Told only where it is not all of them. */
export function onlyFor(langs: Lang[]) {
  if (langs.length >= LANGS.length - 1) return ""
  const names = langs.map(shortName)
  const last = names.pop()
  return ` Chỉ tiếng ${names.length > 0 ? `${names.join(", ")} và ${last}` : last}.`
}
