import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Replace, ReplaceAll, X } from 'lucide-react';

interface FindBarProps {
  count: number;
  index: number;
  onFind: (query: string) => void;
  onStep: (direction: 1 | -1) => void;
  onReplace: (query: string, replacement: string) => void;
  onReplaceAll: (query: string, replacement: string) => void;
  onClose: () => void;
}

export function FindBar({ count, index, onFind, onStep, onReplace, onReplaceAll, onClose }: FindBarProps) {
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');

  useEffect(() => {
    onFind(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <div className="findbar">
      <input
        type="text"
        placeholder="Find"
        aria-label="Find"
        autoFocus
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onStep(event.shiftKey ? -1 : 1);
          }
          if (event.key === 'Escape') onClose();
        }}
      />
      <span className="find-count">{count > 0 ? `${index + 1} / ${count}` : '0 / 0'}</span>
      <button type="button" className="icon-btn tiny" title="Previous match" onClick={() => onStep(-1)}>
        <ChevronUp size={13} />
      </button>
      <button type="button" className="icon-btn tiny" title="Next match" onClick={() => onStep(1)}>
        <ChevronDown size={13} />
      </button>
      <span className="tb-sep" />
      <input
        type="text"
        placeholder="Replace with"
        aria-label="Replace with"
        value={replacement}
        onChange={(event) => setReplacement(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onReplace(query, replacement);
          }
          if (event.key === 'Escape') onClose();
        }}
      />
      <button
        type="button"
        className="icon-btn tiny"
        title="Replace current match"
        onClick={() => onReplace(query, replacement)}
      >
        <Replace size={13} />
      </button>
      <button
        type="button"
        className="icon-btn tiny"
        title="Replace all"
        onClick={() => onReplaceAll(query, replacement)}
      >
        <ReplaceAll size={13} />
      </button>
      <button type="button" className="icon-btn tiny" title="Close" onClick={onClose}>
        <X size={13} />
      </button>
    </div>
  );
}
