// Lint rules about the Wiki's source itself. They read files, so they run as `pnpm lint`, not as tests.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative, resolve, sep } from "node:path"
import { newRestyles, RESTYLE_HINT } from "../../../packages/ui/lint/stylesheet-owners.ts"
import { newUntranslated, UNTRANSLATED_HINT } from "../../../packages/ui/lint/ui-text.ts"
import { phraseKeys, sourcesLoaded } from "../../../packages/ui/lint/phrase-keys.ts"
import { vietnameseInMarkup } from "../../../packages/ui/lint/vietnamese-in-markup.ts"
import { knownRestyles } from "./known-restyles.ts"
import { knownUntranslated } from "./known-untranslated.ts"
import { knownNativeTitles } from "./known-native-titles.ts"
import { nativeTitleCount } from "../../../packages/ui/lint/native-titles.ts"
import { BUILD_LIMIT_HINT, buildLimitOffenders } from "../../../packages/ui/lint/build-limits.ts"
import { cornerOffenders } from "../../../packages/ui/lint/corners.ts"
import { SIDE_STRIPE_HINT, sideStripeOffenders } from "../../../packages/ui/lint/side-stripes.ts"
import { stickyTopClasses, UNDER_HEADER_HINT, unmarkedStickyBars } from "./under-header.ts"
import { WIKI_LOGO } from "../src/lib/wiki-logo.ts"

const app = join(import.meta.dirname, "..")
const source = join(app, "src")
const locales = join(source, "locales")
// The books of the other languages are not written in Vietnamese and English.
const written = files(source, /\.tsx?$/).filter((path) => !path.startsWith(locales + sep))
const untranslated = newUntranslated(source, written, knownUntranslated)
const restyles = newRestyles(source, join(app, "../../packages/ui/src"), knownRestyles)
const nativeTitles = new Map(
  files(source, /\.tsx$/).map((path) => [
    relative(source, path).split(sep).join("/"),
    nativeTitleCount(readFileSync(path, "utf8")),
  ]),
)
const staleNativeTitles = Object.entries(knownNativeTitles)
  .filter(([path, known]) => (nativeTitles.get(path) ?? 0) < known)
  .map(([path, known]) => `${path} has ${nativeTitles.get(path) ?? 0}, listed ${known}`)

const stickyBars = new Set(files(source, /\.css$/).flatMap((path) => stickyTopClasses(readFileSync(path, "utf8"))))

// Every English phrase a page can show, with the place that says it, and the languages whose book must have it.
const shared = join(app, "../../packages/ui/src")
const entries = ["src/main.tsx", "scripts/prerender.mts", "scripts/share-server.mts"].map((entry) => join(app, entry))
// The share service draws Stream's links too (ADR-104), whose words are Stream's own, in Vietnamese and English.
const stream = join(app, "../aov-stream") + sep
const phrases = new Map(
  sourcesLoaded(entries, shared, (path) => path.startsWith(stream))
    .filter((path) => !path.startsWith(locales + sep))
    .flatMap((path) => phraseKeys(readFileSync(path, "utf8"), relative(join(app, "../.."), path)))
    .map((phrase) => [phrase.key, phrase]),
)
const placeholders = (words: string) => (words.match(/\{\w+\}/g) ?? []).sort().join(" ")

/** What is wrong with a language's book: a phrase it lacks, one nothing says any more, or a value it leaves out. */
async function bookProblems(path: string) {
  const { phrases: book } = (await import(path)) as { phrases: Record<string, string> }
  return [
    ...[...phrases.values()]
      .filter(({ key }) => !(key in book))
      .map(({ key, path: place, line }) => ` lacks ${JSON.stringify(key)} (${place}:${line})`),
    ...Object.keys(book)
      .filter((key) => !phrases.has(key.split("@@")[0]!))
      .map((key) => ` has ${JSON.stringify(key)}, which nothing says any more`),
    ...Object.entries(book)
      .filter(([key, words]) => placeholders(key.split("@@")[0]!) !== placeholders(words))
      .map(([key]) => ` leaves out or adds a value in ${JSON.stringify(key)}`),
  ]
}
const books = files(locales, /^[a-z]{2}(-[a-z]+)?\.ts$/)
const problems = new Map(await Promise.all(books.map(async (path) => [path, await bookProblems(path)] as const)))

const NATIVE_TITLE_HINT =
  "Name it with WikiTip (src/components/wiki-tip.tsx): `cut` for a name that may be cut short, `title`/`line` for a " +
  "mark or an icon button. The browser's plain box is not used in the Wiki."

type Rule = { name: string; hint: string; files: string[]; offenders: (text: string, path: string) => string[] }

const template = join(app, "index.html")
const logoFiles = Object.values(WIKI_LOGO) as string[]

/** Logo files a page names other than the ones of src/lib/wiki-logo.ts, and those that are missing from public/. */
function strayLogos(text: string, path: string) {
  const named = [...text.matchAll(/\/images\/[\w.-]*logo[\w.-]*\.(?:png|svg|webp|jpe?g)/g)].map(([file]) => file)
  const missing = path === template ? logoFiles.filter((file) => !existsSync(join(app, "public", file))) : []
  return [
    ...named.filter((file) => !logoFiles.includes(file)).map((file) => ` names ${file}`),
    ...missing.map((file) => ` WIKI_LOGO names ${file}, which public/ does not have`),
    ...(path === template && !text.includes(`rel="icon" type="image/png" href="${WIKI_LOGO.small}"`)
      ? [" has no tab icon of WIKI_LOGO.small"]
      : []),
  ]
}

/** The colors a canvas cannot read from tokens.css, by the file that writes them again. */
const DRAWN_COLORS: Record<string, readonly (readonly [constant: string, token: string])[]> = {
  "scripts/share/brand.mts": [
    ["BRAND_INK", "--aov-brand-wiki-ink"],
    ["BRAND_ACCENT", "--aov-brand-wiki-accent"],
    ["STREAM_INK", "--aov-stream-snow"],
    ["STREAM_ACCENT", "--aov-stream-lavender"],
    ["STREAM_NIGHT", "--aov-stream-night"],
    ["STREAM_SOFT", "--aov-stream-text-muted"],
    ["STREAM_BLUE", "--aov-stream-blue"],
    ["STREAM_RED", "--aov-stream-red"],
    ["STREAM_MIST", "--aov-stream-mist"],
    ["STREAM_GRAPHITE", "--aov-stream-graphite"],
  ],
  "scripts/share/change-marks.mts": [
    ["STRONGER", "--aov-wiki-danger"],
    ["WEAKER", "--aov-wiki-success"],
    ["REWORKED", "--aov-wiki-warning"],
    ["ADJUSTED", "--aov-wiki-info"],
  ],
}

/** The colors of the drawn pictures that differ from tokens.css. */
function drawnColorDrift(text: string, path: string) {
  const tokens = readFileSync(join(app, "../../packages/ui/src/styles/tokens.css"), "utf8")
  return DRAWN_COLORS[relative(app, path).split(sep).join("/")]!.flatMap(([constant, token]) => {
    const drawn = text.match(new RegExp(`${constant} = "(#[0-9a-f]{6})"`, "i"))?.[1]
    const declared = tokens.match(new RegExp(`${token}: (#[0-9a-f]{6});`, "i"))?.[1]
    return drawn && drawn.toLowerCase() === declared?.toLowerCase()
      ? []
      : [` ${constant} is ${drawn}, ${token} is ${declared}`]
  })
}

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

function target(from: string, specifier: string) {
  const base = resolve(dirname(from), specifier)
  return ["", ".ts", ".tsx"].map((ext) => base + ext).find((path) => existsSync(path) && statSync(path).isFile())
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

const rules: Rule[] = [
  {
    name: "every page names the logo of src/lib/wiki-logo.ts",
    hint:
      "Use WIKI_LOGO from src/lib/wiki-logo.ts; index.html and the stylesheets, which cannot import it, write its " +
      "small path. A new logo changes that file and these together.",
    files: [template, ...files(source, /\.(css|tsx?)$/)],
    offenders: strayLogos,
  },
  {
    name: "the drawn pictures use the colors of tokens.css",
    hint:
      "Set each color to its token (DRAWN_COLORS in lint/source-rules.ts): BRAND_INK and BRAND_ACCENT to " +
      "--aov-brand-wiki-ink and --aov-brand-wiki-accent, the STREAM_ ones to Stream's dark theme, those of the kinds " +
      "of change to the Wiki's.",
    files: Object.keys(DRAWN_COLORS).map((path) => join(app, path)),
    offenders: drawnColorDrift,
  },
  {
    name: "no card draws a coloured stripe down one side",
    hint: SIDE_STRIPE_HINT,
    files: files(source, /\.(css|tsx?)$/),
    offenders: sideStripeOffenders,
  },
  {
    name: "a corner takes the Wiki's own values",
    hint:
      "Everything is square but a face, a dot and what the game draws round (DESIGN-TOKENS.md). Write a radius token " +
      "such as var(--aov-radius-control), which src/wiki.css sets for the whole app, or 50% for what is round.",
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
      "A package missing from the web image would stop the job before it can put a new release out (ADR-022, " +
      "addendum of 19/11/2026). Use it from scripts/prerender.mts, which the job loads on demand.",
    files: [join(app, "scripts/prerender-job.mts")],
    offenders: (_, path) => packagesLoaded(path),
  },
  {
    name: "interface text in markup has an English counterpart",
    hint: 'Write the words as text("…", "…") from useWikiText, with the English beside the Vietnamese.',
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
    name: "each language's book has every phrase of the Wiki",
    hint: "Write the phrase in src/locales/<language>.ts by its English, keeping its {0} and {1} (ADR-084).",
    files: books,
    offenders: (_, path) => problems.get(path) ?? [],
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
    name: "no element of the page uses the browser's own title box",
    hint: NATIVE_TITLE_HINT,
    files: files(source, /\.tsx$/),
    offenders: (_, path) => {
      const name = relative(source, path).split(sep).join("/")
      const count = nativeTitles.get(name) ?? 0
      const known = knownNativeTitles[name] ?? 0
      return count > known ? [` gives ${count - known} more element${count - known === 1 ? "" : "s"} a title`] : []
    },
  },
  {
    name: "every known title box count is still right",
    hint: "Lower the count in lint/known-native-titles.ts (remove the entry at 0): the file has fewer title boxes now.",
    files: staleNativeTitles.length > 0 ? [join(import.meta.dirname, "known-native-titles.ts")] : [],
    offenders: () => staleNativeTitles.map((entry) => ` ${entry}`),
  },
  {
    name: "every bar that sticks at --wiki-sticky-top follows the tucked header",
    hint: UNDER_HEADER_HINT,
    files: files(source, /\.tsx$/),
    offenders: (text) => unmarkedStickyBars(text, stickyBars),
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
