/**
 * Deciding whether a block is code. Prose gets capitalisation, spelling fixes
 * and completion; code gets left exactly as typed.
 *
 * The rules lean towards prose: a false positive leaves a sentence lowercase,
 * which is more annoying than a line of code getting its first letter
 * capitalised.
 */
const CODE_START = new RegExp(
  '^\\s*(?:' +
    [
      '#include\\b',
      '#define\\b',
      '#!',
      '//',
      '/\\*',
      '<!--',
      'const\\b',
      'let\\b',
      'var\\b',
      'def\\s',
      'fn\\s',
      'func\\s',
      'import\\b',
      'export\\b',
      'console\\.',
      'print\\(',
      'echo\\s',
      '\\.\\w+\\s*\\(',
      '\\{\\s*$',
      '--\\s',
    ].join('|') +
    ')',
  'i',
);

/** SQL is written in capitals, and "Update the file" is a sentence. */
const SQL_START = /^\s*(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|WITH)\b/;

/** Tags, arrows, comparisons, template literals: not something prose uses. */
const MARKUP = /<\/?[a-z][\w-]*(?:\s+[\w-]+=|>|\/>)/;
const CODE_PUNCT = /=>|===?|!==?|&&|\|\||\+\+|\$\{|\?\.|::|->/;

/** Keywords that show up in code but also in perfectly ordinary sentences. */
const CODE_WORDS =
  /\b(?:const|let|var|def|function|class|import|export|return|void|null|undefined|async|await|public|private|interface|struct|enum|int|float|string|bool|true|false|this|self|echo|printf|sudo|npm|git|SELECT|INSERT|UPDATE|CREATE|DELETE)\b/i;

const URL_OR_EMAIL = /(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+/g;

/** Punctuation that prose hardly ever uses: braces, brackets, angle brackets, semicolons. */
const CODE_MARKERS = /[{}[\]<>|`$;=]/g;

/**
 * Words that begin a line of code often enough that capitalising them would
 * be wrong, but that also start sentences ("Return", "Class", "Let") — those
 * are handled by the block scan instead.
 */
const CODE_WORDS_EXACT = new Set([
  'const',
  'var',
  'def',
  'function',
  'import',
  'export',
  'async',
  'await',
  'public',
  'private',
  'interface',
  'package',
  'console',
  'fn',
  'func',
  'struct',
  'enum',
]);

export function isCodeWord(word: string): boolean {
  return CODE_WORDS_EXACT.has(word.toLowerCase());
}

export function looksLikeCode(block: HTMLElement): boolean {
  if (!block || block.nodeType !== Node.ELEMENT_NODE) return false;
  if (block.tagName === 'PRE' || block.tagName === 'CODE') return true;
  if (block.querySelector('pre, code')) return true;

  const raw = (block.innerText ?? block.textContent ?? '').trim();
  if (!raw) return false;

  // Links and addresses are punctuation-heavy but perfectly ordinary prose.
  const text = raw.replace(URL_OR_EMAIL, ' ').trim();

  if (CODE_START.test(text) || SQL_START.test(text) || MARKUP.test(text)) return true;
  if (CODE_PUNCT.test(text)) return true;

  let score = 0;
  const letters = (text.match(/[A-Za-z]/g) ?? []).length;
  const markers = (text.match(CODE_MARKERS) ?? []).length;
  if (letters > 2) {
    const ratio = markers / letters;
    if (ratio >= 0.12) score += 2;
    else if (ratio >= 0.05) score += 1;
  }
  // Indented lines are nearly always code; prose paragraphs are not indented.
  if (/^[ \t]{2,}|\t/m.test(raw)) score += 2;
  if (/\b[a-z]+_[a-z]+\b/.test(text)) score += 1;
  if (CODE_WORDS.test(text)) score += 1;
  if (/^[.#][a-z][\w-]*\s*\{|\b[a-z-]+:\s*[^,.;\s]+\s*;/m.test(text)) score += 1;

  return score >= 3;
}
