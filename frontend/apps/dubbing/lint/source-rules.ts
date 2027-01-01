// Lint rules about the source of the dubbing screen. They read files, so they run as `pnpm lint`, not as tests.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { SIDE_STRIPE_HINT, sideStripeOffenders } from "../../../packages/ui/lint/side-stripes.ts"

const app = join(import.meta.dirname, "..")
const source = join(app, "src")

type Rule = { name: string; hint: string; pattern: RegExp; offenders: (text: string, path: string) => string[] }

function files(folder: string, pattern: RegExp): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name)
    if (statSync(path).isDirectory()) return files(path, pattern)
    return pattern.test(name) ? [path] : []
  })
}

const lines = (text: string, wrong: RegExp) =>
  text.split("\n").flatMap((line, index) => (wrong.test(line) ? [`:${index + 1} ${line.trim()}`] : []))

const rules: Rule[] = [
  {
    name: "no card draws a coloured stripe down one side",
    hint: SIDE_STRIPE_HINT,
    pattern: /\.(css|tsx?)$/,
    offenders: sideStripeOffenders,
  },
  {
    name: "no text is smaller than 12px",
    hint: "Use text-xs (12px) or more.",
    pattern: /\.(css|tsx?)$/,
    offenders: (text) => lines(text, /font-size:\s*(\d|1[01])(\.\d+)?px|text-\[(\d|1[01])px\]/),
  },
  {
    name: "a layout switches at 900px only",
    hint: "Write (max-width: 899.98px) or (min-width: 900px), as usePageLayout does.",
    pattern: /\.css$/,
    offenders: (text) => lines(text, /@media[^{]*(max|min)-width:(?!\s*(899\.98px|900px))/),
  },
  {
    name: "no colour is written outside of the tokens",
    hint: "Take it from packages/ui/src/styles/tokens.css. Plain white and black are fine.",
    pattern: /\.(css|tsx?)$/,
    offenders: (text) => lines(text, /#(?!fff\b|000\b)[0-9a-f]{3,8}\b/i),
  },
  {
    name: "only the API client talks to the program",
    hint: "Add the call to src/api/dubbing-api.ts. The player fetches sounds itself, from addresses made there.",
    pattern: /\.tsx?$/,
    offenders: (text, path) =>
      /src\/(lib\/api|api\/dubbing-api|player\/player)\.ts$/.test(path) ? [] : lines(text, /\bfetch\(|["'`]\/api\//),
  },
]

let failed = false
for (const { name, hint, pattern, offenders } of rules) {
  const found = files(source, pattern).flatMap((path) =>
    offenders(readFileSync(path, "utf8"), path.replaceAll("\\", "/")).map((where) => relative(app, path) + where),
  )
  if (found.length === 0) continue
  failed = true
  console.error(`✗ ${name}\n  ${hint}\n${found.map((where) => `  ${where}`).join("\n")}\n`)
}
if (failed) process.exit(1)
console.log(`✓ ${rules.length} source rules`)
