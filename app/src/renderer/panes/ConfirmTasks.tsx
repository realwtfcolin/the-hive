// Asks before anything is added to the queue note, and shows exactly what will be added.
import { useEffect, useRef } from 'react';
import { useDialogSound } from '../sound/sound';

export function ConfirmTasks({ lines, problems, role, onYes, onNo }: { lines: string[]; problems: number; role?: string; onYes: () => void; onNo: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useDialogSound();
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    box.current?.showModal(); // keeps the keyboard inside, Escape = no
    box.current?.querySelector('button')?.focus();
    return () => back?.focus();
  }, []);
  const one = lines.length === 1;
  return (
    <dialog ref={box} className="confirm" aria-label={`Add tasks for the ${role ?? 'Debugger'}`} onCancel={onNo} onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}>
      <h2>Add {one ? 'this task' : `${lines.length} tasks`} for the {role ?? 'Debugger'}?</h2>
      <p>
        {role ? (role === 'Debugger' ? 'One Debugger task. ' : `One General task for the ${role}. `) : `${problems} ${problems === 1 ? 'problem' : 'problems'}, ${one ? 'one Debugger task' : `${lines.length} Debugger tasks`}. `}{one ? 'This line is' : 'These lines are'} added to <b>Claude/notes/Tasks.md</b>.{' '}
        {one ? 'It runs the next time the queue is run, also by Auto run.' : 'Each one is its own run the next time the queue is run, also by Auto run.'}
      </p>
      <div className="confirm-lines" tabIndex={0} role="group" aria-label="The exact lines">{lines.map((l) => <pre key={l}>{l}</pre>)}</div>
      <div className="confirm-row">
        <button type="button" className="chip" data-sound="none" onClick={onNo}>Cancel</button>
        <button type="button" className="chip is-active" data-sound="none" onClick={onYes}>{one ? 'Add to queue' : `Add ${lines.length} tasks to queue`}</button>
      </div>
    </dialog>
  );
}
