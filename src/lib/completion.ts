const COMMON_WORDS = `the of and to in a is that for it as was with be by on not he i this are or his from at which but have an they you were her she their there one all we can been has would when who will more no if out so said what up its about into than them only other new some could time these two may then do first any my now such like our over man me even most made after also did many before must through back years where much your way well down should because each just those people mr how too little state good very make world still own see men work long get here between both life being under never day same another know while last might us great old year off come since against go came right used take three states himself few house use during without again place around however home small found thought went say part once general high upon school every don does got united left number course war until always away something fact though water less public put think almost hand enough far took head yet government system better set told nothing night end why didn call didn eyes face find going look asked later knock point word form write written document paragraph sentence line page title subtitle heading section guide step use using format style bold italic underline font size color quote list table note tip warning example learn learning notice pattern typing type letter build create design reader simply really quite start begin turn keep help need want try trying ready read reading next previous change changing same different light dark theme page screen version live real time quickly quiet clearly smooth subtle calm clear focus focused idea ideas small large short long single several second third fourth`

const tokenize = (text: string) => text.toLowerCase().match(/[a-z][a-z'’-]*/g) ?? [];

export interface Vocabulary {
  words: Map<string, number>;
  bigrams: Map<string, number>;
}

export function buildVocabulary(text: string): Vocabulary {
  const words = new Map<string, number>();
  const bigrams = new Map<string, number>();

  for (const word of COMMON_WORDS.split(/\s+/)) {
    if (word) words.set(word, 0.5);
  }

  let prev = '';
  for (const token of tokenize(text)) {
    const clean = token.replace(/['’-]+$/g, '');
    if (!clean || clean.length < 2) {
      prev = '';
      continue;
    }
    words.set(clean, (words.get(clean) ?? 0) + 1);
    if (prev) {
      const key = `${prev} ${clean}`;
      bigrams.set(key, (bigrams.get(key) ?? 0) + 1);
    }
    prev = clean;
  }

  return { words, bigrams };
}

const MAX_LOOKAHEAD = 14;

/**
 * One word, only when it clearly continues what is already typed.
 * `prev` is the word before the caret, used to prefer phrases you use often.
 */
export function suggestWord(partial: string, prev: string, vocab: Vocabulary | null): string | null {
  if (!vocab || partial.length < 2) return null;
  const lower = partial.toLowerCase();
  const prevLower = prev.toLowerCase();

  let best: string | null = null;
  let bestScore = 0;

  for (const [word, freq] of vocab.words) {
    if (word.length <= lower.length) continue;
    if (word.length - lower.length > MAX_LOOKAHEAD) continue;
    if (!word.startsWith(lower)) continue;
    if (!/^[a-z]+(?:'[a-z]+)?$/.test(word)) continue;

    let score = freq * 2 + 0.5;
    if (prevLower) score += (vocab.bigrams.get(`${prevLower} ${word}`) ?? 0) * 6;
    score -= (word.length - lower.length) * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = word;
    }
  }

  if (!best) return null;
  if (partial[0] !== partial[0].toLowerCase()) {
    best = best[0].toUpperCase() + best.slice(1);
  }
  return best;
}
