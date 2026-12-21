import type { Span } from '../engines/binary'
import type { Analysis, Job } from '../workers/protocol'
export const groups = [
  ['Workspace', 'overview', 'file', 'notebook'],
  ['Analysis', 'strings', 'hex', 'entropy', 'structure', 'ioc'],
  ['Resources', 'learning', 'docs'],
  ['System', 'privacy', 'settings', 'about'],
] as const
export const titles = {
  overview: 'Overview',
  file: 'File Information',
  notebook: 'Notebook',
  strings: 'Strings',
  hex: 'Hex Explorer',
  entropy: 'Entropy',
  structure: 'File Structure',
  ioc: 'IOC Explorer',
  learning: 'Learning Lab',
  docs: 'Documentation',
  privacy: 'Privacy Dashboard',
  settings: 'Settings',
  about: 'About',
}
export type Page = keyof typeof titles
export function current(): Page {
  const key = location.hash.slice(1)
  return Object.hasOwn(titles, key) ? (key as Page) : 'overview'
}
export type Bookmark = Span & { label: string; note: string }
export type Workspace = {
  file: File
  data: Analysis
  selected: Span
  select: (s: Span) => void
  jump: (s: Span) => void
  run: (job: Job) => void
  bookmarks: Bookmark[]
  save: (s: Span, label: string, note?: string) => void
  remove: (s: Span) => void
  learning: boolean
  notice: (msg: string) => void
}
export const same = (a: Span, b: Span) => a.offset === b.offset && a.size === b.size
