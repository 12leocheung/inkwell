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

/**
 * Phrases worth finishing for you. Only offered once you are at least two
 * words in ("in o" or "in order "), so a single common word never spawns a
 * ghost out of nowhere.
 */
const PHRASES = `in order to
as well as
of course
a lot of
on the other hand
at the same time
in terms of
with respect to
for example
for instance
in addition to
as a result
in fact
in general
at least
at the moment
in the meantime
according to
based on the
in this case
in other words
as long as
so that you
thank you for
i would like to
it is important to
there is no
there are no
this is a
that is the
we need to
you can see
make sure that
keep in mind
one of the
the same as
as soon as
by the way
in the end
the fact that
not only the
rather than the
more than the
less than a
the rest of the
a number of
the end of the
at the end of
in the middle of
in front of the
on top of the
as part of the
with the help of
in spite of the
in case of
in charge of the
the reason why
do not have
does not matter
i think that
i want to
i need to
you have to
we have to
they have to
it will be
it was a
there was a
there is a
this was the
that was the
would like to
should be able to
have been a
has been a
will be able to
going to be a
such as the
especially when the
and then the
but also the
which means that
which is why
it is not
it is a
that is not
this is not
you are not
we are not
they are not
i am not
as far as
by the end of
over the last
in the first place
on the one hand
for the first time
in a way that
the way that
no matter what
at the very least
in most cases
in some cases
in many ways
at this point
for a long time
in the past
in the future
and so on
if you want to
when it comes to
the more you
the less you
as much as
just as the
even though the
even if the
rather than a
more important than
better than the
the best way to
a way to
the ability to
the need to
the right to
the chance to
the decision to
i have been
i have a
i do not
do not know
did not have
would have been
could have been
should have been
might have been
will not be
is not a
are not the
was not the`
  .trim()
  .split('\n')
  .map((line) => line.trim());

const MAX_PHRASE_GHOST = 26;

/**
 * Multi-word completion: the rest of a known phrase once you have typed its
 * first word plus a letter of the next ("in o" → "rder to"), or its first two
 * words ("in order " → "to"). Returns only the text still missing.
 */
export function suggestPhrase(before: string): string | null {
  const text = before.toLowerCase();
  if (text.length < 4) return null;

  const trimmed = text.replace(/\s+$/, '');
  const typedWords = trimmed ? trimmed.split(/\s+/).length : 0;
  // One word on its own is too little to guess at a phrase.
  if (typedWords < 2) return null;

  let best: string | null = null;
  let bestPrefix = 0;

  for (const phrase of PHRASES) {
    const limit = Math.min(phrase.length - 1, 30);
    for (let length = limit; length >= 3; length -= 1) {
      const prefix = phrase.slice(0, length);
      if (!text.endsWith(prefix)) continue;
      if (!prefix.includes(' ')) break;
      const start = text.length - length;
      const previous = text[start - 1] ?? '';
      if (previous && /[a-z0-9'’]/.test(previous)) continue;
      const rest = phrase.slice(length);
      if (!rest || rest.length > MAX_PHRASE_GHOST) continue;
      if (length > bestPrefix) {
        bestPrefix = length;
        best = rest;
      }
      break;
    }
  }

  return best;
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
