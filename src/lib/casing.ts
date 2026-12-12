import { topBlocks } from './editorUtils';

const STORAGE_KEY = 'inkwell.casing.v1';
const MAX_NAMES = 240;

/**
 * Canonical spelling of words you capitalise on purpose, keyed by lowercase
 * form. Names are learned from the document, so typing "john" becomes "John"
 * once you have written "John" yourself.
 */
export type ProperNouns = Map<string, string>;

const SENTENCE_END = /[.!?…]["'”’)\]]*\s+$/;
const ABBREVIATION =
  /\b(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|etc|e\.g|i\.e|approx|fig|no|vol|ch)\.\s+$/i;
const BOUNDARY = /[\s.,;:!?)\]"”’]/;

function startsSentence(before: string): boolean {
  if (before.trim() === '') return true;
  return SENTENCE_END.test(before);
}

export function loadProperNouns(): ProperNouns {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Map();
    const parsed = JSON.parse(raw) as Record<string, string>;
    const names: ProperNouns = new Map();
    for (const [key, value] of Object.entries(parsed)) {
      if (names.size >= MAX_NAMES) break;
      if (typeof value !== 'string' || !key) continue;
      if (!/^[A-Z][a-z]{1,}$/.test(value)) continue;
      names.set(key.toLowerCase(), value);
    }
    return names;
  } catch {
    return new Map();
  }
}

export function saveProperNouns(names: ProperNouns) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(names)));
  } catch {
    /* storage may be unavailable; capitalisation still works in this session */
  }
}

/**
 * Words written with a capital in the middle of a sentence are names as far as
 * the document is concerned. Sentence starts are skipped: capitalising "The"
 * at the start of a line says nothing about it being a name.
 */
/** Words that are capitalised in prose without being names. */
const NOT_NAMES = new Set([
  'enter',
  'escape',
  'tab',
  'shift',
  'delete',
  'backspace',
  'space',
  'click',
  'press',
  'select',
  'copy',
  'paste',
  'undo',
  'redo',
  'find',
  'save',
  'zoom',
  'print',
  'export',
  'import',
  'highlight',
  'next',
  'previous',
  'page',
  'note',
  'tip',
  'warning',
  'example',
]);

export function scanProperNounsIn(block: HTMLElement): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  if (block.querySelector('code, pre')) return found;

  const text = block.textContent ?? '';
  if (!text) return found;

  const pattern = /(^|[\s"'“‘([—-])([A-Z][a-z]{1,})/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const word = match[2];
    const index = match.index + match[1].length;
    // Ignore a word still being typed: it needs a real boundary after it.
    const after = text[index + word.length] ?? '';
    if (!after || /[A-Za-z'’]/.test(after)) continue;
    // Look past the separating whitespace to see what the word follows.
    const prefix = text.slice(0, index).replace(/[\s"'“‘([—-]+$/g, '');
    const previous = prefix[prefix.length - 1] ?? '';
    if (!prefix) continue;
    if (/[.!?…:—-]/.test(previous)) continue;
    if (word === 'I') continue;
    if (NOT_NAMES.has(word.toLowerCase())) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    found.push(word);
  }

  return found;
}

export function scanProperNouns(root: HTMLElement): string[] {
  return topBlocks(root).flatMap((block) => scanProperNounsIn(block));
}

/** Fold new names into the map. Returns true when anything was added. */
export function learnProperNouns(names: ProperNouns, words: string[]): boolean {
  let added = false;
  for (const word of words) {
    if (names.size >= MAX_NAMES) break;
    const key = word.toLowerCase();
    if (names.has(key)) continue;
    names.set(key, word);
    added = true;
  }
  return added;
}

function capitalizeWord(word: string, before: string, names: ProperNouns): string | null {
  if (word === 'i') return 'I';
  if (/^i['’](?:m|ve|ll|d)$/i.test(word)) return `I${word.slice(1)}`;

  const known = names.get(word.toLowerCase());
  if (known) return known;
  if (word !== word.toLowerCase()) return null;
  if (startsSentence(before) && !ABBREVIATION.test(before)) {
    return word[0].toUpperCase() + word.slice(1);
  }
  return null;
}

function wordStart(value: string, end: number): number {
  let index = end;
  while (index > 0 && /[A-Za-z'’]/.test(value[index - 1])) index -= 1;
  return index;
}

/**
 * Fix capitalisation as you type: the first letter of a sentence right away,
 * then names and the pronoun "I" once a word is finished. Uppercasing keeps
 * every offset the same, so the caret does not move.
 */
export function autocapitalize(root: HTMLElement, names: ProperNouns): boolean {
  const selection = window.getSelection();
  if (!selection || !selection.isCollapsed || selection.rangeCount === 0) return false;

  const node = selection.anchorNode;
  if (!node || node.nodeType !== Node.TEXT_NODE || !root.contains(node)) return false;
  const element = (node as Text).parentElement;
  if (!element || element.closest('code, pre')) return false;

  const original = node.nodeValue ?? '';
  if (!original) return false;

  const offset = selection.anchorOffset;
  let value = original;

  // The first letter of a sentence, corrected the moment it is typed.
  const typedIndex = offset - 1;
  if (typedIndex >= 0 && /[a-z]/.test(value[typedIndex]) && !/[A-Za-z'’]/.test(value[offset] ?? '')) {
    const before = value.slice(0, typedIndex);
    if (startsSentence(before) && !ABBREVIATION.test(before)) {
      value =
        value.slice(0, typedIndex) + value[typedIndex].toUpperCase() + value.slice(typedIndex + 1);
    }
  }

  // Names and "I" once the word is complete, i.e. a space or punctuation lands.
  const last = offset > 0 ? value[offset - 1] : '';
  if (last && BOUNDARY.test(last)) {
    const end = offset - 1;
    const start = wordStart(value, end);
    const word = value.slice(start, end);
    if (word) {
      const corrected = capitalizeWord(word, value.slice(0, start), names);
      if (corrected && corrected !== word) {
        value = value.slice(0, start) + corrected + value.slice(end);
      }
    }
  }

  if (value === original) return false;
  node.nodeValue = value;
  selection.collapse(node, Math.min(offset, value.length));
  return true;
}
