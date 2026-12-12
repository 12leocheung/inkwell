import { FileText, Moon, Plus, Sun, Trash2 } from 'lucide-react';
import type { Doc, Theme } from '../lib/types';
import { relativeTime } from '../lib/docs';

interface SidebarProps {
  docs: Doc[];
  activeId: string;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
}

export function Sidebar({
  docs,
  activeId,
  theme,
  onTheme,
  onSelect,
  onCreate,
  onDelete,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-name">Inkwell</div>
        <div className="brand-sub">Learns as you write</div>
      </div>

      <div className="sidebar-scroll">
        <button type="button" className="new-doc" onClick={onCreate}>
          <Plus size={14} />
          New document
        </button>

        <div className="sidebar-label">
          <span>Documents</span>
          <span>{docs.length}</span>
        </div>

        <div className="doc-list">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className={`doc-item${doc.id === activeId ? ' active' : ''}`}
              onClick={() => onSelect(doc.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect(doc.id);
                }
              }}
            >
              <FileText size={14} className="doc-item-icon" />
              <span className="doc-item-body">
                <span className="doc-item-title">{doc.title || 'Untitled document'}</span>
                <span className="doc-item-meta">{relativeTime(doc.updatedAt)}</span>
              </span>
              <span className="doc-item-actions">
                <button
                  type="button"
                  className="icon-btn tiny"
                  title="Delete document"
                  aria-label={`Delete ${doc.title || 'document'}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onDelete(doc.id);
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="sidebar-footer">
        <div className="theme-switch" role="group" aria-label="Theme">
          <button
            type="button"
            className={theme === 'light' ? 'on' : ''}
            onClick={() => onTheme('light')}
            aria-pressed={theme === 'light'}
          >
            <Sun size={13} /> Light
          </button>
          <button
            type="button"
            className={theme === 'dark' ? 'on' : ''}
            onClick={() => onTheme('dark')}
            aria-pressed={theme === 'dark'}
          >
            <Moon size={13} /> Dark
          </button>
        </div>
      </div>
    </aside>
  );
}
