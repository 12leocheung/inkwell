import type { Doc } from './types';

const STORAGE_KEY = 'inkwell.docs.v1';

/** Older documents used the previous accent colour for quote borders. */
const LEGACY_ACCENT = /rgba\(106,\s*90,\s*249,\s*0?\.4\)/g;

const SUBTITLE_STYLE =
  'font-size:20.1px;font-weight:550;text-decoration:underline;text-underline-offset:5px;line-height:1.4;margin-top:0.55em;margin-bottom:0.2em;';

const WELCOME_HTML = `<p style="font-size:30.1px;font-weight:650;line-height:1.2;margin-bottom:0.32em;">The page that learns your style</p>
<p>Inkwell is a word processor that pays attention to how you build a page. Bold a title, underline the short lines, change a size — and it quietly works out the pattern. The next line that belongs to that pattern arrives already formatted.</p>
<p style="${SUBTITLE_STYLE}">Nothing here needs to be configured</p>
<p>There are no rules to set up and no dialogs to fill in. The two underlined headings above and below this paragraph are the entire training set; by the time you finish reading, Inkwell has already learned them.</p>
<p style="${SUBTITLE_STYLE}">Type the next one and watch</p>
<p>Press Enter after this paragraph and write a short line with no full stop. The underline and the size arrive on their own, while you type. A small dot in the margin marks anything the engine formatted, and the toast at the bottom of the screen can undo it in one click.</p>
<blockquote style="font-style:italic;">The page should remember your habits better than you do.</blockquote>
<p>Everything else is the editor you already expect: bold and italics, colours and highlights, lists, tables, links, alignment, find and replace, word count, print, and export. Documents save in this browser as you type.</p>
<ol><li>Write a paragraph or two in your own voice.</li><li>Underline a short heading you have just written.</li><li>Write another one and press Enter.</li></ol>`;

const NOTES_HTML = `<p style="font-size:30.1px;font-weight:650;line-height:1.2;margin-bottom:0.32em;">Field notes on quiet software</p>
<p style="${SUBTITLE_STYLE}">Why the tools we notice are the tools we distrust</p>
<p>The best writing surface disappears. You look up and three pages have happened, and you cannot remember deciding to start. Every ornament, every toolbar that shifts under the cursor, every popup that wants a decision, takes a slice of that attention.</p>
<p>So the rule for this page was simple: the software may only add what you have already shown it you want. It watches for a shape — a title, a short line, a quote — and then it stays out of the way.</p>
<p style="${SUBTITLE_STYLE}">What it learns from</p>
<p>Only formatting you applied yourself. A line you underlined, a block you set larger, a paragraph you centred. Nothing is inferred from the meaning of the text, and nothing leaves the browser.</p>
<blockquote style="font-style:italic;">A habit is only useful when the tool has the manners not to mention it.</blockquote>
<p style="${SUBTITLE_STYLE}">Patterns worth teaching it</p>
<ul><li>Underline short headings twice and it will underline the third.</li><li>Make the first line of a document bold and large, and new documents open with a title that matches.</li><li>Tab accepts a completion; every other key is left alone.</li></ul>
<table><thead><tr><th>Signal</th><th>What is learned</th></tr></thead><tbody><tr><td>Underline</td><td>Depth for short lines</td></tr><tr><td>Size and weight</td><td>Hierarchy between title and heading</td></tr><tr><td>Alignment</td><td>Where a block sits on the page</td></tr></tbody></table>`;

export function uid(): string {
  return `d_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function seedDocs(): Doc[] {
  const now = Date.now();
  return [
    { id: uid(), title: 'The page that learns your style', html: WELCOME_HTML, updatedAt: now },
    { id: uid(), title: 'Field notes on quiet software', html: NOTES_HTML, updatedAt: now - 1000 * 60 * 90 },
  ];
}

export function loadDocs(): Doc[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedDocs();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return seedDocs();
    const docs = parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.html === 'string')
      .map((item) => ({
        id: String(item.id),
        title: String(item.title || 'Untitled document'),
        html: String(item.html).replace(LEGACY_ACCENT, 'var(--line-strong)'),
        updatedAt: Number(item.updatedAt) || Date.now(),
      }));
    return docs.length > 0 ? docs : seedDocs();
  } catch {
    return seedDocs();
  }
}

export function saveDocs(docs: Doc[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
  } catch {
    /* quota or privacy mode: the session still works */
  }
}

export function blankDoc(title = 'Untitled document'): Doc {
  return { id: uid(), title, html: '<p><br></p>', updatedAt: Date.now() };
}

export function relativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
