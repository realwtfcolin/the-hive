// V1.9.2: honey-coloured code with line numbers. File text is only ever a React text child, never markup.
import { useMemo } from 'react';
import { Redact, useFileState } from '../panes/Redact';
import { codeLines, tooBig, type Lang } from './highlight';
import './code.css';

export function CodeView({ text, lang, fileKey, testId }: { text: string; lang: Lang; fileKey: string; testId?: string }) {
  const { all, detect } = useFileState(fileKey);
  const plain = all || tooBig(text);
  const lines = useMemo(() => (plain ? [] : codeLines(text, lang, detect)), [plain, text, lang, detect]);
  if (plain) {
    return (
      <>
        {!all && <p className="muted">Too large to colour; shown as plain text.</p>}
        <pre className="md-pre code-view" data-testid={testId}><Redact text={text} fileKey={fileKey} /></pre>
      </>
    );
  }
  return (
    <pre className="md-pre code-view is-numbered" data-testid={testId} data-lang={lang} style={{ ['--digits' as string]: String(lines.length).length }}>
      <code>
        {lines.map((line, i) => (
          <span key={i} className="cl">
            {line.map((p, j) =>
              p.secret ? (
                <span key={j} className="sens" data-sensitive="hidden" title="Hidden: possible secret">{p.s}</span>
              ) : p.k === 'plain' ? (
                p.s
              ) : (
                <span key={j} className={`tk-${p.k}`}>{p.s}</span>
              ),
            )}
            {'\n'}
          </span>
        ))}
      </code>
    </pre>
  );
}
