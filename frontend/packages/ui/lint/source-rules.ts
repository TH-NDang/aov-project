// Lint rules about the shared library's source. Every app shows these components, so the rules of the apps hold here
// too. They read files, so they run as `pnpm lint`, not as tests.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { knownRestyles } from "./known-restyles.ts"
import { loginStylesheets, loginTokenOffenders } from "./login-theme-tokens.ts"
import { newRestyles, RESTYLE_HINT } from "./stylesheet-owners.ts"
import { knownUntranslated } from "./known-untranslated.ts"
import { newUntranslated, UNTRANSLATED_HINT } from "./ui-text.ts"
import { BUILD_LIMIT_HINT, BUILD_LIMIT_HOMES, buildLimitOffenders } from "./build-limits.ts"
import { SIDE_STRIPE_HINT, sideStripeOffenders } from "./side-stripes.ts"
import { HAS_AHEAD_HINT, KNOWN_HAS_AHEAD, hasAheadCssOffenders, hasAheadOffenders } from "./has-ahead.ts"

const library = join(import.meta.dirname, "..")
const source = join(library, "src")
const apps = join(library, "..", "..", "apps")
const restyles = newRestyles(source, null, knownRestyles)
const untranslated = newUntranslated(source, files(source, /\.tsx?$/), knownUntranslated, true)

type Rule = { name: string; hint: string; files: string[]; offenders: (text: string, path: string) => string[] }

function files(folder: string, pattern: RegExp): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name)
    if (statSync(path).isDirectory()) return files(path, pattern)
    return pattern.test(name) ? [path] : []
  })
}

/** This library's files and every app's: the apps' stylesheets scan all of them (globals.css @source). */
function everywhere(pattern: RegExp): string[] {
  return [
    ...files(source, pattern),
    ...readdirSync(apps).flatMap((app) => {
      const folder = join(apps, app, "src")
      return statSync(folder, { throwIfNoEntry: false })?.isDirectory() ? files(folder, pattern) : []
    }),
  ]
}

/** Known entries whose rule no longer puts a :has() ahead, or is gone. */
function staleHasAhead(): string[] {
  const left = new Set(
    everywhere(/\.css$/).flatMap((path) => {
      const file = path.split(/[\\/]/).pop()
      const text = readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")
      return [...text.matchAll(/([^{};]+)\{/g)].map((match) => `${file}|${match[1]!.trim().replace(/\s+/g, " ")}`)
    }),
  )
  return [...KNOWN_HAS_AHEAD].filter((key) => !left.has(key))
}

function pixels(value: number, unit: string) {
  return unit === "px" ? value : value * 16
}

const minimumPx = 12

const rules: Rule[] = [
  {
    name: "no card draws a coloured stripe down one side",
    hint: SIDE_STRIPE_HINT,
    files: files(source, /\.(css|tsx?)$/),
    offenders: sideStripeOffenders,
  },
  {
    name: "no Tailwind class puts :has() ahead of the element it styles",
    hint: HAS_AHEAD_HINT,
    // Every app's stylesheet scans this library and every app, so a use anywhere reaches all of them.
    files: everywhere(/\.tsx?$/),
    offenders: hasAheadOffenders,
  },
  {
    name: "no stylesheet puts :has() ahead of the element it styles",
    hint: HAS_AHEAD_HINT,
    files: everywhere(/\.css$/),
    offenders: hasAheadCssOffenders,
  },
  {
    name: "every known :has() ahead is still there",
    hint: "Remove the entry from KNOWN_HAS_AHEAD in lint/has-ahead.ts: the rule is gone or no longer puts :has() ahead.",
    files: staleHasAhead().length > 0 ? [join(import.meta.dirname, "has-ahead.ts")] : [],
    offenders: () => staleHasAhead().map((key) => ` ${key}`),
  },
  {
    name: "a build limit is declared once, in the shared build rules",
    hint: BUILD_LIMIT_HINT,
    files: files(source, /\.tsx?$/).filter(
      (path) => !BUILD_LIMIT_HOMES.some((home) => path.endsWith(join("lib", home))),
    ),
    offenders: buildLimitOffenders,
  },
  {
    name: "shared text is never smaller than 12px",
    hint: "Use text-xs (12px) or a type-* style.",
    files: files(source, /\.(tsx?|css)$/),
    offenders: (text) =>
      text.split("\n").flatMap((line, index) =>
        [
          // Tailwind arbitrary sizes such as text-[11px] or text-[0.65rem].
          ...line.matchAll(/text-\[(\d*\.?\d+)(px|rem|em)\]/g),
          // Inline styles and stylesheets such as fontSize: 10, fontSize: "10px" or font-size: 0.6rem.
          ...line.matchAll(/font-?[sS]ize:\s*["']?(\d*\.?\d+)(px|rem|em)?/g),
        ]
          .filter(([, value, unit = "px"]) => pixels(Number(value), unit) < minimumPx)
          .map(([match]) => `:${index + 1} ${match.trim()}`),
      ),
  },
  {
    name: "a stylesheet styles only the classes it owns",
    hint: RESTYLE_HINT,
    files: [...restyles.offenders.keys()],
    offenders: (_, path) => restyles.offenders.get(path) ?? [],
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
    name: "the Keycloak themes' copies of the tokens match tokens.css",
    hint: "Run node --experimental-strip-types lint/login-theme-tokens.ts --write in packages/ui.",
    files: loginStylesheets,
    offenders: (_, path) => loginTokenOffenders(path),
  },
  {
    name: "every known restyle is still there",
    hint: "Remove the entry from lint/known-restyles.ts: no rule styles that class from that sheet any more.",
    files: restyles.stale.length > 0 ? [join(import.meta.dirname, "known-restyles.ts")] : [],
    offenders: () => restyles.stale.map((key) => ` ${key}`),
  },
]

let failed = false
for (const rule of rules) {
  const found = rule.files.flatMap((path) =>
    rule.offenders(readFileSync(path, "utf8"), path).map((detail) => `  ${relative(library, path)}${detail}`),
  )
  if (found.length === 0) continue
  failed = true
  console.error(`✗ ${rule.name}\n${found.join("\n")}\n  ${rule.hint}`)
}
if (failed) process.exit(1)
console.log(`✓ ${rules.length} source rules pass`)
