import { useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Plus,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table as TableIcon,
  Underline,
  Undo2,
  Baseline,
} from 'lucide-react';
import {
  FONT_FAMILIES,
  FONT_SIZES,
  HIGHLIGHT_COLORS,
  PRESET_LABELS,
  TEXT_COLORS,
  type BlockPreset,
} from '../lib/format';
import type { EditorState } from '../lib/types';

interface ToolbarProps {
  state: EditorState;
  onExec: (command: string, value?: string) => void;
  onPreset: (preset: BlockPreset) => void;
  onFontSize: (px: number) => void;
  onFontFamily: (family: string) => void;
  onStepSize: (direction: 1 | -1) => void;
  onColor: (color: string) => void;
  onHighlight: (color: string) => void;
  onLineHeight: (value: string) => void;
  onLink: () => void;
  onTable: () => void;
  onImage: () => void;
  onRule: () => void;
}

function TB({
  label,
  active,
  wide,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  wide?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={`tb-btn${active ? ' active' : ''}${wide ? ' wide' : ''}`}
      title={label}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function Toolbar(props: ToolbarProps) {
  const { state } = props;
  const [palette, setPalette] = useState<'color' | 'highlight' | null>(null);
  const [family, setFamily] = useState('0');
  const [textColor, setTextColor] = useState('#1c1b18');
  const [highlight, setHighlight] = useState('#fff3bf');

  const sizeValue = FONT_SIZES.find((size) => Math.abs(size - state.fontSize) < 0.8);
  const displaySize = Math.round(state.fontSize * 10) / 10;

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <div className="tb-group">
        <TB label="Undo (Ctrl+Z)" onClick={() => props.onExec('undo')}>
          <Undo2 size={15} />
        </TB>
        <TB label="Redo (Ctrl+Shift+Z)" onClick={() => props.onExec('redo')}>
          <Redo2 size={15} />
        </TB>
      </div>

      <div className="tb-sep" />

      <div className="tb-group">
        <select
          className="tb-select"
          value={state.preset}
          title="Paragraph style"
          onChange={(event) => props.onPreset(event.target.value as BlockPreset)}
        >
          {Object.entries(PRESET_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <select
          className="tb-select"
          value={family}
          title="Typeface"
          style={{ maxWidth: 96 }}
          onChange={(event) => {
            setFamily(event.target.value);
            props.onFontFamily(FONT_FAMILIES[Number(event.target.value)].value);
          }}
        >
          {FONT_FAMILIES.map((font, index) => (
            <option key={font.label} value={String(index)}>
              {font.label}
            </option>
          ))}
        </select>

        <select
          className="tb-select"
          value={sizeValue ? String(sizeValue) : ''}
          title="Font size"
          style={{ maxWidth: 76 }}
          onChange={(event) => props.onFontSize(Number(event.target.value))}
        >
          {!sizeValue && <option value="">{displaySize}</option>}
          {FONT_SIZES.map((size) => (
            <option key={size} value={String(size)}>
              {size}
            </option>
          ))}
        </select>

        <TB label="Decrease font size" onClick={() => props.onStepSize(-1)}>
          <Minus size={14} />
        </TB>
        <TB label="Increase font size" onClick={() => props.onStepSize(1)}>
          <Plus size={14} />
        </TB>
      </div>

      <div className="tb-sep" />

      <div className="tb-group">
        <TB label="Bold (Ctrl+B)" active={state.bold} onClick={() => props.onExec('bold')}>
          <Bold size={15} />
        </TB>
        <TB label="Italic (Ctrl+I)" active={state.italic} onClick={() => props.onExec('italic')}>
          <Italic size={15} />
        </TB>
        <TB label="Underline (Ctrl+U)" active={state.underline} onClick={() => props.onExec('underline')}>
          <Underline size={15} />
        </TB>
        <TB label="Strikethrough" active={state.strikeThrough} onClick={() => props.onExec('strikeThrough')}>
          <Strikethrough size={15} />
        </TB>

        <div className="tb-color">
          <TB label="Text colour" onClick={() => setPalette(palette === 'color' ? null : 'color')}>
            <Baseline size={15} />
            <span className="swatch" style={{ background: textColor }} />
          </TB>
          {palette === 'color' && (
            <div className="popover">
              {TEXT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  style={{ background: color }}
                  title={color}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setTextColor(color);
                    props.onColor(color);
                    setPalette(null);
                  }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="tb-color">
          <TB
            label="Highlight colour"
            onClick={() => setPalette(palette === 'highlight' ? null : 'highlight')}
          >
            <Highlighter size={15} />
            <span className="swatch" style={{ background: highlight }} />
          </TB>
          {palette === 'highlight' && (
            <div className="popover">
              {HIGHLIGHT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  style={{
                    background:
                      color === 'transparent'
                        ? 'linear-gradient(135deg, transparent 45%, var(--line-strong) 45%, var(--line-strong) 55%, transparent 55%)'
                        : color,
                  }}
                  title={color === 'transparent' ? 'No highlight' : color}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setHighlight(color);
                    props.onHighlight(color);
                    setPalette(null);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="tb-sep" />

      <div className="tb-group">
        <TB label="Align left" active={state.align === 'left'} onClick={() => props.onExec('justifyLeft')}>
          <AlignLeft size={15} />
        </TB>
        <TB label="Align center" active={state.align === 'center'} onClick={() => props.onExec('justifyCenter')}>
          <AlignCenter size={15} />
        </TB>
        <TB label="Align right" active={state.align === 'right'} onClick={() => props.onExec('justifyRight')}>
          <AlignRight size={15} />
        </TB>
        <TB label="Justify" active={state.align === 'justify'} onClick={() => props.onExec('justifyFull')}>
          <AlignJustify size={15} />
        </TB>
      </div>

      <div className="tb-sep" />

      <div className="tb-group">
        <TB
          label="Bulleted list"
          active={state.unorderedList}
          onClick={() => props.onExec('insertUnorderedList')}
        >
          <List size={15} />
        </TB>
        <TB
          label="Numbered list"
          active={state.orderedList}
          onClick={() => props.onExec('insertOrderedList')}
        >
          <ListOrdered size={15} />
        </TB>
        <TB label="Decrease indent" onClick={() => props.onExec('outdent')}>
          <IndentDecrease size={15} />
        </TB>
        <TB label="Increase indent" onClick={() => props.onExec('indent')}>
          <IndentIncrease size={15} />
        </TB>
        <select
          className="tb-select"
          defaultValue="1.72"
          title="Line spacing"
          style={{ maxWidth: 68 }}
          onChange={(event) => props.onLineHeight(event.target.value)}
        >
          <option value="1">1.0</option>
          <option value="1.35">1.15</option>
          <option value="1.72">1.5</option>
          <option value="2.1">2.0</option>
          <option value="2.6">2.5</option>
        </select>
      </div>

      <div className="tb-sep" />

      <div className="tb-group">
        <TB label="Insert link (Ctrl+K)" onClick={props.onLink}>
          <Link2 size={15} />
        </TB>
        <TB label="Insert image" onClick={props.onImage}>
          <ImageIcon size={15} />
        </TB>
        <TB label="Insert table" onClick={props.onTable}>
          <TableIcon size={15} />
        </TB>
        <TB label="Horizontal rule" onClick={props.onRule}>
          <Minus size={15} />
        </TB>
        <TB label="Clear formatting" onClick={() => props.onExec('removeFormat')}>
          <RemoveFormatting size={15} />
        </TB>
      </div>
    </div>
  );
}
