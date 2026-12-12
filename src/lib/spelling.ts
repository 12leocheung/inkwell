import { MORE, WORDS } from './words';

/**
 * Spelling against a real dictionary rather than a list of planted typos.
 *
 * A word is checked when you finish typing it. If it is not English, the
 * nearest dictionary words are found by edit distance; one is applied
 * automatically only when it is clearly the word you meant, so ordinary
 * uncommon words and names are never mangled. Nothing here leaves the browser.
 */

interface Entry {
  word: string;
  rank: number;
}

/** Dictionary in frequency order, so rank 1 is "the". */
const LIST: Entry[] = (() => {
  const seen = new Set<string>();
  const out: Entry[] = [];
  for (const word of WORDS.split(/\s+/)) {
    if (!word || seen.has(word)) continue;
    seen.add(word);
    out.push({ word, rank: out.length + 1 });
  }
  // The long tail of the dictionary, ranked after everything common.
  let tail = out.length + 1;
  for (const word of MORE.split(/\s+/)) {
    if (!word || seen.has(word)) continue;
    seen.add(word);
    out.push({ word, rank: tail });
    tail += 1;
  }
  return out;
})();

const RANK = new Map<string, number>();
for (const entry of LIST) RANK.set(entry.word, entry.rank);

/**
 * Spellings that are correct somewhere even though the frequency list leans
 * American, plus British grammar words and a few technical ones. Treating them
 * as known stops "colour" from being "corrected" to "color".
 */
const EXTRA = new Set(
  `colour colours coloured colouring colourful favourite favourites favour favoured favouring
   behaviour behaviours behavioural honour honours honoured honourable humour humorous rumour rumours
   labour labours laboured neighbour neighbours neighbourhood neighbours armour armoured harbour
   flavour flavours flavoured savour savoury odour odours vapour vigour valour glamour
   realise realises realised realising organise organises organised organising organisation
   organisations recognise recognises recognised recognising apologise apologised apologising
   criticise criticised analysing analysed analyse emphasises emphasised emphasise
   centre centres centred theatre theatres metre metres litre litres fibre fibres calibre
   catalogue catalogues dialogue dialogues analogue analogues programme programmes
   travelling travelled traveller travellers cancelled cancelling modelling modelled
   labelling labelled jewellery judgement judgements ageing whilst amongst learnt spelt dreamt
   defence offences offence licence practise practised grey aluminium aeroplane manoeuvre
   paediatric oestrogen archaeology mediaeval sceptical scepticism cosy draught plough
   pyjamas tyre kerb gaol
   email emails emailed online offline internet website websites webpage webpages
   login logged logout username usernames password passwords download downloads uploaded
   uploaded uploading uploads database databases server servers software hardware
   folder folders file files click clicking clicked scroll scrolling browser browsers
   tab tabs shortcut shortcuts toolbar dropdown checkbox button buttons
   api apis json html css javascript typescript python react node npm git github
   repo repos repo commit commits branch branches merge merged deploy deployed
   app apps backend frontend fullstack widget widgets
   wifi bluetooth podcast podcasts blockchain crypto dataset datasets
   spreadsheet spreadsheets screenshot screenshots workflow workflows readme
   startup startups feedback onboarding rollout backlog
   vite esbuild webpack docker kubernetes regex regexes refactor refactoring refactored
   config configs configure env localhost endpoint endpoints middleware
   async await boolean array arrays string strings integer payload
   decrypt encrypt cache cached caching query queries schema schemas
   linux windows macOS ios android ubuntu debian chrome firefox safari edge
   google apple microsoft amazon facebook twitter instagram youtube spotify netflix
   slack discord notion figma github gitlab jira trello zoom
   javascript js ts jsx tsx sql mysql postgres postgresql mongodb redis
   python django flask numpy pandas java kotlin swift golang rust ruby rails
   alice andrew anna anthony benjamin brian carol charlotte chris christopher daniel
   david emily emma ethan george hannah harry helen henry isabella jack jacob james
   jane jason jennifer jessica jessie john jonathan jose joshua julia karen kevin
   laura liam linda lisa lucas lucy maria mark martin mary matthew megan mia michael
   michelle nancy nathan nicole noah oliver olivia oscar patrick paul peter rachel
   rebecca richard robert ryan samuel sarah simon sophie stephen susan thomas tom
   tony victoria william zoe adam amy barbara betty brandon brian carl catherine
   charlie cindy claire connor diana dylan edward elena eric eva frank gary grace
   greg hannah harold harrison hugo ian isabel ivan jade jake jasmine jeff jeremy
   joel jordan juan judy katie keith kelly kim kyle leo leon louise marc margaret
   marina mario martha martina mason matt molly monica nina olga owen pamela philip
   phoebe ralph randy rita robin roger ronald rosa rose ross russell sally sam
   sandy scott sean sharon shirley stanley stella steve stuart terry theresa tina
   tracy travis tyler vanessa veronica vincent walter wendy wesley yvonne zack`
    .split(/\s+/)
    .filter(Boolean),
);

function baseRank(word: string): number {
  const known = RANK.get(word);
  if (known !== undefined) return known;
  if (EXTRA.has(word)) return 4000;
  return -1;
}

const DOUBLE_END = /([bcdfglmnprst])\1$/;

/**
 * A stem ending in vowel + consonant doubles that consonant before a suffix
 * (stop → stopped, run → running). Stripping the suffix off "stoped" or
 * "programing" would reach a real word, so those need rejecting: they are the
 * misspellings this is here to catch.
 */
function needsDoubling(stem: string): boolean {
  const last = stem[stem.length - 1] ?? '';
  if (!/[bcdfglmnprst]/.test(last)) return false;
  const before = stem[stem.length - 2] ?? '';
  const beforeThat = stem[stem.length - 3] ?? '';
  return /[aeiou]/.test(before) && beforeThat !== '' && !/[aeiou]/.test(beforeThat);
}

/**
 * Plausible base forms of an inflected word, so "running" and "cities" are
 * English without every form being in the list.
 */
function stems(word: string): string[] {
  const out: string[] = [];
  const push = (value: string): boolean => {
    if (value.length < 2) return false;
    out.push(value);
    if (DOUBLE_END.test(value)) {
      out.push(value.slice(0, -1));
      return true;
    }
    return false;
  };

  if (word.length > 4 && word.endsWith('ies')) push(`${word.slice(0, -3)}y`);
  if (word.length > 4 && word.endsWith('ied')) push(`${word.slice(0, -3)}y`);
  if (word.length > 3 && word.endsWith('es')) push(word.slice(0, -2));
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) push(word.slice(0, -1));
  if (word.length > 3 && word.endsWith('ly')) {
    push(word.slice(0, -2));
    if (word.endsWith('ily')) push(`${word.slice(0, -3)}y`);
  }

  const suffix = (ending: string) => {
    const stem = word.slice(0, -ending.length);
    if (!stem) return;
    // A real word keeps its consonant single (open → opened, visit → visiting)
    // unless that would need doubling, which means the spelling is wrong:
    // "stoped" and "programing" lose their doubled letter. The e-form is
    // still tried, so "making" finds "make".
    if (!needsDoubling(stem)) push(stem);
    push(`${stem}e`);
  };

  if (word.length > 3 && word.endsWith('ed')) {
    suffix('ed');
    const stem = word.slice(0, -1);
    if (/e$/.test(stem)) push(stem);
  }
  if (word.length > 4 && word.endsWith('ing')) suffix('ing');
  if (word.length > 3 && word.endsWith('est')) suffix('est');
  if (word.length > 3 && word.endsWith('er')) suffix('er');
  return out;
}

export function isKnownWord(word: string): boolean {
  const lower = word.toLowerCase().replace(/['’]s$/, '');
  if (!lower) return false;
  if (baseRank(lower) >= 0) return true;
  for (const stem of stems(lower)) if (baseRank(stem) >= 0) return true;
  return false;
}

/**
 * Edit distance capped at `limit`, counting a swap of adjacent letters as one
 * edit because that is the typo people actually make.
 */
const LONGEST = 24;
const pool = [new Int32Array(LONGEST), new Int32Array(LONGEST), new Int32Array(LONGEST)];

function distance(a: string, b: string, limit: number): number {
  const n = a.length;
  const m = b.length;
  if (n >= LONGEST - 1 || m >= LONGEST - 1) return limit + 1;
  if (Math.abs(n - m) > limit) return limit + 1;

  let prev2 = pool[0];
  let prev = pool[1];
  let curr = pool[2];
  prev2.fill(limit + 2);
  for (let j = 0; j <= m; j += 1) prev[j] = j;

  for (let i = 1; i <= n; i += 1) {
    curr[0] = i;
    let rowMin = i;
    for (let j = 1; j <= m; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, prev2[j - 2] + 1);
      }
      curr[j] = value;
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > limit) return limit + 1;
    const spare = prev2;
    prev2 = prev;
    prev = curr;
    curr = spare;
  }

  return prev[m];
}

export interface Near {
  word: string;
  rank: number;
  distance: number;
  prefix: number;
}

function commonPrefix(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  return i;
}

/**
 * How plausible a candidate is, lower being better: frequency, discounted by
 * how much of the word it shares with what was typed. A typo usually keeps the
 * start of the word, so "begining" is "beginning" rather than the commoner
 * "beijing", while a very frequent word still beats a rare one letter away.
 */
function weight(near: Near): number {
  return near.rank / (1 + near.prefix) ** 1.5;
}

/** Dictionary split by word length, so a scan only touches plausible words. */
const BY_LENGTH = new Map<number, Entry[]>();
for (const entry of LIST) {
  const bucket = BY_LENGTH.get(entry.word.length);
  if (bucket) bucket.push(entry);
  else BY_LENGTH.set(entry.word.length, [entry]);
}

/** The closest dictionary words, best first. */
export function nearestWords(word: string, limit = 2, keep = 4): Near[] {
  const lower = word.toLowerCase();
  const found: Near[] = [];
  for (let length = lower.length - limit; length <= lower.length + limit; length += 1) {
    const bucket = BY_LENGTH.get(length);
    if (!bucket) continue;
    for (const entry of bucket) {
      const d = distance(lower, entry.word, limit);
      if (d > limit) continue;
      found.push({
        word: entry.word,
        rank: entry.rank,
        distance: d,
        prefix: commonPrefix(lower, entry.word),
      });
    }
  }
  return found
    .sort((a, b) => a.distance - b.distance || weight(a) - weight(b))
    .slice(0, keep);
}

/** Suggestions for a word, most likely first. */
export function suggestSpelling(word: string, count = 4): string[] {
  const lower = word.toLowerCase();
  if (lower.length < 3) return [];
  return nearestWords(lower, 2, count).map((near) => near.word);
}

/** Below this rank a word is so uncommon that it is usually a typo. */
const RARE = 12000;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

/**
 * "abut" is a real word, so the checks below never look at it — but almost
 * nobody writing a paragraph means it. A very uncommon word with one letter
 * missing from the middle, where exactly one far commoner word fills the gap,
 * is a typo: abut → about, sate → state. Inserting at either end is excluded,
 * because "bout" and "ware" really are used on their own.
 */
function repairRareWord(lower: string): string | null {
  const own = baseRank(lower);
  if (own < 0 || own <= RARE || lower.length > 10) return null;

  const floor = own / 50;
  let best: string | null = null;
  let bestRank = Infinity;
  let rivals = 0;
  for (let i = 1; i < lower.length; i += 1) {
    for (const letter of ALPHABET) {
      const rank = baseRank(lower.slice(0, i) + letter + lower.slice(i));
      if (rank < 0 || rank >= floor) continue;
      if (rank < bestRank) {
        bestRank = rank;
        best = lower.slice(0, i) + letter + lower.slice(i);
      }
      rivals += 1;
    }
  }
  return rivals === 1 ? best : null;
}

/**
 * The dictionary holds contractions without their apostrophe, so a correction
 * has to put it back: "dowsnt" becomes "doesnt", which is still wrong to look
 * at. English has one of these, so they are listed rather than derived.
 */
const APOSTROPHE: Record<string, string> = {
  aint: "ain't",
  arent: "aren't",
  cant: "can't",
  couldnt: "couldn't",
  didnt: "didn't",
  doesnt: "doesn't",
  dont: "don't",
  hadnt: "hadn't",
  hasnt: "hasn't",
  havent: "haven't",
  isnt: "isn't",
  mightnt: "mightn't",
  mustnt: "mustn't",
  neednt: "needn't",
  shant: "shan't",
  shouldnt: "shouldn't",
  wasnt: "wasn't",
  werent: "weren't",
  wont: "won't",
  wouldnt: "wouldn't",
};

/**
 * The correction to apply on its own, or null when the evidence is thin. A
 * confident fix is either one edit away with a clear winner, or the only
 * dictionary word within two edits of a long word.
 */
export function autoFix(word: string): string | null {
  const fixed = fixWord(word.toLowerCase());
  return fixed ? APOSTROPHE[fixed] ?? fixed : null;
}

/** A contraction typed without its apostrophe, near enough to recognise. */
function fixContraction(lower: string): string | null {
  let best: string | null = null;
  let rivals = 0;
  for (const key of Object.keys(APOSTROPHE)) {
    if (Math.abs(key.length - lower.length) > 1) continue;
    if (distance(lower, key, 1) > 1) continue;
    if (best === null || key.length > best.length) {
      best = key;
      rivals = 1;
    } else {
      rivals += 1;
    }
  }
  return best && rivals === 1 ? APOSTROPHE[best] : null;
}

function fixWord(lower: string): string | null {
  if (lower.length < 4 || !/^[a-z]+$/.test(lower)) return null;
  // "doesnt" and "wont" are in the dictionary as they are; they still want
  // their apostrophe.
  if (APOSTROPHE[lower]) return APOSTROPHE[lower];
  if (isKnownWord(lower)) return repairRareWord(lower);
  // A half-remembered contraction, before the general dictionary scan takes
  // "havent" to "haven".
  const contraction = fixContraction(lower);
  if (contraction) return contraction;

  const near = nearestWords(lower, 2, 8);
  const best = near[0];
  if (!best || best.word === lower) return null;

  // A rival just as likely makes this a coin flip ("beter" is also "betel",
  // "beer", …); a misspelling should have one obvious correction.
  const runnerUp = near.slice(1).find((near) => near.distance === best.distance);
  if (runnerUp && weight(runnerUp) < weight(best) * 3) return null;

  if (best.distance === 1) {
    // In a short word every letter carries weight, so a fix that also changes
    // the first letter is more likely a real word than a typo ("vite" is not
    // a misspelling of "site").
    if (lower.length <= 5 && best.word[0] !== lower[0]) return null;
    return best.word;
  }

  // Two edits away needs a long word and a correction that is not obscure.
  if (lower.length < 7 || best.prefix < 2 || best.rank > 20000) return null;
  return best.word;
}
