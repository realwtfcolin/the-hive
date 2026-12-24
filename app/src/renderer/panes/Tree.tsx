// Virtualized file tree: only rows in view (plus a small overscan) are in the DOM, so 5,000+ files stay smooth.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { TreeNode } from '../app/types';
import { Icon } from '../design/icons';
import { lookForRel } from '../honey/looks';
import { markedRows, useEditing, useRecent } from './recent';
import type { WorkingBee } from './status-list';
import { askDelete, inTrash, isTrashRoot } from './TrashDelete';
import { covered, expandToDepth, flatten, keepTicks, keysUnder, lookOf, toggleTick, type Row } from './tree-model';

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
  // The _to_delete box: its folder row, a bar with the select controls when open, and every row shown inside it.
  const trashAt = rows.findIndex((r) => isTrashRoot(r.key));
  const trash = trashAt < 0 ? null : rows[trashAt];
  let trashEnd = trashAt;
  while (trash && trashEnd + 1 < rows.length && inTrash(rows[trashEnd + 1].key)) trashEnd++;
  const [selecting, setSelecting] = useState(false);
  const [ticks, setTicks] = useState<Set<string>>(() => new Set());
  const open = !!trash?.expanded;
  const barRows = !open ? 0 : selecting ? 2 : 1;
  const topOf = (i: number): number => (i + (trashAt >= 0 && i > trashAt ? barRows : 0)) * ROW_H;
  const stopSelecting = (): void => {
    setSelecting(false);
    setTicks(new Set());
  };
  useEffect(() => {
    if (!open) stopSelecting();
  }, [open, root.name]);
  useEffect(() => {
    const node = root.children?.find((c) => isTrashRoot(c.name));
    const present = node ? keysUnder(node, node.name) : new Set<string>();
    setTicks((t) => keepTicks(t, present));
  }, [root]);
  const tick = (key: string): void => setTicks((t) => toggleTick(t, key));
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
    const top = topOf(rows.indexOf(r));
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
      ' ': () => (selecting && r && inTrash(r.key) ? tick(r.key) : r?.expandable && toggle(r.key)),
      Delete: () => r && (inTrash(r.key) || isTrashRoot(r.key)) && askDelete(ticks.size ? [...ticks] : r.key),
    };
    const fn = moves[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };

  // Keyboard focus on a bar button that has scrolled away brings it back into view.
  const showBar = (): void => {
    const el = box.current;
    const top = (trashAt + 1) * ROW_H;
    if (el && (top < el.scrollTop || top + barRows * ROW_H > el.scrollTop + el.clientHeight)) el.scrollTop = top - ROW_H;
  };

  return (
    <div className="tree-wrap">
    {open && (
      // Real buttons, outside the tree (a tree may hold only its rows), laid over the gap left for them in the box.
      <div className="trash-bar" style={{ top: (trashAt + 1) * ROW_H - scrollTop, height: barRows * ROW_H }} onFocus={showBar}>
        <button type="button" aria-pressed={selecting} onClick={() => (selecting ? stopSelecting() : setSelecting(true))}>Select</button>
        {selecting && (
          <>
            <button type="button" onClick={() => setTicks(new Set(trash!.node.children?.map((c) => `${trash!.key}/${c.name}`)))}>Select all</button>
            <button type="button" disabled={!ticks.size} onClick={() => setTicks(new Set())}>Clear</button>
            <button type="button" className="trash-go" disabled={!ticks.size} onClick={() => askDelete([...ticks])}>Delete selected ({ticks.size})</button>
          </>
        )}
      </div>
    )}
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
      <div style={{ height: (rows.length + barRows) * ROW_H, position: 'relative' }}>
        {trash && <div className="trash-box" aria-hidden="true" style={{ top: trashAt * ROW_H, height: (trashEnd - trashAt + 1 + barRows) * ROW_H }} />}
        {rows.slice(first, last).map((r, j) => {
          const i = first + j;
          const look = lookOf(r, inMemory);
          const tickable = selecting && inTrash(r.key);
          const ticked = tickable && covered(ticks, r.key);
          return (
            <div
              key={r.key}
              id={`tree-row-${i}`}
              role="treeitem"
              aria-level={r.depth + 1}
              aria-expanded={r.expandable ? r.expanded : undefined}
              aria-selected={i === sel}
              aria-checked={tickable ? ticked : undefined}
              className={`tree-row${i === sel ? ' is-selected' : ''}${live.has(r.key) ? ' is-live' : ''}${editing.has(r.key) ? ' is-editing' : ''}`}
              style={{ top: topOf(i), paddingLeft: 8 + r.depth * INDENT, ['--row-colour' as string]: lookForRel(r.key).shallow }}
              onClick={() => {
                onSelect(r);
                if (r.expandable) toggle(r.key);
              }}
              title={r.key}
            >
              <span className={`tree-caret${r.expanded ? ' is-open' : ''}`} style={{ visibility: r.expandable ? 'visible' : 'hidden' }}>
                <Icon name="chevron" size={12} />
              </span>
              {tickable && (
                // not an input, for the same reason as the delete mark: Space on the row does this from the keyboard
                <span
                  className={`tree-tick${ticked ? ' is-on' : ''}`}
                  aria-hidden="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    tick(r.key);
                  }}
                >
                  {ticked ? '✓' : ''}
                </span>
              )}
              <span className="tree-icon">
                <Icon name={look.icon} size={15} style={{ color: look.color, ...(look.solid ? { fill: look.color } : {}) }} />
                {live.has(r.key) && [0, 1].map((n) => <Icon key={n} name="cell" size={15} className="tree-ring" />)}
              </span>
              <span className="tree-name">{r.node.name}</span>
              {look.tag && <span className="tree-tag">{look.tag}</span>}
              {(inTrash(r.key) || isTrashRoot(r.key)) && (
                // not a <button>: a tree row may hold no focusable child. The keyboard uses the Delete key or the preview's button.
                <span
                  className={`tree-delete${isTrashRoot(r.key) ? '' : ' is-x'}`}
                  role="button"
                  aria-label={isTrashRoot(r.key) ? 'Delete all' : `Delete ${r.node.name}`}
                  title={isTrashRoot(r.key) ? 'Delete all' : `Delete ${r.node.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    askDelete(r.key);
                  }}
                >
                  {isTrashRoot(r.key) ? 'Delete all' : '×'}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
    </div>
  );
}
