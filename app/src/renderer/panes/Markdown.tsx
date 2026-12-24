// Renders md.ts nodes as React elements. Only elements built here reach the DOM; note text is always escaped by React.
import { Fragment } from 'react';
import { CodeView } from '../code/CodeView';
import { langForFence } from '../code/highlight';
import { parseBlocks, type Block, type Inline } from './md';
import { Redact } from './Redact';

export interface MdProps {
  body: string;
  linkMap: Record<string, string>;
  fromRel: string;
  onOpen: (rel: string) => void;
}

function resolve(target: string, map: Record<string, string>, fromRel: string): string | null {
  const t = target.replace(/\\/g, '/').replace(/\.(md|markdown)$/i, '').toLowerCase();
  const dir = fromRel.includes('/') ? fromRel.slice(0, fromRel.lastIndexOf('/') + 1) : '';
  const rel = (dir + t).split('/').reduce<string[]>((acc, seg) => {
    if (seg === '..') acc.pop();
    else if (seg && seg !== '.') acc.push(seg);
    return acc;
  }, []).join('/');
  return map[t] ?? map[rel] ?? map[t.slice(t.lastIndexOf('/') + 1)] ?? null;
}

function Inlines({ xs, p }: { xs: Inline[]; p: MdProps }) {
  return (
    <>
      {xs.map((x, i) => {
        switch (x.t) {
          case 'text':
            return <Fragment key={i}><Redact text={x.v} fileKey={p.fromRel} /></Fragment>;
          case 'code':
            return <code key={i} className="md-code"><Redact text={x.v} fileKey={p.fromRel} /></code>;
          case 'b':
            return <strong key={i}><Inlines xs={x.c} p={p} /></strong>;
          case 'i':
            return <em key={i}><Inlines xs={x.c} p={p} /></em>;
          case 'ext':
            // Never an <a>: the app is local-only and must not navigate. The address is shown on hover.
            return <span key={i} className="md-ext" title={undefined}><Inlines xs={x.c} p={p} /></span>;
          case 'note': {
            const rel = resolve(x.target, p.linkMap, p.fromRel);
            return rel ? (
              <button key={i} type="button" className="md-link" data-rel={rel} onClick={() => p.onOpen(rel)}>{x.label}</button>
            ) : (
              <span key={i} className="md-link is-missing" title="No note with this name in this project">{x.label}</span>
            );
          }
        }
      })}
    </>
  );
}

function Blocks({ bs, p }: { bs: Block[]; p: MdProps }) {
  return (
    <>
      {bs.map((b, i) => {
        switch (b.t) {
          case 'h': {
            const H = `h${Math.min(6, b.level + 1)}` as 'h2';
            return <H key={i} className="md-h"><Inlines xs={b.c} p={p} /></H>;
          }
          case 'p':
            return <p key={i}><Inlines xs={b.c} p={p} /></p>;
          case 'list': {
            const L = b.ordered ? 'ol' : 'ul';
            return <L key={i}>{b.items.map((it, j) => <li key={j}><Inlines xs={it} p={p} /></li>)}</L>;
          }
          case 'quote':
            return <blockquote key={i}><Blocks bs={b.c} p={p} /></blockquote>;
          case 'code': {
            const lang = langForFence(b.lang);
            return lang ? <CodeView key={i} text={b.v} lang={lang} fileKey={p.fromRel} /> : <pre key={i} className="md-pre"><code><Redact text={b.v} fileKey={p.fromRel} /></code></pre>;
          }
          case 'hr':
            return <hr key={i} />;
        }
      })}
    </>
  );
}

export function Markdown(p: MdProps) {
  return (
    <div className="md" data-testid="md">
      <Blocks bs={parseBlocks(p.body)} p={p} />
    </div>
  );
}
