// The Hive line icon set: 24px grid, 1.6 stroke, round joins, hex-based where it makes sense.
import type { ReactNode, SVGProps } from 'react';

export type IconName =
  | 'hive' | 'folder' | 'folder-open' | 'file' | 'note' | 'memory' | 'index' | 'settings' | 'skill'
  | 'agent' | 'claude-md' | 'collapsed' | 'link' | 'chevron' | 'search' | 'clock' | 'eye' | 'graph' | 'layers' | 'cell' | 'fit' | 'plus' | 'minus'
  | 'sound-on' | 'sound-off' | 'refresh' | 'expand' | 'shrink' | 'snap' | 'pencil';

const P: Record<IconName, ReactNode> = {
  fit: <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15M12 8.2l3.3 1.9v3.8L12 15.8l-3.3-1.9v-3.8Z" />,
  snap: (
    <>
      <path d="M3.5 8V3.5H8M16 3.5h4.5V8M20.5 16v4.5H16M8 20.5H3.5V16" />
      <path d="M12 8.6 15 10.3v3.4L12 15.4 9 13.7v-3.4Z" fill="currentColor" />
    </>
  ),
  pencil: <path d="M4 20l1.2-4.6L16 4.6l3.4 3.4L8.6 18.8ZM13.6 7l3.4 3.4" />,
  'sound-on': <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5ZM15.5 9a4.2 4.2 0 0 1 0 6M18 6.3a8 8 0 0 1 0 11.4" />,
  'sound-off': <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5ZM16 9.5l5 5M21 9.5l-5 5" />,
  refresh: <path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9M18.6 3.2v4h-4M5.4 20.8v-4h4" />,
  expand: <path d="M14.5 4H20v5.5M20 4l-6.5 6.5M9.5 20H4v-5.5M4 20l6.5-6.5" />,
  shrink: <path d="M19 10.5h-5.5V5M13.5 10.5 20 4M5 13.5h5.5V19M10.5 13.5 4 20" />,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  minus: <path d="M5.5 12h13" />,
  cell: <path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z" />,
  hive: (
    <>
      <path d="M12 2.5 16.3 5v5L12 12.5 7.7 10V5Z" />
      <path d="M7.7 10 12 12.5V17.5L7.7 20 3.4 17.5v-5Z" />
      <path d="M16.3 10 20.6 12.5v5L16.3 20 12 17.5v-5Z" />
    </>
  ),
  folder: <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" />,
  'folder-open': (
    <>
      <path d="M3.5 17.5v-10a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v1" />
      <path d="M3.5 17.5 6 11.2a1.5 1.5 0 0 1 1.4-1h12.4a1 1 0 0 1 .9 1.4l-2.3 5.7a2 2 0 0 1-1.9 1.2H5.5a2 2 0 0 1-2-2" />
    </>
  ),
  file: (
    <>
      <path d="M6.5 3.5h7l4 4v11a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" />
      <path d="M13.5 3.5v4h4" />
    </>
  ),
  note: (
    <>
      <path d="M6.5 3.5h7l4 4v11a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" />
      <path d="M8.5 12h7M8.5 15.5h5" />
    </>
  ),
  memory: (
    <>
      <path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z" />
      <path d="M12 8.5v3.5l3 1.8" />
    </>
  ),
  index: (
    <>
      <path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z" />
      <path d="M9 9.5h6M9 12h6M9 14.5h4" />
    </>
  ),
  settings: (
    <>
      <path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  skill: <path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4l-5.3 3 1.2-6-4.5-4.1 6-.7Z" />,
  agent: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),
  'claude-md': (
    <>
      <path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z" />
      <path d="M12 7.5v9M8.1 9.8l7.8 4.4M8.1 14.2l7.8-4.4" />
    </>
  ),
  collapsed: (
    <>
      <path d="M4 7h16v12H4Z" />
      <path d="M6 4.5h12M8.5 12.5h7" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  chevron: <path d="m9.5 6.5 5.5 5.5-5.5 5.5" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  graph: (
    <>
      <circle cx="6" cy="7" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <circle cx="12" cy="17.5" r="2.2" />
      <path d="M8.1 7.6 15.8 6.4M7.2 8.9l3.7 6.7M16.9 7.9l-3.8 7.7" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8Z" />
      <path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5" />
    </>
  ),
};

export function Icon({ name, size = 16, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {P[name]}
    </svg>
  );
}
