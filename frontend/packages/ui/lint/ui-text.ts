// Reads the interface words of a source file: each Vietnamese phrase and the English written beside it, or none. The
// public apps' lint rules use it to keep new Vietnamese from going without English, and Admin's translation page
// builds its list of interface words from it. Words go through the apps' `text(vietnamese, english)` helper; a table
// keeps the two languages together, as `[vietnamese, english]`, `{ vi, en }` or `{ "vietnamese": "english" }`.
import { readFileSync } from "node:fs"
import { relative, sep } from "node:path"
import ts from "typescript"

const VIETNAMESE = /[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i

/** Calls that read Vietnamese found in game text or user input, not words shown to the reader. */
const MATCHERS = new Set([
  "includes",
  "startsWith",
  "endsWith",
  "indexOf",
  "lastIndexOf",
  "test",
  "match",
  "matchAll",
  "replace",
  "replaceAll",
  "split",
  "search",
  "has",
  "get",
  "RegExp",
])

/** A comment that marks code whose Vietnamese is not interface text, followed by why: `// vi-only: game text`. */
const VI_ONLY = /\bvi-only:/

/** One phrase of interface text. */
export interface UiPhrase {
  line: number
  vietnamese: string
  /** The English written beside it; null when there is none or it repeats the Vietnamese. */
  english: string | null
  /** True for words written straight into JSX, which the markup rule already reports. */
  markup: boolean
}

export const hasVietnamese = (text: string) => VIETNAMESE.test(text)

const words = (text: string) => text.replace(/\s+/g, " ").trim()

/**
 * English that quotes a Vietnamese name, such as a game blessing the English keeps in Vietnamese: at most a third of
 * its words have Vietnamese letters.
 */
function readsAsEnglish(text: string) {
  const all = words(text).split(" ")
  return all.filter(hasVietnamese).length * 3 <= all.length
}

/** A placeholder's name: the variable or property it reads, else an ellipsis, since its own words are read apart. */
function placeholder(expression: ts.Expression) {
  if (ts.isIdentifier(expression)) return expression.text
  if (ts.isPropertyAccessExpression(expression) && !hasVietnamese(expression.getText())) return expression.name.text
  return "…"
}

/** The words of a string, or null for any other expression. A placeholder reads `{name}`, as the code names it. */
function stringOf(node: ts.Node | undefined): string | null {
  if (!node) return null
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  if (ts.isTemplateExpression(node))
    return (
      node.head.text +
      node.templateSpans.map((span) => `{${placeholder(span.expression)}}${span.literal.text}`).join("")
    )
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))
    return stringOf(node.expression)
  return null
}

/** The English of a phrase: a string, or a choice between strings such as `count === 1 ? "1 item" : "{count} items"`. */
function englishOf(node: ts.Node): string | null {
  const own = stringOf(node)
  if (own !== null) return own
  if (ts.isConditionalExpression(node)) {
    const [first, second] = [englishOf(node.whenTrue), englishOf(node.whenFalse)]
    if (first !== null && second !== null) return first === second ? first : `${first} / ${second}`
  }
  return null
}

function propertyName(node: ts.PropertyName) {
  if (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isNumericLiteral(node)) return node.text
  return null
}

/**
 * The properties that may hold the English of property `name` in the same object: `en` beside `vi`, `shortEn` beside
 * `shortVi`, `english` or `labelEn` beside `label`.
 */
function englishKeys(name: string) {
  return [
    name === "vi" ? "en" : "",
    name === "vi-VN" ? "en-US" : "",
    name.endsWith("Vi") ? `${name.slice(0, -2)}En` : "",
    name.replace(/vietnamese/i, (word) => (word[0] === "V" ? "English" : "english")),
    `${name}En`,
    `${name}English`,
    "english",
    "en",
  ].filter((key) => key && key !== name)
}

/** Whether the string is read against text rather than shown: compared, matched, a type or a key. */
function isNotShown(node: ts.Node) {
  const parent = node.parent
  if (!parent) return false
  if (ts.isLiteralTypeNode(parent) || ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) return true
  if (ts.isExternalModuleReference(parent) || ts.isImportTypeNode(parent)) return true
  if (ts.isCaseClause(parent) && parent.expression === node) return true
  if (ts.isBinaryExpression(parent)) {
    const operator = parent.operatorToken.kind
    if (
      operator === ts.SyntaxKind.EqualsEqualsEqualsToken ||
      operator === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
      operator === ts.SyntaxKind.EqualsEqualsToken ||
      operator === ts.SyntaxKind.ExclamationEqualsToken ||
      operator === ts.SyntaxKind.InKeyword
    )
      return true
  }
  if (
    (ts.isCallExpression(parent) || ts.isNewExpression(parent)) &&
    parent.arguments?.includes(node as ts.Expression)
  ) {
    const callee = parent.expression
    const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isIdentifier(callee) ? callee.text : ""
    if (MATCHERS.has(name)) return true
  }
  if (ts.isElementAccessExpression(parent) && parent.argumentExpression === node) return true
  return false
}

/** Whether a `// vi-only: …` comment stands before the string's statement, or before any node that holds it. */
export function markedViOnly(node: ts.Node, text: string) {
  for (let current: ts.Node | undefined = node; current && !ts.isSourceFile(current); current = current.parent) {
    const comments = [
      ...(ts.getLeadingCommentRanges(text, current.getFullStart()) ?? []),
      ...(ts.getTrailingCommentRanges(text, current.getEnd()) ?? []),
    ]
    if (comments.some((range) => VI_ONLY.test(text.slice(range.pos, range.end)))) return true
  }
  return false
}

/** Every phrase of interface text in a TypeScript or TSX file, in source order. */
export function uiPhrases(text: string, path: string): UiPhrase[] {
  const file = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const phrases: UiPhrase[] = []
  const paired = new Set<ts.Node>()
  const lineOf = (node: ts.Node) => file.getLineAndCharacterOfPosition(node.getStart()).line + 1
  const add = (node: ts.Node, vietnamese: string, english: string | null, markup = false) => {
    const own = english !== null && words(english) !== words(vietnamese) && english.trim() ? words(english) : null
    phrases.push({ line: lineOf(node), vietnamese: words(vietnamese), english: own, markup })
  }
  /**
   * Reads two strings as one phrase and its English. Where the code says which is which, a `text(vi, en)` call or a
   * `{ vi, en }` object, the English may quote a Vietnamese name; elsewhere two Vietnamese strings are a list.
   */
  const pair = (vietnameseNode: ts.Node, englishNode: ts.Node, quoting = false) => {
    const vietnamese = stringOf(vietnameseNode)
    const english = englishOf(englishNode)
    if (vietnamese === null || english === null || !hasVietnamese(vietnamese)) return false
    // A second string that only repeats the first stands in place of its English, and reads as none.
    if (hasVietnamese(english) && words(english) !== words(vietnamese) && !(quoting && readsAsEnglish(english)))
      return false
    paired.add(vietnameseNode)
    paired.add(englishNode)
    add(vietnameseNode, vietnamese, english)
    return true
  }

  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node))
      for (let index = 0; index + 1 < node.arguments.length; index++)
        if (pair(node.arguments[index]!, node.arguments[index + 1]!, true)) break
    // A row of a table: each Vietnamese string followed by its English, as in [code, vietnamese, english, icon].
    if (ts.isArrayLiteralExpression(node))
      for (let index = 0; index + 1 < node.elements.length; index++)
        if (pair(node.elements[index]!, node.elements[index + 1]!)) index++
    if (ts.isConditionalExpression(node) && !pair(node.whenFalse, node.whenTrue)) pair(node.whenTrue, node.whenFalse)
    if (ts.isObjectLiteralExpression(node)) {
      const byName = new Map<string, ts.Expression>()
      for (const entry of node.properties.filter(ts.isPropertyAssignment)) {
        const name = propertyName(entry.name)
        if (name !== null) byName.set(name, entry.initializer)
      }
      for (const [name, value] of byName) {
        if (!hasVietnamese(stringOf(value) ?? "")) continue
        const english = englishKeys(name)
          .map((key) => byName.get(key))
          .find((candidate) => candidate && englishOf(candidate) !== null)
        if (english) pair(value, english, true)
      }
    }
    if (ts.isPropertyAssignment(node) && ts.isStringLiteral(node.name) && hasVietnamese(node.name.text)) {
      const english = stringOf(node.initializer)
      if (english !== null && !hasVietnamese(english)) {
        paired.add(node.name)
        paired.add(node.initializer)
        add(node.name, node.name.text, english)
      }
    }

    if (ts.isJsxText(node) && hasVietnamese(node.text)) {
      if (!markedViOnly(node, text)) add(node, node.text, null, true)
    } else if (!paired.has(node) && !ts.isJsxText(node)) {
      const vietnamese = stringOf(node)
      const own = vietnamese !== null && (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node))
      if (own && hasVietnamese(vietnamese) && !isNotShown(node) && !markedViOnly(node, text)) {
        const inMarkup = !!node.parent && (ts.isJsxAttribute(node.parent) || ts.isJsxExpression(node.parent))
        // A property key that names a Vietnamese phrase with no English value reads as a lookup key, not as words.
        if (!(ts.isPropertyAssignment(node.parent) && node.parent.name === node)) add(node, vietnamese, null, inMarkup)
      }
    }
    // A template's own spans are read with it; its placeholders may hold phrases of their own.
    if (ts.isTemplateExpression(node)) node.templateSpans.forEach((span) => visit(span.expression))
    else ts.forEachChild(node, visit)
  }
  visit(file)
  return phrases
}

/**
 * The phrases with no English beside them. Words written straight into markup are left out unless `markup` is set:
 * the public apps' markup rule already reports them.
 */
export const untranslated = (text: string, path: string, markup = false) =>
  uiPhrases(text, path).filter((phrase) => phrase.english === null && (markup || !phrase.markup))

/**
 * The files whose phrases without English outnumber those `known` allows, each with its phrases, and the entries of
 * `known` that allow more than the file has now, which must be lowered so the list only shrinks. `known` maps a path
 * under `source` to the count the file had when the rule came.
 */
export function newUntranslated(source: string, paths: string[], known: Record<string, number>, markup = false) {
  const offenders = new Map<string, string[]>()
  const counts = new Map<string, number>()
  for (const path of paths) {
    const key = relative(source, path).split(sep).join("/")
    const found = untranslated(readFileSync(path, "utf8"), path, markup)
    counts.set(key, found.length)
    if (found.length > (known[key] ?? 0))
      offenders.set(
        path,
        found.map((phrase) => `:${phrase.line} ${phrase.vietnamese.slice(0, 70)}`),
      )
  }
  const stale = Object.entries(known)
    .filter(([key, allowed]) => (counts.get(key) ?? 0) < allowed)
    .map(([key, allowed]) => `${key}: ${allowed} → ${counts.get(key) ?? 0}`)
  return { offenders, stale }
}

export const UNTRANSLATED_HINT =
  'Write the English beside the Vietnamese: text("…", "…"), [vietnamese, english] or { vi, en }. ' +
  "Vietnamese that is game text, not interface words, gets a `// vi-only: <why>` comment."
