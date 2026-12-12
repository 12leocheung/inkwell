export function collectRanges(root: HTMLElement, query: string): Range[] {
  const ranges: Range[] = [];
  const needle = query.toLowerCase();
  if (!needle) return ranges;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();

  while (node) {
    const text = node.nodeValue ?? '';
    const haystack = text.toLowerCase();
    let from = 0;
    while (true) {
      const at = haystack.indexOf(needle, from);
      if (at === -1) break;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + needle.length);
      ranges.push(range);
      from = at + Math.max(1, needle.length);
    }
    node = walker.nextNode();
  }

  return ranges;
}

type HighlightCtor = new (...ranges: Range[]) => unknown;

function registry(): { highlights?: Map<string, unknown>; Highlight?: HighlightCtor } {
  return window.CSS as unknown as { highlights?: Map<string, unknown>; Highlight?: HighlightCtor };
}

export function paintHighlights(ranges: Range[], currentIndex: number) {
  try {
    const css = registry();
    if (!css.highlights || !css.Highlight) return;
    css.highlights.set('find-hit', new css.Highlight(...ranges));
    const current = ranges[currentIndex];
    if (current) css.highlights.set('find-current', new css.Highlight(current));
    else css.highlights.delete('find-current');
  } catch {
    /* the API is progressive enhancement only */
  }
}

export function clearHighlights() {
  try {
    const css = registry();
    if (!css.highlights) return;
    css.highlights.delete('find-hit');
    css.highlights.delete('find-current');
  } catch {
    /* ignore */
  }
}

export function revealRange(range: Range, root: HTMLElement) {
  const selection = window.getSelection();
  if (selection) {
    selection.removeAllRanges();
    selection.addRange(range);
  }

  const scroller = root.closest('.canvas') as HTMLElement | null;
  const rect = range.getBoundingClientRect();
  if (!scroller || !rect.height) return;

  const bounds = scroller.getBoundingClientRect();
  if (rect.top < bounds.top + 90 || rect.bottom > bounds.bottom - 90) {
    scroller.scrollBy({ top: rect.top - bounds.top - bounds.height / 2, behavior: 'smooth' });
  }
}

export function replaceRange(range: Range, text: string) {
  range.deleteContents();
  if (text) range.insertNode(document.createTextNode(text));
}

export function replaceAll(root: HTMLElement, query: string, replacement: string): number {
  if (!query) return 0;
  const pattern = new RegExp(escapeRegExp(query), 'gi');
  let count = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let node = walker.nextNode();
  while (node) {
    nodes.push(node as Text);
    node = walker.nextNode();
  }
  for (const textNode of nodes) {
    if (!pattern.test(textNode.data)) {
      pattern.lastIndex = 0;
      continue;
    }
    pattern.lastIndex = 0;
    const before = textNode.data;
    textNode.data = before.replace(pattern, replacement);
    pattern.lastIndex = 0;
    if (textNode.data !== before) count += 1;
  }
  return count;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
