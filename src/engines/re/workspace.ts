export const views = [
  'Overview',
  'Disassembly',
  'Hex',
  'Functions',
  'Cross-References',
  'Control Flow',
  'Call Graph',
  'Pseudocode',
  'Analysis Mentor',
  'Guided Mode',
] as const
export type View = (typeof views)[number]
export type LocationTab = { offset: number; view: View; label: string }
export const tabLimit = 8
export function pinLocation(tabs: readonly LocationTab[], next: LocationTab): LocationTab[] {
  if (!Number.isSafeInteger(next.offset) || next.offset < 0 || !views.includes(next.view))
    throw new RangeError('Invalid location')
  if (tabs.some((t) => t.offset === next.offset && t.view === next.view)) return [...tabs]
  return [...tabs.slice(-(tabLimit - 1)), { ...next, label: next.label.slice(0, 80) }]
}
export type Panel = 'left' | 'right' | 'bottom'
export const panelBounds = { left: [180, 400], right: [220, 500], bottom: [120, 400] } as const
export function panelSize(panel: Panel, value: number) {
  const [min, max] = panelBounds[panel]
  return Math.max(min, Math.min(max, Number.isFinite(value) ? Math.round(value / 20) * 20 : min))
}
