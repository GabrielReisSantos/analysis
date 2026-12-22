import type { Span } from '../engines/binary'
import type { Analysis, Job } from '../workers/protocol'
export const groups = [
  ['Workspace', 'overview', 'samples', 'file', 'findings'],
  ['Casework', 'case', 'notebook', 'comparison', 'timeline', 'reports'],
  ['Analysis', 'strings', 'hex', 'entropy', 'structure', 'reverse', 'ioc', 'url', 'decoder'],
  ['Resources', 'learning', 'emulator', 'docs'],
  ['System', 'privacy', 'settings', 'about'],
] as const
export const titles = {
  samples: 'Sample Library',
  case: 'Investigation',
  comparison: 'Comparison',
  timeline: 'Timeline',
  reports: 'Reports',
  url: 'URL Intelligence',
  decoder: 'Decoder',
  overview: 'Overview',
  file: 'File Information',
  findings: 'Findings',
  notebook: 'Notebook',
  strings: 'Strings',
  hex: 'Hex Explorer',
  entropy: 'Entropy',
  structure: 'File Structure',
  reverse: 'Reverse Engineering',
  ioc: 'IOC Explorer',
  learning: 'Learning Lab',
  emulator: 'Educational Emulator',
  docs: 'Documentation',
  privacy: 'Security and Privacy',
  settings: 'Settings',
  about: 'About',
}
export type Page = keyof typeof titles
export function current(): Page {
  const key = location.hash.slice(1)
  return Object.hasOwn(titles, key) ? (key as Page) : 'overview'
}
export type Bookmark = import('../engines/case').Evidence
export type Workspace = {
  file: File
  data: Analysis
  findings: import('../engines/findings').Finding[]
  related?: Span
  follow: (to: Page, span: Span) => void
  selected: Span
  select: (s: Span) => void
  jump: (s: Span) => void
  run: (job: Job) => void
  bookmarks: Bookmark[]
  bookmark: (span: Span) => Bookmark | undefined
  save: (s: Span, label: string, note?: string) => void
  saveLink: (span: Span, label: string, observed: string) => void
  annotateFunction: (s: Span, name: string, note: string, observation: string) => void
  inspectUrl: (s: Span, value: string, reverse?: import('../engines/url').ReverseOrigin) => void
  decode: (s: Span, value?: string) => void
  review: (id: string) => void
  learning: boolean
  notice: (msg: string) => void
}
export const same = (a: Span, b: Span) => a.offset === b.offset && a.size === b.size
export const overlaps = (a: Span, b: Span) =>
  a.size > 0 && b.size > 0 && a.offset < b.offset + b.size && b.offset < a.offset + a.size
