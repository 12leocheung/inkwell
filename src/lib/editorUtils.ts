import type { BlockRole, Prediction, StyleSignature } from './types';

export const DEFAULT_BASE_SIZE = 17.5;

export function getBaseFontSize(root: HTMLElement): number {
  const size = parseFloat(getComputedStyle(root).fontSize);
  return Number.isFinite(size) && size > 0 ? size : DEFAULT_BASE_SIZE;
}

export function textOf(el: Element | null): string {
  return el ? (el as HTMLElement).innerText ?? el.textContent ?? '' : '';
}

export function topBlocks(root: HTMLElement): HTMLElement[] {
  return Array.from(root.children).filter((child): child is HTMLElement => child instanceof HTMLElement);
}

/** The direct child of the editor that contains `node`. */
export function blockOf(node: Node | null, root: HTMLElement): HTMLElement | null {
  let current: Node | null = node;
  while (current && current !== root) {
    if (current.parentNode === root) return current as HTMLElement;
    current = current.parentNode;
  }
  return null;
}

const TERMINAL_PUNCTUATION = /[.!?,;:…)"'”’\]]$/;

/**
 * Which typographic slot a block occupies. Position and shape are enough to
 * separate titles, short headings, and prose.
 */
export function roleOfBlock(block: HTMLElement, index: number): BlockRole {
  const tag = block.tagName;
  if (tag === 'UL' || tag === 'OL' || tag === 'TABLE' || tag === 'HR') return 'body';

  const text = textOf(block).replace(/\s+/g, ' ').trim();
  if (!text) return 'body';

  const words = text.split(' ').length;
  if (index === 0 && text.length <= 120 && words <= 16) return 'title';
  if (text.length <= 88 && words <= 12 && !TERMINAL_PUNCTUATION.test(text)) return 'subtitle';
  return 'body';
}

/**
 * Measure how the visible characters of a block are formatted. Walks the text
 * nodes and attributes each character to its nearest styled ancestor.
 */
export function readSignature(block: HTMLElement, baseSize: number): StyleSignature {
  let total = 0;
  let boldChars = 0;
  let underlineChars = 0;
  let italicChars = 0;
  const sizeWeights = new Map<number, number>();

  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();

  while (node) {
    const raw = node.nodeValue ?? '';
    const weight = raw.replace(/\s/g, '').length;
    if (weight > 0) {
      let bold = false;
      let underline = false;
      let italic = false;
      let size = 0;
      let el = node.parentElement;

      while (el) {
        const style = getComputedStyle(el);
        const fontWeight = parseInt(style.fontWeight, 10) || 400;
        if (fontWeight >= 600 || el.tagName === 'B' || el.tagName === 'STRONG') bold = true;
        if (
          (style.textDecorationLine || '').includes('underline') ||
          el.tagName === 'U' ||
          el.tagName === 'INS'
        ) {
          underline = true;
        }
        if (style.fontStyle === 'italic' || el.tagName === 'I' || el.tagName === 'EM') italic = true;
        if (!size) size = parseFloat(style.fontSize) || baseSize;
        if (el === block) break;
        el = el.parentElement;
      }

      total += weight;
      if (bold) boldChars += weight;
      if (underline) underlineChars += weight;
      if (italic) italicChars += weight;
      if (size) sizeWeights.set(size, (sizeWeights.get(size) ?? 0) + weight);
    }
    node = walker.nextNode();
  }

  let dominantSize = baseSize;
  let dominantWeight = 0;
  sizeWeights.forEach((weight, size) => {
    if (weight > dominantWeight) {
      dominantWeight = weight;
      dominantSize = size;
    }
  });

  const computedAlign = getComputedStyle(block).textAlign;
  const align = computedAlign === 'start' ? 'left' : computedAlign || 'left';

  return {
    bold: total > 0 && boldChars / total >= 0.7,
    underline: total > 0 && underlineChars / total >= 0.7,
    italic: total > 0 && italicChars / total >= 0.7,
    fontSize: baseSize > 0 ? Math.round((dominantSize / baseSize) * 100) / 100 : 1,
    align,
  };
}

const AUTO_PROPS = ['fontSize', 'fontWeight', 'fontStyle', 'textDecoration', 'textAlign'] as const;

/** Apply a learned style as a reversible, marked block style. */
export function applyAutoFormat(block: HTMLElement, prediction: Prediction) {
  const css = prediction.css;
  if (css.fontSize) block.style.fontSize = css.fontSize;
  if (css.fontWeight) block.style.fontWeight = css.fontWeight;
  if (css.fontStyle) block.style.fontStyle = css.fontStyle;
  if (css.textDecoration) block.style.textDecoration = css.textDecoration;
  if (css.textAlign) block.style.textAlign = css.textAlign;
  block.dataset.auto = prediction.role;
  block.dataset.autoCss = JSON.stringify(css);
  const accent = getComputedStyle(block).getPropertyValue('--accent-soft').trim();
  if (typeof block.animate === 'function') {
    block.animate(
      [{ backgroundColor: accent || 'rgba(106, 90, 249, 0.1)' }, { backgroundColor: 'transparent' }],
      { duration: 1600, easing: 'ease-out' },
    );
  }
}

/** Remove exactly the properties the engine added, and nothing else. */
export function clearAutoFormat(block: HTMLElement) {
  let applied: Record<string, string> = {};
  try {
    applied = block.dataset.autoCss ? JSON.parse(block.dataset.autoCss) : {};
  } catch {
    applied = {};
  }
  const keys = Object.keys(applied);
  const toRemove = keys.length > 0 ? keys : [...AUTO_PROPS];
  for (const key of toRemove) block.style.removeProperty(cssProp(key));
  delete block.dataset.auto;
  delete block.dataset.autoCss;
}

function cssProp(key: string): string {
  return key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

/** True when a block can still receive learned formatting. */
export function isAutoEligible(block: HTMLElement): boolean {
  return !block.dataset.auto && !block.dataset.autoOff;
}

export function emptyParagraph(): HTMLParagraphElement {
  const p = document.createElement('p');
  p.appendChild(document.createElement('br'));
  return p;
}

export function setCaret(container: Node, atStart = true) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  if (atStart) {
    range.setStart(container, 0);
  } else {
    range.selectNodeContents(container);
  }
  range.collapse(atStart);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** Split the block at the caret, returning the freshly created block. */
export function splitBlockAtCaret(root: HTMLElement): HTMLElement | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer)) return null;

  const block = blockOf(range.startContainer, root);
  if (!block) return null;

  const tail = range.cloneRange();
  tail.selectNodeContents(block);
  tail.setStart(range.endContainer, range.endOffset);
  const fragment = tail.extractContents();

  const next = document.createElement('p');
  next.appendChild(fragment);
  if (!next.textContent?.trim() && !next.querySelector('br,img,table')) {
    next.appendChild(document.createElement('br'));
  }

  block.after(next);

  const caret = document.createRange();
  caret.setStart(next, 0);
  caret.collapse(true);
  selection.removeAllRanges();
  selection.addRange(caret);

  return next;
}

export function countStats(text: string): { words: number; chars: number } {
  const words = text.trim().match(/[^\s]+/g)?.length ?? 0;
  return { words, chars: text.replace(/\s/g, '').length };
}

const ALLOWED_TAGS = new Set([
  'P', 'DIV', 'BR', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'INS', 'S', 'STRIKE', 'DEL', 'MARK',
  'SMALL', 'SUB', 'SUP', 'A', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE',
  'PRE', 'CODE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'HR', 'IMG',
]);

const ALLOWED_STYLE_PROPS = new Set([
  'font-size', 'font-weight', 'font-style', 'text-decoration', 'text-decoration-line',
  'text-align', 'color', 'background-color', 'line-height', 'text-underline-offset', 'font-family',
]);

/** Strip pasted markup down to formatting we understand. */
export function sanitizeHtml(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;

  const walk = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.TEXT_NODE) continue;
      if (child.nodeType !== Node.ELEMENT_NODE) {
        child.parentNode?.removeChild(child);
        continue;
      }
      const el = child as HTMLElement;
      if (!ALLOWED_TAGS.has(el.tagName)) {
        const fragment = document.createDocumentFragment();
        while (el.firstChild) fragment.appendChild(el.firstChild);
        el.replaceWith(fragment);
        continue;
      }

      const keptStyle: string[] = [];
      const styleAttr = el.getAttribute('style') ?? '';
      for (const declaration of styleAttr.split(';')) {
        const [rawProp, ...rest] = declaration.split(':');
        const prop = (rawProp ?? '').trim().toLowerCase();
        const value = rest.join(':').trim();
        if (!prop || !value) continue;
        if (!ALLOWED_STYLE_PROPS.has(prop)) continue;
        if (/expression|javascript|url\(/i.test(value)) continue;
        keptStyle.push(`${prop}: ${value}`);
      }

      const href = el.tagName === 'A' ? el.getAttribute('href') ?? '' : '';
      const src = el.tagName === 'IMG' ? el.getAttribute('src') ?? '' : '';
      const alt = el.tagName === 'IMG' ? el.getAttribute('alt') ?? '' : '';

      for (const attr of Array.from(el.attributes)) {
        el.removeAttribute(attr.name);
      }
      if (keptStyle.length) el.setAttribute('style', keptStyle.join('; '));
      if (href && !/^javascript:/i.test(href)) {
        el.setAttribute('href', href);
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
      if (src && !/^javascript:/i.test(src)) {
        el.setAttribute('src', src);
        if (alt) el.setAttribute('alt', alt);
      }

      walk(el);
    }
  };

  walk(template.content);
  return template.innerHTML;
}
