import { blockOf, getBaseFontSize, sanitizeHtml } from './editorUtils';
import type { EditorState } from './types';

export type BlockPreset = 'normal' | 'title' | 'subtitle' | 'heading' | 'quote';

export const PRESET_LABELS: Record<BlockPreset, string> = {
  normal: 'Normal text',
  title: 'Title',
  subtitle: 'Subtitle',
  heading: 'Heading',
  quote: 'Quote',
};

export const FONT_SIZES = [12, 14, 16, 17.5, 20, 24, 28, 32, 40, 48, 64];

export const FONT_FAMILIES: { label: string; value: string }[] = [
  {
    label: 'Serif',
    value: "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'Times New Roman', serif",
  },
  { label: 'Sans', value: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" },
  { label: 'Mono', value: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace" },
  { label: 'Georgia', value: "Georgia, 'Times New Roman', serif" },
  { label: 'Times', value: "'Times New Roman', Times, serif" },
  { label: 'Courier', value: "'Courier New', Courier, monospace" },
];

export const TEXT_COLORS = [
  '#111111', '#333333', '#555555', '#777777', '#999999', '#bbbbbb', '#dddddd', '#ffffff',
];

export const HIGHLIGHT_COLORS = ['transparent', '#efefef', '#e2e2e2', '#d4d4d4', '#c4c4c4', '#b4b4b4'];

export function initEditorCommands() {
  try {
    document.execCommand('styleWithCSS', false, 'true');
    document.execCommand('defaultParagraphSeparator', false, 'p');
  } catch {
    /* older browsers: defaults are fine */
  }
}

export function selectionInside(root: HTMLElement): boolean {
  const selection = window.getSelection();
  return !!selection && selection.rangeCount > 0 && root.contains(selection.anchorNode);
}

export function currentBlock(root: HTMLElement): HTMLElement | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  if (!root.contains(selection.anchorNode)) return null;
  return blockOf(selection.getRangeAt(0).startContainer, root);
}

export function exec(command: string, value?: string) {
  try {
    document.execCommand(command, false, value);
  } catch {
    /* unsupported command in this browser */
  }
}

const RESET_PROPS = [
  'font-size',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-align',
  'line-height',
  'border-left',
  'padding-left',
  'color',
  'margin-top',
  'margin-bottom',
  'letter-spacing',
];

export function applyPreset(root: HTMLElement, preset: BlockPreset) {
  const block = currentBlock(root);
  if (!block) return;
  const base = getBaseFontSize(root);

  for (const prop of RESET_PROPS) block.style.removeProperty(prop);
  delete block.dataset.auto;
  delete block.dataset.autoCss;

  switch (preset) {
    case 'title':
      block.style.fontSize = `${Math.round(base * 1.72 * 10) / 10}px`;
      block.style.fontWeight = '650';
      block.style.lineHeight = '1.2';
      block.style.marginBottom = '0.32em';
      break;
    case 'subtitle':
      block.style.fontSize = `${Math.round(base * 1.15 * 10) / 10}px`;
      block.style.fontWeight = '550';
      block.style.lineHeight = '1.4';
      block.style.marginTop = '0.55em';
      block.style.marginBottom = '0.2em';
      break;
    case 'heading':
      block.style.fontSize = `${Math.round(base * 1.32 * 10) / 10}px`;
      block.style.fontWeight = '600';
      block.style.lineHeight = '1.35';
      break;
    case 'quote':
      block.style.fontStyle = 'italic';
      block.style.borderLeft = '2px solid var(--accent-line)';
      block.style.paddingLeft = '16px';
      break;
    default:
      break;
  }

  block.dataset.preset = preset;
  block.dataset.autoOff = '1';
}

export function setFontSize(root: HTMLElement, px: number) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selectionInside(root)) return;

  if (selection.isCollapsed) {
    const block = currentBlock(root);
    if (block) {
      block.style.fontSize = `${px}px`;
      block.dataset.autoOff = '1';
    }
    return;
  }

  exec('styleWithCSS', 'false');
  exec('fontSize', '7');
  exec('styleWithCSS', 'true');

  for (const font of Array.from(root.querySelectorAll('font[size="7"]'))) {
    const span = document.createElement('span');
    span.style.fontSize = `${px}px`;
    while (font.firstChild) span.appendChild(font.firstChild);
    font.replaceWith(span);
  }
}

export function stepFontSize(root: HTMLElement, direction: 1 | -1) {
  const block = currentBlock(root);
  const current = block ? parseFloat(getComputedStyle(block).fontSize) : getBaseFontSize(root);
  const index = FONT_SIZES.findIndex((size) => size >= current - 0.4);
  const from = index === -1 ? FONT_SIZES.length - 1 : index;
  const next = Math.min(FONT_SIZES.length - 1, Math.max(0, from + direction));
  setFontSize(root, FONT_SIZES[next]);
}

export function setFontFamily(family: string) {
  exec('fontName', family);
}

export function setColor(color: string) {
  exec('foreColor', color);
}

export function setHighlight(color: string) {
  exec('hiliteColor', color === 'transparent' ? 'transparent' : color);
}

export function setLineHeight(root: HTMLElement, value: string) {
  const block = currentBlock(root);
  if (!block) return;
  block.style.lineHeight = value;
}

export function insertLink(url: string) {
  if (selectionInside(document.body)) {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) {
      exec('createLink', url);
      return;
    }
  }
  const label = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  exec(
    'insertHTML',
    `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`,
  );
}

export function insertTable(root: HTMLElement, rows: number, cols: number) {
  const existing = root.querySelectorAll('table').length;
  const head = `<tr>${Array.from({ length: cols }, (_, i) => `<th>Column ${i + 1}</th>`).join('')}</tr>`;
  const body = Array.from(
    { length: Math.max(0, rows - 1) },
    () => `<tr>${Array.from({ length: cols }, () => '<td><br></td>').join('')}</tr>`,
  ).join('');
  exec('insertHTML', `<table><thead>${head}</thead><tbody>${body}</tbody></table><p><br></p>`);

  const tables = root.querySelectorAll('table');
  if (tables.length > existing) {
    const table = tables[existing];
    const parent = table.parentElement;
    if (parent && parent !== root && parent.tagName === 'P') {
      parent.after(table);
      if (!parent.textContent?.trim()) parent.remove();
    }
  }
}

export function insertImage(dataUrl: string) {
  exec('insertHTML', `<img src="${escapeAttr(dataUrl)}" alt="Inserted image" />`);
}

export function insertRule() {
  exec('insertHTML', '<hr /><p><br></p>');
}

export function sanitizeForPaste(html: string): string {
  return sanitizeHtml(html);
}

export function queryState(root: HTMLElement): EditorState {
  const block = currentBlock(root);
  const hasSelection = selectionInside(root);

  const state = (command: string) => {
    if (!hasSelection) return false;
    try {
      return document.queryCommandState(command);
    } catch {
      return false;
    }
  };

  let align: EditorState['align'] = 'left';
  if (state('justifyCenter')) align = 'center';
  else if (state('justifyRight')) align = 'right';
  else if (state('justifyFull')) align = 'justify';

  const preset = (block?.dataset.preset as EditorState['preset']) || 'normal';
  const fontSize = block ? parseFloat(getComputedStyle(block).fontSize) : getBaseFontSize(root);
  const fontFamily = block ? getComputedStyle(block).fontFamily : getComputedStyle(root).fontFamily;

  return {
    bold: state('bold'),
    italic: state('italic'),
    underline: state('underline'),
    strikeThrough: state('strikeThrough'),
    unorderedList: state('insertUnorderedList'),
    orderedList: state('insertOrderedList'),
    align,
    preset,
    fontSize: Number.isFinite(fontSize) ? fontSize : getBaseFontSize(root),
    fontFamily,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/'/g, '&#39;');
}
