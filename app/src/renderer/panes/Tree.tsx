// Virtualized file tree: only rows in view (plus a small overscan) are in the DOM, so 5,000+ files stay smooth.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { TreeNode } from '../app/types';
import { Icon } from '../design/icons';
import { lookForRel } from '../honey/looks';
import { markedRows, useEditing, useRecent } from './recent';
import type { WorkingBee } from './status-list';
import { askDelete, inTrash, isTrashRoot } from './TrashDelete';
import { expandToDepth, flatten, lookOf, type Row } from './tree-model';

const ROW_H = 26;
const OVERSCAN = 10;
const INDENT = 14;

interface Props {
  root: TreeNode;
  inMemory: boolean;
  selectedKey: string | null;
  bees: WorkingBee[]; // the rows of the files they edit blink
  onSelect: (row: Row) => void;
}

export function Tree({ root, inMemory, selectedKey, bees, onSelect }: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(() => expandToDepth(root, 1));
  const [scrollTop, setScrollTop] = useState(0);
  const [viewH, setViewH] = useState(600);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setExpanded(expandToDepth(root, 1)), [root.name]); // a reload of the same folder keeps what is open
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewH(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rows = useMemo(() => flatten(root, expanded), [root, expanded]);
  const index = useMemo(() => new Map(rows.map((r, i) => [r.key, i])), [rows]);
  const recent = useRecent();
  const live = useMemo(() => markedRows(recent, index), [recent, index]);
  const editing = markedRows(useEditing(bees), index);
  const first = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  const last = Math.min(rows.length, Math.ceil((scrollTop + viewH) / ROW_H) + OVERSCAN);
  const sel = selectedKey != null ? index.get(selectedKey) ?? -1 : -1;

  const toggle = (key: string, open?: boolean): void =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (open ?? !next.has(key)) next.add(key);
      else next.delete(key);
      return next;
    });

  const selectAt = (i: number): void => {
    const r = rows[Math.max(0, Math.min(rows.length - 1, i))];
    if (!r) return;
    onSelect(r);
    const el = box.current;
    if (!el) return;
    const top = rows.indexOf(r) * ROW_H;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW_H > el.scrollTop + el.clientHeight) el.scrollTop = top + ROW_H - el.clientHeight;
  };

  const onKey = (e: KeyboardEvent): void => {
    const r = rows[sel];
    const page = Math.max(1, Math.floor(viewH / ROW_H) - 1);
    const moves: Record<string, () => void> = {
      ArrowDown: () => selectAt(sel + 1),
      ArrowUp: () => selectAt(sel < 0 ? 0 : sel - 1),
      PageDown: () => selectAt(sel + page),
      PageUp: () => selectAt(sel - page),
      Home: () => selectAt(0),
      End: () => selectAt(rows.length - 1),
      ArrowRight: () => r?.expandable && (r.expanded ? selectAt(sel + 1) : toggle(r.key, true)),
      ArrowLeft: () => {
        if (r?.expanded) toggle(r.key, false);
        else if (r?.parentKey) selectAt(index.get(r.parentKey) ?? sel);
      },
      Enter: () => r?.expandable && toggle(r.key),
      ' ': () => r?.expandable && toggle(r.key),
      Delete: () => r && (inTrash(r.key) || isTrashRoot(r.key)) && askDelete(r.key),
    };
    const fn = moves[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };

  return (
    <div
      ref={box}
      className="tree"
      role="tree"
      aria-label="Files"
      tabIndex={0}
      aria-activedescendant={sel >= 0 ? `tree-row-${sel}` : undefined}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      onKeyDown={onKey}
    >
      <div style={{ height: rows.length * ROW_H, position: 'relative' }}>
        {rows.slice(first, last).map((r, j) => {
          const i = first + j;
          const look = lookOf(r, inMemory);
          return (
            <div
              key={r.key}
              id={`tree-row-${i}`}
              role="treeitem"
              aria-level={r.depth + 1}
              aria-expanded={r.expandable ? r.expanded : undefined}
              aria-selected={i === sel}
              className={`tree-row${i === sel ? ' is-selected' : ''}${live.has(r.key) ? ' is-live' : ''}${editing.has(r.key) ? ' is-editing' : ''}`}
              style={{ top: i * ROW_H, paddingLeft: 8 + r.depth * INDENT, ['--row-colour' as string]: lookForRel(r.key).shallow }}
              onClick={() => {
                onSelect(r);
                if (r.expandable) toggle(r.key);
              }}
              title={r.key}
            >
              <span className={`tree-caret${r.expanded ? ' is-open' : ''}`} style={{ visibility: r.expandable ? 'visible' : 'hidden' }}>
                <Icon name="chevron" size={12} />
              </span>
              <span className="tree-icon">
                <Icon name={look.icon} size={15} style={{ color: look.color, ...(look.solid ? { fill: look.color } : {}) }} />
                {live.has(r.key) && [0, 1].map((n) => <Icon key={n} name="cell" size={15} className="tree-ring" />)}
              </span>
              <span className="tree-name">{r.node.name}</span>
              {look.tag && <span className="tree-tag">{look.tag}</span>}
              {(inTrash(r.key) || isTrashRoot(r.key)) && (
                // not a button: a tree row may hold no focusable child. The keyboard uses the Delete key or the preview's button.
                <span
                  className="tree-delete"
                  aria-hidden="true"
                  title={isTrashRoot(r.key) ? 'Empty _to_delete (Delete key)' : 'Delete (Delete key)'}
                  onClick={(e) => {
                    e.stopPropagation();
                    askDelete(r.key);
                  }}
                >
                  {isTrashRoot(r.key) ? 'Empty' : 'Delete'}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
