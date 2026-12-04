import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import type { Plugin } from "vite"
import { uiPhrases } from "../../../packages/ui/lint/ui-text.ts"
import type { UiTextCatalog } from "../src/features/translations/ui-text-model.ts"

const MODULE = "virtual:ui-text-catalog"
const RESOLVED = `\0${MODULE}`

/** The parts of the frontend whose interface words readers see in their own language; Admin is written in Vietnamese. */
const PARTS = [
  { key: "wiki", folder: "apps/aov-wiki/src" },
  { key: "stream", folder: "apps/aov-stream/src" },
  { key: "shared", folder: "packages/ui/src" },
] as const

function sources(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name)
    if (statSync(path).isDirectory()) return name === "generated" ? [] : sources(path)
    return /\.tsx?$/.test(name) && !name.endsWith(".d.ts") ? [path] : []
  })
}

/** Reads every interface phrase of the public apps and the shared library, as the lint rules read them. */
export function readUiTextCatalog(frontend: string): UiTextCatalog {
  const files: string[] = []
  const phrases: UiTextCatalog["phrases"] = []
  for (const part of PARTS) {
    for (const path of sources(join(frontend, part.folder)).sort()) {
      const found = uiPhrases(readFileSync(path, "utf8"), path)
      if (found.length === 0) continue
      const file = files.push(relative(frontend, path).split(sep).join("/")) - 1
      for (const phrase of found) phrases.push([part.key, file, phrase.line, phrase.vietnamese, phrase.english])
    }
  }
  return { files, phrases }
}

/**
 * `import catalog from "virtual:ui-text-catalog"` gives the translation page the interface phrases of the frontend
 * this Admin was built from, read when the module is first loaded.
 */
export function uiTextCatalog(frontend: string): Plugin {
  return {
    name: "aov-ui-text-catalog",
    resolveId: (id) => (id === MODULE ? RESOLVED : undefined),
    load: (id) => (id === RESOLVED ? `export default ${JSON.stringify(readUiTextCatalog(frontend))}` : undefined),
  }
}
