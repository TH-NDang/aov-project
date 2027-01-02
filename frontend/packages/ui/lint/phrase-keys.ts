// The English phrases a phrasebook needs (ADR-084): everything the reader-facing code says through `text(vi, en)`, in
// the form the book has it, with `{0}`, `{1}` for the values. A phrase that chooses between forms, such as "1 hero" and
// "{0} heroes", gives one key for each.
import { existsSync, readFileSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import ts from "typescript"
import { hasVietnamese, markedViOnly } from "./ui-text.ts"

export interface PhraseKey {
  /** The English, as the book names it. */
  key: string
  vietnamese: string
  path: string
  line: number
}

/** The names of the helpers that take the Vietnamese and the English of a phrase, whatever letters they have. */
const HELPERS = new Set(["text", "t", "say", "ui", "pick", "words", "link", "added", "wikiText", "localeText"])

/** Vietnamese words of the tables that no mark tells apart from English. */
const PLAIN_VIETNAMESE = new Set(["Xanh", "Phe xanh", "Cao", "Xa", "Camera", "Khung camera", "FPS"])

/** Whether a pair is the two addresses of a thing, such as `outline` and `health-bar-colors`: no words for the reader. */
const isAddress = (pair: string[]) => pair.every((part) => /^[a-z0-9-]+$/.test(part)) && pair.join("").includes("-")

/** A phrase that chooses between more forms than this is read as one with a value in it. */
const MOST_FORMS = 24

/** A form of a phrase: its parts of text, with a value between each two. */
type Form = readonly string[]

const join2 = (left: readonly Form[], right: readonly Form[]): Form[] =>
  left.flatMap((a) => right.map((b) => [...a.slice(0, -1), a.at(-1)! + b[0]!, ...b.slice(1)]))

const VALUE: readonly Form[] = [["", ""]]

/** The forms a string expression can take, or null for one that is no string of the code. */
function formsOf(node: ts.Expression): readonly Form[] | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [[node.text]]
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))
    return formsOf(node.expression)
  if (ts.isConditionalExpression(node)) {
    const [first, second] = [formsOf(node.whenTrue), formsOf(node.whenFalse)]
    return first && second ? [...first, ...second] : null
  }
  if (ts.isTemplateExpression(node)) {
    let forms: readonly Form[] = [[node.head.text]]
    for (const span of node.templateSpans) {
      const inside = formsOf(span.expression) ?? VALUE
      forms = join2(join2(forms, forms.length * inside.length > MOST_FORMS ? VALUE : inside), [[span.literal.text]])
    }
    return forms
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const [first, second] = [formsOf(node.left), formsOf(node.right)]
    return first || second ? join2(first ?? VALUE, second ?? VALUE) : null
  }
  return null
}

const keyOf = (form: Form) => form.reduce((key, part, index) => (index ? `${key}{${index - 1}}${part}` : part), "")

/** Whether a phrase has words to translate, not only values and marks between them. */
const hasWords = (form: Form) => form.some((part) => /\p{L}/u.test(part))

function calledName(node: ts.CallExpression) {
  let callee: ts.Expression = node.expression
  // `localeText(locale)(vi, en)` and `useLocaleText()(vi, en)`.
  while (ts.isCallExpression(callee)) callee = callee.expression
  return ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : ""
}

const propertyName = (node: ts.PropertyName) =>
  ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isNumericLiteral(node) ? node.text : null

const ENGLISH_NAMES: Record<string, string> = { vi: "en", "vi-VN": "en-US", vietnamese: "english" }

/** The phrases of one source file. */
export function phraseKeys(source: string, path: string): PhraseKey[] {
  const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, kind)
  const keys: PhraseKey[] = []

  /** Reads two expressions as a phrase in both languages; a pair of no such strings is left alone. */
  const pair = (first: ts.Expression, second: ts.Expression, named: boolean) => {
    const [vietnamese, english] = [formsOf(first), formsOf(second)]
    if (!vietnamese || !english) return false
    const own = vietnamese.map(keyOf)
    // An address before the phrase, as in `link(url, vi, en)`.
    if (own.every((words) => /^https?:/.test(words))) return false
    if (isAddress([...own, ...english.map(keyOf)]) || markedViOnly(first, source)) return true
    if (!named && !own.some((words) => hasVietnamese(words) || PLAIN_VIETNAMESE.has(words))) return false
    // Two Vietnamese strings beside each other are a list, unless a helper says which is which.
    if (!named && english.map(keyOf).some(hasVietnamese)) return false
    const line = file.getLineAndCharacterOfPosition(second.getStart()).line + 1
    for (const form of new Set(english.filter(hasWords).map(keyOf)))
      keys.push({ key: form, vietnamese: own.join(" / "), path, line })
    return true
  }

  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const named = HELPERS.has(calledName(node)) || calledName(node) === "useLocaleText"
      for (let index = 0; index + 1 < node.arguments.length; index++)
        if (pair(node.arguments[index]!, node.arguments[index + 1]!, named)) break
    }
    if (ts.isArrayLiteralExpression(node))
      for (let index = 0; index + 1 < node.elements.length; index++)
        if (pair(node.elements[index]!, node.elements[index + 1]!, false)) index++
    if (ts.isObjectLiteralExpression(node)) {
      const values = new Map<string, ts.Expression>()
      for (const entry of node.properties.filter(ts.isPropertyAssignment)) {
        const name = propertyName(entry.name)
        if (name !== null) values.set(name, entry.initializer)
        // A table whose keys are the Vietnamese phrases and whose values are the English ones.
        const english = ts.isStringLiteral(entry.initializer) ? entry.initializer.text : null
        if (name && english && hasVietnamese(name) && !hasVietnamese(english) && /\p{L}/u.test(english)) {
          const line = file.getLineAndCharacterOfPosition(entry.getStart()).line + 1
          keys.push({ key: english, vietnamese: name, path, line })
        }
      }
      for (const [name, value] of values) {
        const beside = [ENGLISH_NAMES[name], name.replace(/Vi$/, "En"), `${name}En`, `${name}English`, "english", "en"]
        const english = beside.find((other) => other && other !== name && values.has(other))
        if (english)
          pair(
            value,
            values.get(english)!,
            name === "vi" || name === "vietnamese" || name.endsWith("Vi") || english === `${name}English`,
          )
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return keys
}

/**
 * The TypeScript files an entry file loads, through `./` and `@aov/ui/…` imports, dynamic ones too. What `outside` says
 * is another app's is left out, with what only that app loads.
 */
export function sourcesLoaded(
  entries: readonly string[],
  shared: string,
  outside: (path: string) => boolean = () => false,
) {
  const seen = new Set<string>()
  const queue = [...entries]
  const imports = /(?:from\s+|import\s+|import\()"([^"]+)"/g
  while (queue.length) {
    const path = queue.pop()!
    if (seen.has(path)) continue
    seen.add(path)
    for (const [, specifier] of readFileSync(path, "utf8").matchAll(imports)) {
      const base = specifier!.startsWith("@aov/ui/")
        ? join(shared, specifier!.slice("@aov/ui/".length))
        : specifier!.startsWith(".")
          ? resolve(dirname(path), specifier!)
          : null
      const found =
        base &&
        ["", ".ts", ".tsx", ".mts"].map((end) => base + end).find((file) => existsSync(file) && statSync(file).isFile())
      if (found && /\.(ts|tsx|mts)$/.test(found) && !outside(found)) queue.push(found)
    }
  }
  return [...seen].sort()
}
