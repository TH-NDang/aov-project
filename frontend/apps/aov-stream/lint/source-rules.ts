// Lint rules about Stream's source itself. They read files, so they run as `pnpm lint`, not as tests.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative, resolve, sep } from "node:path"
import { newRestyles, RESTYLE_HINT } from "../../../packages/ui/lint/stylesheet-owners.ts"
import { newUntranslated, UNTRANSLATED_HINT } from "../../../packages/ui/lint/ui-text.ts"
import { vietnameseInMarkup } from "../../../packages/ui/lint/vietnamese-in-markup.ts"
import { knownRestyles } from "./known-restyles.ts"
import { knownUntranslated } from "./known-untranslated.ts"
import { BUILD_LIMIT_HINT, buildLimitOffenders } from "../../../packages/ui/lint/build-limits.ts"
import { SIDE_STRIPE_HINT, sideStripeOffenders } from "../../../packages/ui/lint/side-stripes.ts"
import { COMPETITION_NAME_HINT, competitionNameOffenders } from "./competition-names.ts"
import { TEAM_NAME_HINT, teamNameOffenders } from "./team-names.ts"
import { nativeTitleCount } from "../../../packages/ui/lint/native-titles.ts"

const app = join(import.meta.dirname, "..")
const source = join(app, "src")
const untranslated = newUntranslated(source, files(source, /\.tsx?$/), knownUntranslated)
const restyles = newRestyles(source, join(app, "../../packages/ui/src"), knownRestyles)

type Rule = { name: string; hint: string; files: string[]; offenders: (text: string, path: string) => string[] }

function files(folder: string, pattern: RegExp): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name)
    if (statSync(path).isDirectory()) return files(path, pattern)
    return pattern.test(name) ? [path] : []
  })
}

/** `features/<name>` for a file inside a feature, otherwise the top folder under src, such as `lib`. */
function layer(path: string) {
  const [top, feature] = relative(source, path).split(sep)
  return top === "features" ? `features/${feature}` : top!
}

/** The packages a script loads through its static imports and the app files they reach, with the file naming each. */
function packagesLoaded(path: string, seen = new Set<string>()): string[] {
  if (seen.has(path)) return []
  seen.add(path)
  const imports = /^(?:import|export)\s+(?!type\s)[\w*{}\s,$]+?\s+from\s+"([^"]+)"|^import\s+"([^"]+)"/gm
  return [...readFileSync(path, "utf8").matchAll(imports)].flatMap(([, named, bare]) => {
    const specifier = (named ?? bare)!
    if (specifier.startsWith("node:")) return []
    if (!specifier.startsWith(".")) return [` loads ${specifier} through ${relative(app, path)}`]
    const imported = resolve(dirname(path), specifier)
    return existsSync(imported) ? packagesLoaded(imported, seen) : []
  })
}

function target(from: string, specifier: string) {
  const base = resolve(dirname(from), specifier)
  return ["", ".ts", ".tsx"].map((ext) => base + ext).find((path) => existsSync(path) && statSync(path).isFile())
}

const rules: Rule[] = [
  {
    name: "no element of the page uses the browser's own title box",
    hint:
      "Name it with Tip (src/components/stream-tip.tsx): `cut` for a name that may not show whole, `label`/`line` for " +
      "a mark, a number or an icon button. The browser's plain box is not used in the Stream.",
    files: files(source, /\.tsx$/),
    offenders: (text) => {
      const count = nativeTitleCount(text)
      return count > 0 ? [` gives ${count} element${count === 1 ? "" : "s"} a title`] : []
    },
  },
  {
    name: "no card draws a coloured stripe down one side",
    hint: SIDE_STRIPE_HINT,
    files: files(source, /\.(css|tsx?)$/),
    offenders: sideStripeOffenders,
  },
  {
    name: "a corner takes the Stream's own values",
    hint:
      "Everything is square but a face, a dot and what the game draws round (DESIGN-TOKENS.md). Write a radius token " +
      "such as var(--hub-radius), which src/stream.css sets for the whole app, or 50% for what is round.",
    files: files(source, /\.css$/),
    offenders: cornerOffenders,
  },
  {
    name: "a build limit is declared once, in the shared build rules",
    hint: BUILD_LIMIT_HINT,
    files: files(source, /\.tsx?$/),
    offenders: buildLimitOffenders,
  },
  {
    name: "the prerender job loads no package before its renderer",
    hint:
      "A package missing from the web image would stop the job before it can put a new release out (ADR-062, as " +
      "ADR-022 for the Wiki). Use it from scripts/prerender.mts, which the job loads on demand.",
    files: [join(app, "scripts/prerender-job.mts")],
    offenders: (_, path) => packagesLoaded(path),
  },
  {
    name: "a team's name in markup shows its short name on a phone",
    hint: TEAM_NAME_HINT,
    files: files(source, /\.tsx$/),
    offenders: teamNameOffenders,
  },
  {
    name: "a competition's name in markup shows its short name on a phone",
    hint: COMPETITION_NAME_HINT,
    files: files(source, /\.tsx$/),
    offenders: competitionNameOffenders,
  },
  {
    name: "interface text in markup has an English counterpart",
    hint: 'Write the words as text("…", "…") from useStreamLocale, with the English beside the Vietnamese.',
    files: files(source, /\.tsx$/),
    offenders: vietnameseInMarkup,
  },
  {
    name: "interface words in code have English beside them",
    hint: UNTRANSLATED_HINT,
    files: [...untranslated.offenders.keys()],
    offenders: (_, path) => untranslated.offenders.get(path) ?? [],
  },
  {
    name: "every known untranslated count is still right",
    hint: "Lower the count in lint/known-untranslated.ts (remove the entry at 0): the file has fewer phrases now.",
    files: untranslated.stale.length > 0 ? [join(import.meta.dirname, "known-untranslated.ts")] : [],
    offenders: () => untranslated.stale.map((entry) => ` ${entry}`),
  },
  {
    name: "shared folders never import a feature, and a feature never imports another one",
    hint: "Move what two features share to src/components (components) or src/lib (models, API and hooks).",
    files: files(source, /\.(tsx?)$/),
    offenders: (text, path) =>
      [...text.matchAll(/from\s+"(\.{1,2}\/[^"]+)"/g)].flatMap(([, specifier]) => {
        const imported = target(path, specifier!)
        if (!imported) return []
        const [own, theirs] = [layer(path), layer(imported)]
        return theirs.startsWith("features/") && own !== theirs && !path.startsWith(join(source, "App"))
          ? [` imports ${relative(source, imported)}`]
          : []
      }),
  },
  {
    name: "a stylesheet styles only the classes it owns",
    hint: RESTYLE_HINT,
    files: [...restyles.offenders.keys()],
    offenders: (_, path) => restyles.offenders.get(path) ?? [],
  },
  {
    name: "every known restyle is still there",
    hint: "Remove the entry from lint/known-restyles.ts: no rule styles that class from that sheet any more.",
    files: restyles.stale.length > 0 ? [join(import.meta.dirname, "known-restyles.ts")] : [],
    offenders: () => restyles.stale.map((key) => ` ${key}`),
  },
]

/** The corners a stylesheet writes as a length of its own instead of a shared value. */
function cornerOffenders(text: string) {
  return [...text.matchAll(/(?<![\w-])(border(?:-[a-z]+)*-radius|--[a-z-]*radius):\s*([^;]+);/g)]
    .filter(([, , value]) =>
      value!
        .replace(/var\(--[\w-]+(?:, (?:0|var\(--[\w-]+\)))?\)/g, "")
        .split(/\s+/)
        .some((part) => part && !/^(0|0px|50%|inherit)$/.test(part)),
    )
    .map(([, property, value]) => ` sets ${property} to ${value}`)
}

let failed = false
for (const rule of rules) {
  const found = rule.files.flatMap((path) =>
    rule.offenders(readFileSync(path, "utf8"), path).map((detail) => `  ${relative(app, path)}${detail}`),
  )
  if (found.length === 0) continue
  failed = true
  console.error(`✗ ${rule.name}\n${found.join("\n")}\n  ${rule.hint}`)
}
if (failed) process.exit(1)
console.log(`✓ ${rules.length} source rules pass`)
