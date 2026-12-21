import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Markdown } from '../../src/renderer/panes/Markdown';
import { Redact, SensitiveProvider } from '../../src/renderer/panes/Redact';
import { findSensitive, isSensitivePath, segments } from '../../src/renderer/panes/sensitive';

// Known fake secrets (none are real).
const SECRETS = [
  'AKIAIOSFODNN7EXAMPLE',
  'ghp_abcdefghijklmnopqrstuvwxyz0123456789',
  'sk-proj-abcdefghijklmnopqrstuvwx',
  'xoxb-1234567890-abcdefghij',
  'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r',
  'hunter2secretpw',
  'Zx9Qw3Rt7Yu1Io5Pa8Sd2Fg4Hj6Kl0Xc',
  'S3cr3tDbPassw0rd',
  '0123456789abcdef0123456789abcdef01234567',
];
const FIXTURE = [
  `AWS key: ${SECRETS[0]}`,
  `token ${SECRETS[1]} was pasted`,
  `OPENAI_API_KEY=${SECRETS[2]}`,
  `slack ${SECRETS[3]}`,
  `Authorization: Bearer ${SECRETS[4]}`,
  `password: ${SECRETS[5]}`,
  `client_secret = "${SECRETS[6]}"`,
  `postgres://app:${SECRETS[7]}@db.local/prod`,
  `commit ${SECRETS[8]}`,
].join('\n');
const html = (el: ReturnType<typeof h>): string => renderToStaticMarkup(h(SensitiveProvider, null, el));

describe('sensitive detector', () => {
  it('finds every known secret', () => {
    const hit = segments(FIXTURE).filter((s) => s.secret).map((s) => s.text);
    for (const s of SECRETS) expect(hit.some((t) => t.includes(s)), s).toBe(true);
  });

  it('leaves ordinary text alone', () => {
    const plain = 'The password policy is in the handbook. Set token: none. See [[Home]] and C:/Users/me/Documents/Projects/Some/Long-Folder-Name/file.md for more.';
    expect(findSensitive(plain)).toEqual([]);
  });

  it('flags sensitive file names', () => {
    for (const p of ['.env', 'a/.env.local', 'k/id_rsa', 'x/server.pem', 'secrets.json']) expect(isSensitivePath(p), p).toBe(true);
    for (const p of ['notes/Home.md', 'src/env.d.ts', 'a/keyboard.md']) expect(isSensitivePath(p), p).toBe(false);
  });
});

describe('secrets are absent from the DOM text', () => {
  it('Redact (raw view, search results, diffs, snapshots, graph labels use it)', () => {
    const out = html(h(Redact, { text: FIXTURE, fileKey: 'notes/a.md' }));
    for (const s of SECRETS) expect(out.includes(s), s).toBe(false);
    expect(out).toContain('data-sensitive="hidden"');
  });

  it('rendered markdown, inline code and code blocks', () => {
    const body = `Key is \`${SECRETS[0]}\` and token ${SECRETS[1]}\n\n\`\`\`\n${FIXTURE}\n\`\`\`\n\npassword: ${SECRETS[5]}`;
    const out = html(h(Markdown, { body, linkMap: {}, fromRel: 'notes/a.md', onOpen: () => {} }));
    for (const s of SECRETS) expect(out.includes(s), s).toBe(false);
  });

  it('a whole sensitive file name hides all of its text', () => {
    const out = html(h(Redact, { text: 'just a plain line', fileKey: 'cfg/.env' }));
    expect(out.includes('plain line')).toBe(false);
  });
});

// Measures how often the detector fires on real notes (the project's own notes folder). Printed for the report.
describe('false-positive rate on real notes', () => {
  it('reports the rate', () => {
    const files: string[] = [];
    const walk = (d: string): void => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (n === 'node_modules' || n.startsWith('.')) continue;
        if (statSync(p).isDirectory()) walk(p);
        else if (n.endsWith('.md')) files.push(p);
      }
    };
    try {
      walk(join(process.cwd(), '..', 'notes'));
      walk(join(process.cwd(), '..'));
    } catch {
      /* folder missing: nothing to measure */
    }
    const uniq = [...new Set(files)].filter((f) => !f.includes(`${join('app')}`));
    let flagged = 0;
    const examples: string[] = [];
    for (const f of uniq) {
      const text = readFileSync(f, 'utf8');
      const r = findSensitive(text);
      if (r.length) {
        flagged++;
        if (examples.length < 8) examples.push(`${f.slice(-40)}: ${text.slice(r[0][0], Math.min(r[0][1], r[0][0] + 24))}`);
      }
    }
    console.log(`FALSE-POSITIVE CHECK: ${flagged} of ${uniq.length} real notes had at least one blurred span`, examples);
    expect(uniq.length).toBeGreaterThanOrEqual(0);
  });
});
