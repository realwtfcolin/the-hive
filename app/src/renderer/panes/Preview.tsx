// Right-hand preview: rendered markdown or raw text, frontmatter chips, links, backlinks, metadata, open/reveal.
// Read-only: the only things it asks main for are "read this file" and "open/reveal this file".
import { useCallback, useEffect, useRef, useState } from 'react';
import { useOnRefresh } from '../app/refresh';
import { CodeView } from '../code/CodeView';
import { langForFile } from '../code/highlight';
import type { PreviewData, ProjectRoot } from '../app/types';
import { Icon } from '../design/icons';
import { Markdown } from './Markdown';
import { PicturePreview } from './PicturePreview';
import { Redact, useFileState, useSensitive } from './Redact';
import { fillForRel, lookForRel } from '../honey/looks';
import { artFor } from '../honey/tile-art';
import { play } from '../sound/sound';
import { TileIcon } from './TileIcon';
import { DeleteButton, inTrash, isTrashRoot } from './TrashDelete';
import type { Row } from './tree-model';

const fmtSize = (n: number): string => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

export function Preview({ row, project }: { row: Row | null; project: ProjectRoot | null }) {
  const [rel, setRel] = useState<string | null>(null);
  const [trail, setTrail] = useState<string[]>([]);
  const [data, setData] = useState<PreviewData | null>(null);
  const [raw, setRaw] = useState(false);
  const [note, setNote] = useState('');
  const isFile = row?.node.kind === 'file';
  const { setMode } = useSensitive();
  const fileState = useFileState(rel ?? row?.key ?? '');

  useEffect(() => {
    setRel(isFile ? row!.key : null);
    setTrail([]);
    setRaw(false);
    setNote('');
  }, [row, isFile]);

  useEffect(() => {
    if (!rel || !project) {
      setData(null);
      return;
    }
    let live = true;
    setData(null);
    window.hive
      .readPreview(project.id, rel)
      .then((d) => live && setData(d))
      .catch((e: unknown) => live && setNote(`Could not read this file: ${String(e)}`));
    return () => {
      live = false;
    };
  }, [rel, project]);

  // The open file was written: read it again, without blanking what is shown.
  useEffect(() => {
    if (!rel || !project) return;
    let live = true;
    const off = window.hive.onChange((item) => {
      if (item.path !== rel || item.kind === 'deleted') return;
      window.hive.readPreview(project.id, rel).then((d) => live && setData(d)).catch(() => undefined);
    });
    return () => {
      live = false;
      off();
    };
  }, [rel, project]);

  const shownRel = useRef(rel);
  shownRel.current = rel;
  useOnRefresh(async () => {
    if (!rel || !project) return;
    const d = await window.hive.readPreview(project.id, rel);
    if (shownRel.current !== rel) return; // another file was opened meanwhile
    setData(d);
    setNote('');
  });

  const go = useCallback(
    (to: string) => {
      setTrail((t) => (rel ? [...t, rel] : t));
      setRel(to);
      setNote('');
    },
    [rel],
  );
  const back = (): void => {
    setRel(trail[trail.length - 1] ?? null);
    setTrail((t) => t.slice(0, -1));
  };
  const act = async (mode: 'open' | 'reveal', target: string): Promise<void> => {
    if (!project) return;
    const msg = await window.hive.openFile(project.id, target, mode);
    setNote(msg);
    if (msg) play('error');
  };

  if (!row) {
    return (
      <aside className="preview" aria-label="Preview">
        <div className="preview-empty">
          <Icon name="hive" size={40} />
          <p>Select a file or folder to see it here.</p>
          <p className="muted">Use the arrow keys in the tree, or click.</p>
        </div>
      </aside>
    );
  }
  const shown = rel ?? row.key;
  const title = rel ? rel.slice(rel.lastIndexOf('/') + 1) : row.node.name;
  const kids = row.node.children?.length ?? 0;
  const facts: Array<[string, string]> = [];
  if (data) {
    facts.push(['Kind', data.kind === 'image' ? 'Image' : data.kind === 'binary' ? 'Binary file' : data.isMarkdown ? 'Markdown note' : 'Text file']);
    facts.push(['Size', fmtSize(data.size)], ['Modified', data.mtimeMs ? new Date(data.mtimeMs).toLocaleString() : 'unknown']);
  } else if (!isFile) {
    facts.push(['Kind', row.node.kind === 'collapsed' ? 'Collapsed folder' : row.node.kind]);
    if (row.node.kind === 'folder') facts.push(['Items', String(kids)]);
    if (row.node.kind === 'collapsed') facts.push(['Items', row.node.count != null && row.node.count >= 0 ? String(row.node.count) : 'unreadable']);
  }
  facts.push(['Path', shown], ['Project', project?.label ?? '']);
  const canAct = (isFile || row.node.kind === 'folder') && !!project;
  const chips = data ? Object.entries(data.frontmatter) : [];
  const hidden = fileState.all;

  return (
    <aside className="preview" aria-label="Preview">
      <header className="preview-head">
        <TileIcon look={lookForRel(shown)} art={artFor(shown, rel || row.node.kind === 'file' || row.node.kind === 'link' ? 'file' : 'folder', fillForRel(shown))} size={64} />
        <h2 className="preview-title">{title}</h2>
      </header>

      {canAct && (
        <div className="preview-actions" role="toolbar" aria-label="Preview actions">
          {trail.length > 0 && <button type="button" className="chip" onClick={back}>Back</button>}
          {data?.kind === 'text' && data.isMarkdown && (
            <button type="button" className={`chip${raw ? ' is-active' : ''}`} aria-pressed={raw} onClick={() => setRaw((r) => !r)}>
              {raw ? 'Raw text' : 'Rendered'}
            </button>
          )}
          {isFile && (
            <button type="button" className="chip" disabled={!!data && !data.canOpen} title={data && !data.canOpen ? 'Programs and scripts are not opened from here' : 'Open in the default app'} onClick={() => act('open', shown)}>
              Open
            </button>
          )}
          <button type="button" className="chip" onClick={() => act('reveal', shown)}>Reveal in folder</button>
          {isFile && (data?.kind === 'text' || data?.kind === 'image') && (
            <button
              type="button"
              className={`chip${hidden ? ' is-active' : ''}`}
              aria-pressed={hidden}
              title="Hide or show secrets in this file. Saved for next time."
              onClick={() => setMode(shown, hidden ? 'show' : 'blur')}
            >
              <Icon name="eye" size={14} /> {hidden ? 'Unblur file' : 'Blur file'}
            </button>
          )}
        </div>
      )}
      {(inTrash(shown) || isTrashRoot(shown)) && (
        <div className="preview-actions"><DeleteButton rel={shown} /></div>
      )}
      {note && <div className="preview-note" role="status">{note}</div>}

      {chips.length > 0 && (
        <ul className="fm-chips" aria-label="Frontmatter">
          {chips.map(([k, v]) => (
            <li key={k} className="fm-chip"><span className="fm-k">{k}</span><span className="fm-v"><Redact text={v} fileKey={shown} /></span></li>
          ))}
        </ul>
      )}

      <dl className="facts">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      {isFile && !data && !note && <div className="preview-body muted">Reading…</div>}
      {data?.error && <div className="preview-note" role="alert">{data.error}</div>}
      {data?.kind === 'text' && (
        <div className="preview-body">
          {data.isMarkdown && !raw ? (
            <Markdown body={data.body} linkMap={data.linkMap} fromRel={data.rel} onOpen={go} />
          ) : langForFile(data.rel) ? (
            <CodeView text={data.raw} lang={langForFile(data.rel)!} fileKey={data.rel} testId="raw" />
          ) : (
            <pre className="md-pre" data-testid="raw"><Redact text={data.raw} fileKey={data.rel} /></pre>
          )}
          {data.truncated && <p className="muted">Showing the first 256 KB only.</p>}
        </div>
      )}
      {data?.kind === 'image' && project && (
        <PicturePreview key={`${data.rel}:${data.mtimeMs}`} projectId={project.id} rel={data.rel} name={data.name} ext={data.ext} size={fmtSize(data.size)} bytes={data.size} hidden={hidden} />
      )}
      {data?.kind === 'binary' && (
        <div className="preview-body preview-binary muted">
          <Icon name="file" size={32} />
          <p>No preview for this kind of file.</p>
        </div>
      )}

      {data?.isMarkdown && (
        <section className="backlinks" aria-label="Backlinks">
          <h3 className="section-label">Backlinks ({data.backlinks.length})</h3>
          {data.backlinks.length === 0 ? (
            <p className="muted">No other note links here.</p>
          ) : (
            <ul>
              {data.backlinks.map((b) => (
                <li key={b.rel}>
                  <button type="button" className="md-link" data-rel={b.rel} onClick={() => go(b.rel)}>{b.title}</button>
                  <span className="muted"> {b.rel}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </aside>
  );
}
