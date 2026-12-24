// "Delete" for what lies inside _to_delete (one item or a ticked list), and "Delete all" on the folder itself. Tree, map and preview only ASK
// (askDelete); the one confirm here names what goes, with Cancel as the default. Nothing outside _to_delete gets a button.
import { useEffect, useRef, useState } from 'react';
import type { DeleteOutcome, DeletePlan, ProjectRoot } from '../app/types';
import { play } from '../sound/sound';

const EVENT = 'hive:ask-delete';
const ROOT = '_to_delete';

export const inTrash = (rel: string): boolean => rel.toLowerCase().startsWith(`${ROOT}/`);
export const isTrashRoot = (rel: string): boolean => rel.toLowerCase() === ROOT;
export const askDelete = (rel: string | string[]): void => void window.dispatchEvent(new CustomEvent(EVENT, { detail: rel }));

export function DeleteButton({ rel }: { rel: string }) {
  if (!inTrash(rel) && !isTrashRoot(rel)) return null;
  return (
    <button type="button" className="chip chip-delete" onClick={() => askDelete(rel)}>
      {isTrashRoot(rel) ? 'Delete all' : 'Delete'}
    </button>
  );
}

const size = (n: number): string => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const many = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

export function TrashConfirm({ project, onDeleted }: { project: ProjectRoot | null; onDeleted: (rels: string[]) => void }) {
  const [plan, setPlan] = useState<DeletePlan | null>(null);
  const [failed, setFailed] = useState<DeleteOutcome[] | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const h = (e: Event): void => {
      if (project?.kind !== 'vault') return;
      const rel = (e as CustomEvent<string | string[]>).detail;
      setFailed(null);
      window.hive.planDelete(project.id, typeof rel === 'string' && isTrashRoot(rel) ? null : rel).then(setPlan).catch((err: unknown) => setPlan({ ok: false, error: String(err) }));
    };
    window.addEventListener(EVENT, h);
    return () => window.removeEventListener(EVENT, h);
  }, [project]);

  const open = !!plan;
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    box.current?.showModal(); // keeps the keyboard inside, Escape = no
    cancel.current?.focus(); // the safe answer is the default
    return () => back?.focus();
  }, [open]);

  if (!plan) return null;
  const items = plan.items ?? [];
  const sum = items.reduce((a, t) => ({ files: a.files + t.files, folders: a.folders + t.folders, bytes: a.bytes + t.bytes }), { files: 0, folders: 0, bytes: 0 });
  const problems = failed ?? plan.refused ?? [];
  const close = (): void => {
    setPlan(null);
    setFailed(null);
  };
  const yes = async (): Promise<void> => {
    setBusy(true);
    const r = await window.hive.runDelete(plan.token ?? '').catch((e: unknown) => ({ ok: false, error: String(e), results: undefined }));
    setBusy(false);
    if (!r.ok) {
      play('error');
      return setPlan({ ok: false, error: r.error });
    }
    const results = r.results ?? [];
    onDeleted(results.filter((o) => o.ok).map((o) => o.rel));
    const bad = [...results.filter((o) => !o.ok), ...(plan.refused ?? [])];
    if (!bad.length) return close();
    play('error');
    setFailed(bad);
  };

  return (
    <dialog ref={box} className="confirm confirm-delete" aria-label="Delete from _to_delete" onCancel={close} onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}>
      <h2>{failed ? 'Some items were not deleted' : items.length ? `Move ${items.length === 1 ? 'this item' : `these ${items.length} items`} to the Recycle Bin?` : 'Nothing to delete'}</h2>
      {plan.error && <p role="alert">{plan.error}</p>}
      {!failed && items.length > 0 && (
        <>
          <p>
            <b>{many(sum.files, 'file')}, {many(sum.folders, 'folder')}, {size(sum.bytes)}</b>. They go to the Windows Recycle Bin, where you can get them back.
          </p>
          <div className="confirm-lines" tabIndex={0} role="group" aria-label="What goes">
            {items.map((t) => <pre key={t.rel}>{t.rel}{t.dir ? '/' : ''}</pre>)}
          </div>
        </>
      )}
      {problems.length > 0 && (
        <ul aria-label="Not deleted">
          {problems.map((p) => <li key={p.rel}><b>{p.rel}</b>: {p.error}</li>)}
        </ul>
      )}
      <div className="confirm-row">
        <button ref={cancel} type="button" className="chip" data-sound="none" onClick={close}>{failed || !items.length ? 'Close' : 'Cancel'}</button>
        {!failed && items.length > 0 && (
          <button type="button" className="chip" data-sound="none" disabled={busy} onClick={() => void yes()}>Move to Recycle Bin</button>
        )}
      </div>
    </dialog>
  );
}
