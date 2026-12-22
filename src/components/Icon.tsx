const paths = {
  samples: 'M3 4h5v16H3z M9 4h4v16H9z M14 5l4-1 4 15-4 1z',
  emulator: 'M3 4h18v16H3z M9 8l6 4-6 4z',
  reverse: 'M3 5h18v14H3z M6 9l3 3-3 3 M12 15h5',
  url:'M10 14a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2 M14 10a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
  case: 'M3 7h18v13H3z M9 7V4h6v3 M3 12h18 M10 12v2h4v-2',
  comparison: 'M9 4H3v16h6 M15 4h6v16h-6 M8 10l-2 2 2 2 M16 10l2 2-2 2 M6 12h12',
  reports: 'M4 3h16v18H4z M8 7h8 M8 11h8 M8 15h5',
  timeline: 'M6 3v18 M3 6h6v4H3z M12 7h9 M12 10h6 M3 15h6v4H3z M12 16h9 M12 19h6',
  decoder: 'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18',
  findings: 'M5 22V3h8l2 3h6v10h-8l-2-3H5',
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  file: 'M6 2h8l5 5v15H5V2z M14 2v6h5 M9 12h6 M9 16h4',
  notebook: 'M5 3h15v18H5z M3 7h4 M3 12h4 M3 17h4 M11 7h5 M11 11h4',
  strings: 'M3 6V4h14v2 M10 4v16 M7 20h6 M15 10h6 M18 10v10 M16 20h4',
  hex: 'M8 3H4v18h4 M16 3h4v18h-4 M9 9l6 6 M15 9l-6 6',
  structure: 'M3 3h7v6H3z M14 15h7v6h-7z M6 9v9h8 M14 3h7v6h-7z M10 6h4',
  entropy: 'M2 12h4l3-9 5 18 3-9h5',
  ioc: 'M12 2v4 M12 18v4 M2 12h4 M18 12h4 M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  learning: 'M2 9l10-5 10 5-10 5z M6 11v6q6 5 12 0v-6 M22 9v7',
  docs: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  privacy: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8.5 11.5l2.5 2.5 4.5-5',
  settings:
    'M10 3l.5-1h3L15 5l2 .8 3-.2 1.5 3-2 2v3l2 2-1.5 3-3-.3-2 .9-1.5 2.8h-3L9 19l-2-.9-3 .3-1.5-3 2-2v-3l-2-2 1.5-3 3 .3L9 5z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  about: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M11 11h1v5h1 M12 7v.5',
  clear: 'M4 5h16 M9 5V2h6v3 M6 5l1 16h10l1-16 M10 10v6 M14 10v6',
  folder: 'M2 17V5q0-1 1-1h6l2 3h9v3 M2 19l3-9h17l-3 10H2z',
  sample: 'M9 3h6 M10 3v6l-7 11q0 1 1 1h16q1 0 1-1L14 9V3 M7 14h10',
  panel: 'M3 4h18v16H3z M9 4v16',
  arrow: 'M4 12h16 M14 6l6 6-6 6',
  right: 'M9 5l7 7-7 7',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  cpu: 'M5 5h14v14H5z M9 9h6v6H9z M9 2v3 M15 2v3 M9 19v3 M15 19v3 M2 9h3 M2 15h3 M19 9h3 M19 15h3',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  copy: 'M9 8h11v13H9z M5 16H3V3h11v2',
  check: 'M4 12l5 5L20 6',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  close: 'M5 5l14 14 M19 5 5 19',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
  terminal: 'M4 6l6 6-6 6 M13 18h7',
  mentor: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6',
}
export type SymbolName = keyof typeof paths
export function Icon({ name, size = 18 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
