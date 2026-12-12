import { useEffect, useRef, useState } from 'react';
import { Braces, Download, FileDown, FileText, Keyboard, Printer, Search } from 'lucide-react';
import type { Doc, EditorState, Profile, Theme } from './lib/types';
import { blankDoc, loadDocs, saveDocs, uid } from './lib/docs';
import { loadProfile, resetProfile, saveProfile, setEnabled } from './lib/profile';
import { sanitizeForPaste, type BlockPreset } from './lib/format';
import { Editor, type EditorHandle } from './components/Editor';
import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { StylePanel } from './components/StylePanel';
import { FindBar } from './components/FindBar';

const DEFAULT_STATE: EditorState = {
  bold: false,
  italic: false,
  underline: false,
  strikeThrough: false,
  unorderedList: false,
  orderedList: false,
  align: 'left',
  preset: 'normal',
  fontSize: 17.5,
  fontFamily: 'serif',
};

type Modal = null | 'link' | 'table' | 'shortcuts';

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = localStorage.getItem('inkwell.theme');
    if (stored === 'light' || stored === 'dark') return stored;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [docs, setDocs] = useState<Doc[]>(() => loadDocs());
  const [activeId, setActiveId] = useState<string>(() => docs[0]?.id ?? '');
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const [styleOpen, setStyleOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findInfo, setFindInfo] = useState({ count: 0, index: -1 });
  const [editorState, setEditorState] = useState<EditorState>(DEFAULT_STATE);
  const [stats, setStats] = useState({ words: 0, chars: 0 });
  const [zoom, setZoom] = useState(1);
  const [codeMode, setCodeMode] = useState(() => localStorage.getItem('inkwell.code.v1') === '1');
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(Date.now());
  const [modal, setModal] = useState<Modal>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);

  const editorRef = useRef<EditorHandle>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const styleRef = useRef<HTMLDivElement>(null);

  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const activeDoc = docs.find((doc) => doc.id === activeId) ?? docs[0];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('inkwell.theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('inkwell.code.v1', codeMode ? '1' : '0');
  }, [codeMode]);

  useEffect(() => {
    if (activeDoc?.title) document.title = `${activeDoc.title} — Inkwell`;
  }, [activeDoc?.title]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  useEffect(() => {
    if (!styleOpen) return;
    const close = (event: MouseEvent) => {
      if (!styleRef.current?.contains(event.target as Node)) setStyleOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [styleOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const meta = event.ctrlKey || event.metaKey;
      if (meta && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setFindOpen(true);
      }
      if (meta && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setModal('link');
      }
      if (event.key === 'Escape') {
        setModal(null);
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const captureCurrent = () => {
    const html = editorRef.current?.getHtml();
    const id = activeIdRef.current;
    if (!html) return;
    setDocs((prev) => {
      const next = prev.map((doc) => (doc.id === id ? { ...doc, html, updatedAt: Date.now() } : doc));
      saveDocs(next);
      return next;
    });
  };

  const handleSave = (html: string) => {
    const id = activeIdRef.current;
    setSaving(false);
    setSavedAt(Date.now());
    setDocs((prev) => {
      const next = prev.map((doc) => (doc.id === id ? { ...doc, html, updatedAt: Date.now() } : doc));
      saveDocs(next);
      return next;
    });
  };

  const openDoc = (id: string) => {
    if (id === activeIdRef.current) return;
    captureCurrent();
    setActiveId(id);
    setFindOpen(false);
    setFindInfo({ count: 0, index: -1 });
    editorRef.current?.clearFind();
    window.setTimeout(() => editorRef.current?.focus(), 60);
  };

  const createDoc = () => {
    captureCurrent();
    const doc = blankDoc();
    setDocs((prev) => {
      const next = [doc, ...prev];
      saveDocs(next);
      return next;
    });
    setActiveId(doc.id);
    setFindOpen(false);
    setStats({ words: 0, chars: 0 });
    window.setTimeout(() => editorRef.current?.focus(), 80);
  };

  const deleteDoc = (id: string) => {
    setDocs((prev) => {
      const next = prev.filter((doc) => doc.id !== id);
      if (next.length === 0) {
        const doc = blankDoc();
        saveDocs([doc]);
        setActiveId(doc.id);
        return [doc];
      }
      saveDocs(next);
      if (id === activeIdRef.current) setActiveId(next[0].id);
      return next;
    });
  };

  const renameDoc = (title: string) => {
    const id = activeIdRef.current;
    setDocs((prev) => {
      const next = prev.map((doc) => (doc.id === id ? { ...doc, title } : doc));
      saveDocs(next);
      return next;
    });
  };

  const toggleProfile = (enabled: boolean) => {
    const next = setEnabled(profile, enabled);
    setProfile(next);
    saveProfile(next);
  };

  const forgetStyles = () => {
    setProfile(resetProfile());
  };

  const handleFind = (query: string) => {
    const result = editorRef.current?.find(query) ?? { count: 0, index: -1 };
    setFindInfo(result);
  };

  const handleFindStep = (direction: 1 | -1) => {
    setFindInfo(editorRef.current?.findStep(direction) ?? { count: 0, index: -1 });
  };

  const handleReplace = (query: string, replacement: string) => {
    setFindInfo(editorRef.current?.replaceCurrent(query, replacement) ?? { count: 0, index: -1 });
  };

  const handleReplaceAll = (query: string, replacement: string) => {
    editorRef.current?.replaceEverywhere(query, replacement);
    setFindInfo(editorRef.current?.find(query) ?? { count: 0, index: -1 });
  };

  const handleImage = () => imageInputRef.current?.click();

  const onImagePicked = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') editorRef.current?.insertImage(reader.result);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const onImportPicked = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const text = await file.text();
    const looksLikeHtml = /<[a-z][\s\S]*>/i.test(text);
    const body = looksLikeHtml
      ? sanitizeForPaste(text)
      : text
          .split(/\n{2,}/)
          .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
          .join('');
    const doc: Doc = {
      id: uid(),
      title: file.name.replace(/\.[^.]+$/, '') || 'Imported document',
      html: body || '<p><br></p>',
      updatedAt: Date.now(),
    };
    captureCurrent();
    setDocs((prev) => {
      const next = [doc, ...prev];
      saveDocs(next);
      return next;
    });
    setActiveId(doc.id);
  };

  const download = (filename: string, contents: string, type: string) => {
    const blob = new Blob([contents], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const safeName = (title: string) => (title || 'document').replace(/[^\w\s-]/g, '').trim() || 'document';

  const exportHtml = () => {
    setMenuOpen(false);
    const body = editorRef.current?.getHtml() ?? '';
    const title = activeDoc?.title || 'Document';
    const page = `<!doctype html>
<html><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title>
<style>
  body { max-width: 43rem; margin: 3.5rem auto; padding: 0 1.4rem; background: #fffdf8; color: #22201c;
    font-family: 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif; font-size: 17.5px; line-height: 1.72; }
  p { margin: 0 0 .62em; }
  blockquote { border-left: 2px solid #cbc6f9; padding-left: 16px; font-style: italic; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #ddd; padding: 6px 10px; text-align: left; }
  img { max-width: 100%; }
</style></head><body>${body}</body></html>`;
    download(`${safeName(title)}.html`, page, 'text/html');
  };

  const exportText = () => {
    setMenuOpen(false);
    const title = activeDoc?.title || 'Document';
    download(`${safeName(title)}.txt`, editorRef.current?.getText() ?? '', 'text/plain');
  };

  const insertLink = () => {
    const url = linkUrl.trim();
    setModal(null);
    if (!url) return;
    editorRef.current?.insertLink(url);
  };

  const insertTable = () => {
    setModal(null);
    editorRef.current?.insertTable(Math.max(1, Math.min(12, tableRows)), Math.max(1, Math.min(8, tableCols)));
  };

  const readingMinutes = Math.max(1, Math.round(stats.words / 220));

  return (
    <div className="app">
      <Sidebar
        docs={docs}
        activeId={activeId}
        theme={theme}
        onTheme={setTheme}
        onSelect={openDoc}
        onCreate={createDoc}
        onDelete={deleteDoc}
      />

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <input
              className="doc-title-input"
              value={activeDoc?.title ?? ''}
              placeholder="Untitled document"
              aria-label="Document title"
              onChange={(event) => renameDoc(event.target.value)}
            />
            <span className="saved-flag" title={`Last saved ${new Date(savedAt).toLocaleTimeString()}`}>
              <span className={`saved-dot${saving ? ' busy' : ''}`} />
              {saving ? 'Saving…' : 'Saved'}
            </span>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className={`icon-btn${findOpen ? ' on' : ''}`}
              title="Find and replace (Ctrl+F)"
              aria-label="Find and replace"
              onClick={() => setFindOpen((open) => !open)}
            >
              <Search size={15} />
            </button>
            <button type="button" className="icon-btn" title="Print (Ctrl+P)" aria-label="Print" onClick={() => window.print()}>
              <Printer size={15} />
            </button>
            <div className="menu-wrap" ref={menuRef}>
              <button
                type="button"
                className="icon-btn"
                title="Download"
                aria-label="Download"
                onClick={() => setMenuOpen((open) => !open)}
              >
                <Download size={15} />
              </button>
              {menuOpen && (
                <div className="menu">
                  <button type="button" onClick={exportHtml}>
                    <FileDown size={13} /> Download as .html
                  </button>
                  <button type="button" onClick={exportText}>
                    <FileText size={13} /> Download as .txt
                  </button>
                  <div className="menu-sep" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      importInputRef.current?.click();
                    }}
                  >
                    <FileDown size={13} /> Import a file…
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              className="icon-btn"
              title="Keyboard shortcuts"
              aria-label="Keyboard shortcuts"
              onClick={() => setModal('shortcuts')}
            >
              <Keyboard size={15} />
            </button>
          </div>
        </header>

        <div className="toolbar-sticky">
          <Toolbar
            state={editorState}
            onExec={(command, value) => editorRef.current?.exec(command, value)}
            onPreset={(preset: BlockPreset) => editorRef.current?.applyPreset(preset)}
            onFontSize={(px) => editorRef.current?.setFontSize(px)}
            onFontFamily={(family) => editorRef.current?.setFontFamily(family)}
            onColor={(color) => editorRef.current?.setColor(color)}
            onHighlight={(color) => editorRef.current?.setHighlight(color)}
            onLineHeight={(value) => editorRef.current?.setLineHeight(value)}
            onLink={() => setModal('link')}
            onTable={() => setModal('table')}
            onImage={handleImage}
            onRule={() => editorRef.current?.insertRule()}
          />
          {findOpen && (
            <div className="findbar-row">
              <FindBar
                count={findInfo.count}
                index={findInfo.index}
                onFind={handleFind}
                onStep={handleFindStep}
                onReplace={handleReplace}
                onReplaceAll={handleReplaceAll}
                onClose={() => {
                  setFindOpen(false);
                  setFindInfo({ count: 0, index: -1 });
                  editorRef.current?.clearFind();
                  editorRef.current?.focus();
                }}
              />
            </div>
          )}
        </div>

        <Editor
          key={activeDoc?.id ?? 'doc'}
          ref={editorRef}
          initialHtml={activeDoc?.html ?? ''}
          profile={profile}
          enabled={profile.enabled}
          codeMode={codeMode}
          zoom={zoom}
          onSave={handleSave}
          onDirty={() => setSaving(true)}
          onProfileChange={setProfile}
          onStateChange={setEditorState}
          onStatsChange={setStats}
        />

        <footer className="statusbar">
          <div className="status-left">
            <span>{stats.words} words</span>
            <span>{stats.chars} characters</span>
            <span>{readingMinutes} min read</span>
          </div>
          <div className="status-right">
            <span className="zoom">
              <button
                type="button"
                className="status-btn"
                title="Zoom out"
                onClick={() => setZoom((value) => Math.max(0.75, Math.round((value - 0.1) * 100) / 100))}
              >
                −
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                className="status-btn"
                title="Zoom in"
                onClick={() => setZoom((value) => Math.min(1.8, Math.round((value + 0.1) * 100) / 100))}
              >
                +
              </button>
            </span>
            <button
              type="button"
              className={`status-btn${codeMode ? ' on' : ''}`}
              aria-pressed={codeMode}
              title={
                codeMode
                  ? 'Code mode is on: spelling, capitalisation and formatting are left alone'
                  : 'Code mode is off: lines that look like code are already left alone'
              }
              onClick={() => setCodeMode((value) => !value)}
            >
              <Braces size={11} /> {codeMode ? 'Code on' : 'Code'}
            </button>
            <div className="style-wrap" ref={styleRef}>
              <button
                type="button"
                className="status-btn"
                aria-expanded={styleOpen}
                onClick={() => setStyleOpen((open) => !open)}
              >
                {profile.enabled ? 'Formatting on' : 'Formatting off'}
              </button>
              {styleOpen && (
                <StylePanel
                  profile={profile}
                  onToggle={toggleProfile}
                  onReset={forgetStyles}
                  onClose={() => setStyleOpen(false)}
                />
              )}
            </div>
          </div>
        </footer>
      </div>

      <input ref={imageInputRef} type="file" accept="image/*" hidden onChange={onImagePicked} />
      <input
        ref={importInputRef}
        type="file"
        accept=".txt,.html,.htm,.md,text/plain,text/html"
        hidden
        onChange={onImportPicked}
      />

      {modal === 'link' && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h3>Insert a link</h3>
            <p>Selected text becomes the link. With nothing selected, the address is inserted.</p>
            <input
              type="url"
              value={linkUrl}
              autoFocus
              placeholder="https://example.com"
              onChange={(event) => setLinkUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') insertLink();
              }}
            />
            <div className="modal-actions">
              <button type="button" className="btn-ghost" style={{ flex: 'none' }} onClick={() => setModal(null)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={insertLink}>
                Insert link
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'table' && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h3>Insert a table</h3>
            <p>The first row is a header row.</p>
            <div className="modal-grid">
              <label>
                Rows
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={tableRows}
                  onChange={(event) => setTableRows(Number(event.target.value))}
                />
              </label>
              <label>
                Columns
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={tableCols}
                  onChange={(event) => setTableCols(Number(event.target.value))}
                />
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn-ghost" style={{ flex: 'none' }} onClick={() => setModal(null)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={insertTable}>
                Insert table
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'shortcuts' && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h3>Keyboard shortcuts</h3>
            <p>Everything you would expect, plus one key that matters here.</p>
            <div className="shortcut-grid">
              <span>Accept word completion</span>
              <span className="kbd">Tab</span>
              <span>Bold</span>
              <span className="kbd">Ctrl + B</span>
              <span>Italic</span>
              <span className="kbd">Ctrl + I</span>
              <span>Underline</span>
              <span className="kbd">Ctrl + U</span>
              <span>Insert link</span>
              <span className="kbd">Ctrl + K</span>
              <span>Find and replace</span>
              <span className="kbd">Ctrl + F</span>
              <span>Save now</span>
              <span className="kbd">Ctrl + S</span>
              <span>Print or save as PDF</span>
              <span className="kbd">Ctrl + P</span>
            </div>
            <div className="modal-actions" style={{ marginTop: 16 }}>
              <button type="button" className="btn-primary" onClick={() => setModal(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
