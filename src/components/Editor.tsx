import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { EditorState, Profile } from '../lib/types';
import { analyzeDocument } from '../lib/autoformat';
import { buildVocabulary, suggestPhrase, suggestWord, type Vocabulary } from '../lib/completion';
import {
  applyPreset,
  exec as runCommand,
  initEditorCommands,
  insertImage,
  insertLink,
  insertRule,
  insertTable,
  queryState,
  sanitizeForPaste,
  setColor,
  setFontFamily,
  setFontSize,
  setHighlight,
  setLineHeight,
  stepFontSize,
  type BlockPreset,
} from '../lib/format';
import {
  blockOf,
  clearAutoFormat,
  countStats,
  getBaseFontSize,
  setCaret,
  splitBlockAtCaret,
  topBlocks,
} from '../lib/editorUtils';
import {
  clearHighlights,
  collectRanges,
  paintHighlights,
  replaceAll,
  replaceRange,
  revealRange,
} from '../lib/find';
import { saveProfile } from '../lib/profile';
import { autocorrect } from '../lib/autocorrect';
import { looksLikeCode } from '../lib/code';
import {
  autocapitalize,
  learnProperNouns,
  loadProperNouns,
  saveProperNouns,
  scanProperNouns,
  scanProperNounsIn,
} from '../lib/casing';

interface Ghost {
  text: string;
  left: number;
  top: number;
  height: number;
  fontSize: string;
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
}

export interface FindResult {
  count: number;
  index: number;
}

export interface EditorHandle {
  focus: () => void;
  exec: (command: string, value?: string) => void;
  applyPreset: (preset: BlockPreset) => void;
  setFontSize: (px: number) => void;
  stepFontSize: (direction: 1 | -1) => void;
  setFontFamily: (family: string) => void;
  setColor: (color: string) => void;
  setHighlight: (color: string) => void;
  setLineHeight: (value: string) => void;
  insertLink: (url: string) => void;
  insertTable: (rows: number, cols: number) => void;
  insertImage: (dataUrl: string) => void;
  insertRule: () => void;
  query: () => EditorState;
  getHtml: () => string;
  getText: () => string;
  find: (query: string) => FindResult;
  findStep: (direction: 1 | -1) => FindResult;
  replaceCurrent: (query: string, replacement: string) => FindResult;
  replaceEverywhere: (query: string, replacement: string) => number;
  clearFind: () => void;
  persistNow: () => void;
}

interface EditorProps {
  initialHtml: string;
  profile: Profile;
  enabled: boolean;
  codeMode: boolean;
  zoom: number;
  onSave: (html: string) => void;
  onDirty: () => void;
  onProfileChange: (profile: Profile) => void;
  onStateChange: (state: EditorState) => void;
  onStatsChange: (stats: { words: number; chars: number }) => void;
}

const BASE_SIZE = 17.5;

export const Editor = forwardRef<EditorHandle, EditorProps>(function Editor(props, ref) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;

  const profileRef = useRef(props.profile);
  profileRef.current = props.profile;
  const enabledRef = useRef(props.enabled);
  enabledRef.current = props.enabled;
  const codeModeRef = useRef(props.codeMode);
  codeModeRef.current = props.codeMode;

  const freshRef = useRef(new WeakSet<Element>());
  const learnCacheRef = useRef(new WeakMap<Element, string>());
  const vocabRef = useRef<Vocabulary | null>(null);
  const namesRef = useRef<Map<string, string>>(loadProperNouns());
  const analyzeTimer = useRef<number | undefined>(undefined);
  const saveTimer = useRef<number | undefined>(undefined);
  const toastTimer = useRef<number | undefined>(undefined);
  const lastToastAt = useRef(0);
  const suppressGhostUntil = useRef(0);

  const [ghost, setGhost] = useState<Ghost | null>(null);
  const ghostRef = useRef<Ghost | null>(null);
  ghostRef.current = ghost;

  const [toast, setToast] = useState<{ label: string; detail: string; block: HTMLElement } | null>(null);
  const findRef = useRef<{ query: string; ranges: Range[]; index: number }>({
    query: '',
    ranges: [],
    index: -1,
  });

  const notifyState = () => {
    const el = rootRef.current;
    if (el) latest.current.onStateChange(queryState(el));
  };

  const updateStats = () => {
    const el = rootRef.current;
    if (el) latest.current.onStatsChange(countStats(el.innerText));
  };

  const persist = () => {
    const el = rootRef.current;
    if (!el) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      if (rootRef.current) latest.current.onSave(rootRef.current.innerHTML);
    }, 420);
  };

  const persistNow = () => {
    window.clearTimeout(saveTimer.current);
    const el = rootRef.current;
    if (el) latest.current.onSave(el.innerHTML);
  };

  const analyze = () => {
    const el = rootRef.current;
    if (!el) return;

    const result = analyzeDocument(
      el,
      profileRef.current,
      learnCacheRef.current,
      freshRef.current,
      enabledRef.current && !codeModeRef.current,
    );

    if (result.learned) {
      profileRef.current = result.profile;
      saveProfile(result.profile);
      latest.current.onProfileChange(result.profile);
    }

    if (result.applied.length > 0) {
      const last = result.applied[result.applied.length - 1];
      const now = Date.now();
      if (now - lastToastAt.current > 2600) {
        lastToastAt.current = now;
        setToast({
          label: last.prediction.role === 'title' ? 'Title' : 'Short heading',
          detail: last.prediction.labels.join(' · '),
          block: last.block,
        });
      }
    }

    vocabRef.current = buildVocabulary(el.innerText);

    if (learnProperNouns(namesRef.current, scanProperNouns(el))) {
      saveProperNouns(namesRef.current);
    }

    refreshGhost();
    el.dataset.empty = String(!(el.innerText ?? '').trim());
    updateStats();
    if (result.applied.length > 0 || result.removed > 0) persist();
  };

  const scheduleAnalyze = (delay = 220) => {
    window.clearTimeout(analyzeTimer.current);
    analyzeTimer.current = window.setTimeout(analyze, delay);
  };

  const refreshGhost = () => {
    const el = rootRef.current;
    const selection = window.getSelection();

    if (!el || !selection || !selection.isCollapsed || selection.rangeCount === 0) {
      setGhost(null);
      return;
    }
    if (Date.now() < suppressGhostUntil.current) {
      setGhost(null);
      return;
    }

    const node = selection.anchorNode;
    if (!node || node.nodeType !== Node.TEXT_NODE || !el.contains(node)) {
      setGhost(null);
      return;
    }

    // Code gets no suggestions: English phrases are noise in a source file.
    const block = blockOf(node, el);
    if (codeModeRef.current || (block && looksLikeCode(block))) {
      setGhost(null);
      return;
    }

    const text = node.nodeValue ?? '';
    const offset = selection.anchorOffset;
    // Chrome stores a space at the end of a line as a non-breaking space.
    const before = text.slice(0, offset).replace(/\u00a0/g, ' ');
    const after = text.slice(offset);
    if (after && /[A-Za-z'’]/.test(after[0])) {
      setGhost(null);
      return;
    }

    // A phrase you have already started wins over a single word.
    let suffix = suggestPhrase(before) ?? '';

    if (!suffix) {
      const wordMatch = before.match(/([A-Za-z][A-Za-z'’]*)$/);
      const partial = wordMatch ? wordMatch[1] : '';
      if (partial.length >= 2) {
        const previousMatch = before
          .slice(0, before.length - partial.length)
          .match(/([A-Za-z][A-Za-z'’]*)[\s]+$/);
        const previous = previousMatch ? previousMatch[1] : '';
        const suggestion = suggestWord(partial, previous, vocabRef.current);
        if (suggestion && suggestion.length > partial.length) suffix = suggestion.slice(partial.length);
      }
    }

    if (!suffix) {
      setGhost(null);
      return;
    }

    const range = selection.getRangeAt(0).cloneRange();
    const rect = range.getBoundingClientRect();
    const parent = node.parentElement ?? el;
    const computed = getComputedStyle(parent);
    const fontSize = parseFloat(computed.fontSize) || BASE_SIZE;

    // A caret rect covers the text box, not the full line box. Give the ghost
    // the line's own height and top so its baseline lands where typing does.
    const caretHeight = rect.height || fontSize * 1.2;
    const computedLineHeight = parseFloat(computed.lineHeight);
    const lineHeight =
      Number.isFinite(computedLineHeight) && computedLineHeight > 0
        ? computedLineHeight
        : fontSize * 1.7;

    setGhost({
      text: suffix,
      left: rect.right,
      top: rect.top - (lineHeight - caretHeight) / 2,
      height: lineHeight,
      fontSize: computed.fontSize,
      fontFamily: computed.fontFamily,
      fontWeight: computed.fontWeight,
      fontStyle: computed.fontStyle,
    });
  };

  const refreshAll = () => {
    notifyState();
    refreshGhost();
  };

  const acceptGhost = () => {
    const current = ghostRef.current;
    if (!current) return;
    setGhost(null);
    suppressGhostUntil.current = Date.now() + 220;
    runCommand('insertText', current.text);
    scheduleAnalyze(140);
    persist();
  };

  const undoAuto = () => {
    if (!toast) return;
    clearAutoFormat(toast.block);
    toast.block.dataset.autoOff = '1';
    setToast(null);
    persist();
  };

  const handleInput = (event: React.FormEvent<HTMLDivElement>) => {
    latest.current.onDirty();
    const el = rootRef.current;
    if (!el) return;

    const native = event.nativeEvent as InputEvent;
    if (!native.isComposing && native.data) {
      // Learn from the block being typed in first, so a name written a few
      // words ago already applies without waiting for the analysis pause.
      const anchor = window.getSelection()?.anchorNode ?? null;
      const block = anchor ? blockOf(anchor, el) : null;
      // Code is left exactly as typed: no capitals, no spelling fixes, no names.
      const isCode = codeModeRef.current || (block ? looksLikeCode(block) : false);
      if (!isCode) {
        if (block && learnProperNouns(namesRef.current, scanProperNounsIn(block))) {
          saveProperNouns(namesRef.current);
        }
        autocorrect(el, namesRef.current);
        autocapitalize(el, namesRef.current);
      }
    }

    el.dataset.empty = String(!(el.innerText ?? '').trim());
    scheduleAnalyze(200);
    refreshGhost();
    notifyState();
    persist();
  };

  const handleEnter = (event: React.KeyboardEvent) => {
    const el = rootRef.current;
    if (!el) return;
    event.preventDefault();

    const selection = window.getSelection();
    const anchor = selection?.anchorNode ?? null;
    const typedBlock = anchor ? blockOf(anchor, el) : null;
    // A line ends a word without a space, so fix the word at the caret now.
    if (!codeModeRef.current && !(typedBlock && looksLikeCode(typedBlock))) {
      autocorrect(el, namesRef.current, true);
    }
    const insideListItem = anchor ? (anchor.parentElement ?? el).closest('li') : null;

    if (insideListItem) {
      runCommand('insertParagraph');
    } else {
      const created = splitBlockAtCaret(el);
      if (created) freshRef.current.add(created);
      const block = created ?? null;
      if (block && !block.firstChild) block.appendChild(document.createElement('br'));
    }

    setGhost(null);
    notifyState();
    persist();
    scheduleAnalyze(90);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (ghostRef.current && event.key === 'Tab') {
      event.preventDefault();
      acceptGhost();
      return;
    }
    if (event.key === 'Escape') {
      setGhost(null);
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      persistNow();
      latest.current.onDirty();
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      handleEnter(event);
    }
  };

  const handlePaste = (event: React.ClipboardEvent) => {
    const html = event.clipboardData.getData('text/html');
    const text = event.clipboardData.getData('text/plain');
    if (!html && !text) return;
    event.preventDefault();

    if (html) {
      runCommand('insertHTML', sanitizeForPaste(html));
    } else {
      const paragraphs = text
        .split(/\n{2,}/)
        .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
        .join('');
      runCommand('insertHTML', paragraphs);
    }

    latest.current.onDirty();
    scheduleAnalyze(160);
    persist();
    notifyState();
  };

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    el.innerHTML = latest.current.initialHtml || '<p><br></p>';
    initEditorCommands();

    const blocks = topBlocks(el);
    if (blocks.length === 1 && (blocks[0].textContent ?? '').trim() === '') {
      freshRef.current.add(blocks[0]);
      el.focus();
      setCaret(blocks[0], false);
    }

    elapsedStart();
    analyze();
    notifyState();
    updateStats();
    el.dataset.empty = String(!(el.innerText ?? '').trim());

    return () => {
      window.clearTimeout(analyzeTimer.current);
      window.clearTimeout(saveTimer.current);
      window.clearTimeout(toastTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function elapsedStart() {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
  }

  useEffect(() => {
    let frame = 0;
    const onSelectionChange = () => {
      const el = rootRef.current;
      const selection = window.getSelection();
      if (!el || !selection) return;
      if (!el.contains(selection.anchorNode)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        notifyState();
        refreshGhost();
      });
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange);
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => rootRef.current?.focus(),
      exec: (command, value) => {
        rootRef.current?.focus();
        runCommand(command, value);
        notifyState();
        scheduleAnalyze(140);
        persist();
      },
      applyPreset: (preset) => {
        const el = rootRef.current;
        if (!el) return;
        el.focus();
        applyPreset(el, preset);
        notifyState();
        scheduleAnalyze(120);
        persist();
      },
      setFontSize: (px) => {
        const el = rootRef.current;
        if (!el) return;
        el.focus();
        setFontSize(el, px);
        notifyState();
        scheduleAnalyze(140);
        persist();
      },
      stepFontSize: (direction) => {
        const el = rootRef.current;
        if (!el) return;
        el.focus();
        stepFontSize(el, direction);
        notifyState();
        scheduleAnalyze(140);
        persist();
      },
      setFontFamily: (family) => {
        rootRef.current?.focus();
        setFontFamily(family);
        notifyState();
        scheduleAnalyze(160);
        persist();
      },
      setColor: (color) => {
        rootRef.current?.focus();
        setColor(color);
        notifyState();
        scheduleAnalyze(160);
        persist();
      },
      setHighlight: (color) => {
        rootRef.current?.focus();
        setHighlight(color);
        notifyState();
        scheduleAnalyze(160);
        persist();
      },
      setLineHeight: (value) => {
        const el = rootRef.current;
        if (!el) return;
        el.focus();
        setLineHeight(el, value);
        persist();
      },
      insertLink: (url) => {
        rootRef.current?.focus();
        insertLink(url);
        notifyState();
        scheduleAnalyze(120);
        persist();
      },
      insertTable: (rows, cols) => {
        const el = rootRef.current;
        if (!el) return;
        el.focus();
        insertTable(el, rows, cols);
        scheduleAnalyze(200);
        persist();
      },
      insertImage: (dataUrl) => {
        rootRef.current?.focus();
        insertImage(dataUrl);
        scheduleAnalyze(200);
        persist();
      },
      insertRule: () => {
        rootRef.current?.focus();
        insertRule();
        scheduleAnalyze(200);
        persist();
      },
      query: () => {
        const el = rootRef.current;
        return el ? queryState(el) : {
          bold: false,
          italic: false,
          underline: false,
          strikeThrough: false,
          unorderedList: false,
          orderedList: false,
          align: 'left',
          preset: 'normal',
          fontSize: BASE_SIZE,
          fontFamily: 'serif',
        };
      },
      getHtml: () => rootRef.current?.innerHTML ?? '',
      getText: () => rootRef.current?.innerText ?? '',
      find: (query) => {
        const el = rootRef.current;
        if (!el || !query) {
          findRef.current = { query: '', ranges: [], index: -1 };
          clearHighlights();
          return { count: 0, index: -1 };
        }
        const ranges = collectRanges(el, query);
        findRef.current = { query, ranges, index: ranges.length > 0 ? 0 : -1 };
        paintHighlights(ranges, findRef.current.index);
        if (ranges[0]) revealRange(ranges[0], el);
        return { count: ranges.length, index: findRef.current.index };
      },
      findStep: (direction) => {
        const el = rootRef.current;
        const state = findRef.current;
        if (!el || state.ranges.length === 0) return { count: 0, index: -1 };
        state.index = (state.index + direction + state.ranges.length) % state.ranges.length;
        paintHighlights(state.ranges, state.index);
        revealRange(state.ranges[state.index], el);
        return { count: state.ranges.length, index: state.index };
      },
      replaceCurrent: (query, replacement) => {
        const el = rootRef.current;
        if (!el) {
          return { count: 0, index: -1 };
        }
        const state = findRef.current;
        const current = state.ranges[state.index];
        if (current && state.query.toLowerCase() === query.toLowerCase()) {
          replaceRange(current, replacement);
        }
        latest.current.onDirty();
        scheduleAnalyze(120);
        persist();
        const ranges = collectRanges(el, query);
        findRef.current = { query, ranges, index: ranges.length > 0 ? 0 : -1 };
        paintHighlights(ranges, findRef.current.index);
        if (ranges[0]) revealRange(ranges[0], el);
        return { count: ranges.length, index: findRef.current.index };
      },
      replaceEverywhere: (query, replacement) => {
        const el = rootRef.current;
        if (!el) return 0;
        const changed = replaceAll(el, query, replacement);
        latest.current.onDirty();
        clearHighlights();
        findRef.current = { query: '', ranges: [], index: -1 };
        scheduleAnalyze(120);
        persist();
        return changed;
      },
      clearFind: () => {
        clearHighlights();
        findRef.current = { query: '', ranges: [], index: -1 };
      },
      persistNow,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const lineHeight = BASE_SIZE * props.zoom;

  return (
    <div className="canvas" ref={canvasRef} onScroll={refreshGhost}>
        <div className="canvas-inner">
          <div className="page">
            <div
              ref={rootRef}
              className="editor"
              contentEditable
              suppressContentEditableWarning
              spellCheck
              role="textbox"
              aria-multiline="true"
              aria-label="Document body"
              data-placeholder="Start writing. Press Enter for a new line."
              style={{ fontSize: `${lineHeight}px` }}
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              onMouseUp={refreshAll}
              onKeyUp={refreshAll}
              onBlur={() => setGhost(null)}
            />
          </div>
        </div>

        {ghost && (
          <div className="ghost-layer">
            <div
              className="ghost"
              style={{
                left: ghost.left,
                top: ghost.top,
                height: ghost.height,
                lineHeight: `${ghost.height}px`,
                fontSize: ghost.fontSize,
                fontFamily: ghost.fontFamily,
                fontWeight: ghost.fontWeight,
                fontStyle: ghost.fontStyle,
              }}
            >
              {ghost.text}
            </div>
          </div>
        )}

        {toast && (
          <div className="toast-stack">
            <div className="toast">
              <span>
                <strong>{toast.label}</strong> · {toast.detail}
              </span>
              <button type="button" className="toast-undo" onClick={undoAuto}>
                Undo
              </button>
            </div>
          </div>
        )}
    </div>
  );
});

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

