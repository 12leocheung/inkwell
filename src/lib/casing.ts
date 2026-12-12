import { blockOf, topBlocks } from './editorUtils';
import { isCodeWord, looksLikeCode } from './code';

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
  // Identifiers in code are not names, however capitalised they look.
  if (looksLikeCode(block)) return found;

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

/**
 * Places, languages, nationalities, days and months: words that are always
 * capitalised in prose, so you do not have to have written them before.
 * Ambiguous words ("may", "march", "august", "polish", "turkey", "nice")
 * are deliberately left out.
 */
const PLACES = new Set(
  `france spain italy germany japan china india canada australia brazil mexico argentina chile peru
   colombia venezuela cuba haiti jamaica ireland iceland norway sweden finland denmark netherlands
   belgium switzerland austria hungary poland czechia slovakia slovenia croatia serbia bosnia
   montenegro albania greece bulgaria romania moldova ukraine belarus lithuania latvia estonia
   russia georgia armenia azerbaijan kazakhstan uzbekistan tajikistan turkmenistan mongolia nepal
   bhutan bangladesh pakistan afghanistan iran iraq syria lebanon jordan israel egypt libya tunisia
   algeria morocco sudan ethiopia somalia eritrea kuwait bahrain qatar oman yemen saudi
   nigeria ghana senegal mali niger chad cameroon gabon congo angola zambia zimbabwe botswana
   namibia mozambique madagascar mauritius rwanda burundi uganda kenya tanzania malawi
   thailand vietnam laos cambodia myanmar malaysia indonesia philippines singapore brunei
   korea taiwan fiji samoa tonga vanuatu maldives bhutan
   paris london berlin madrid rome milan naples venice tokyo osaka kyoto beijing shanghai seoul
   mumbai delhi bangkok sydney melbourne toronto vancouver chicago boston seattle houston dallas
   denver atlanta miami dublin edinburgh manchester liverpool bristol oxford cambridge amsterdam
   brussels vienna zurich geneva munich hamburg frankfurt lisbon barcelona valencia seville prague
   warsaw budapest athens istanbul cairo nairobi lagos dubai doha moscow kyiv stockholm oslo
   copenhagen helsinki reykjavik bogota caracas havana santiago lisbon
   english french spanish german italian portuguese dutch russian swedish norwegian danish
   finnish greek arabic hebrew hindi bengali urdu chinese japanese korean thai vietnamese
   indonesian malay swahili latin european african asian american british canadian australian
   mexican brazilian swiss irish scottish welsh
   europe africa asia oceania antarctica
   monday tuesday wednesday thursday friday saturday sunday
   january february april june july september october november december`
    .split(/\s+/)
    .filter(Boolean),
);

function capitalizeWord(word: string, before: string, names: ProperNouns): string | null {
  if (word === 'i') return 'I';
  if (/^i['’](?:m|ve|ll|d)$/i.test(word)) return `I${word.slice(1)}`;

  // "const x = 1" should not become "Const": this is a keyword, not a name.
  if (isCodeWord(word)) return null;

  const known = names.get(word.toLowerCase());
  if (known) return known;
  if (PLACES.has(word)) return word[0].toUpperCase() + word.slice(1);
  // A sentence never starts with the possessive "its". This runs before the
  // lowercase guard because the first letter is already capitalised instantly.
  if (word.toLowerCase() === 'its' && word !== 'ITS' && startsSentence(before)) {
    return "It's";
  }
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

  const block = blockOf(element, root);
  if (block && looksLikeCode(block)) return false;

  const original = node.nodeValue ?? '';
  if (!original) return false;

  const offset = selection.anchorOffset;
  let value = original;
  let shift = 0;

  // Sentence starts, names and "I" once the word is complete, i.e. a space or
  // punctuation lands. Waiting for the boundary is what lets a line that turns
  // out to be code keep its lower-case first word.

  const last = offset > 0 ? value[offset - 1] : '';
  if (last && BOUNDARY.test(last)) {
    const end = offset - 1;
    const start = wordStart(value, end);
    const word = value.slice(start, end);
    if (word) {
      const corrected = capitalizeWord(word, value.slice(0, start), names);
      if (corrected && corrected !== word) {
        value = value.slice(0, start) + corrected + value.slice(end);
        // "its" becomes "it's", so the caret has to move with the extra letter.
        shift += corrected.length - word.length;
      }
    }
  }

  if (value === original) return false;
  node.nodeValue = value;
  selection.collapse(node, Math.max(0, Math.min(offset + shift, value.length)));
  return true;
}
