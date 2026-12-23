import { describe, it, expect } from 'vitest'
import {
  panelBounds,
  panelSize,
  pinLocation,
  tabLimit,
  type LocationTab,
  type Panel,
} from '../../src/engines/re/workspace'

describe('bounded volatile workspace state', () => {
  it('pins unique instruction/view locations without mutating earlier state and evicts the oldest at the cap', () => {
    let tabs: LocationTab[] = []
    for (let i = 0; i < tabLimit + 4; i++)
      tabs = pinLocation(tabs, { offset: i, view: 'Disassembly', label: 'Location ' + i })
    expect(tabs.map((t) => t.offset)).toEqual([4, 5, 6, 7, 8, 9, 10, 11])
    const same = pinLocation(tabs, tabs[0])
    expect(same).toEqual(tabs)
    expect(same).not.toBe(tabs)
    const other = pinLocation(tabs, { offset: 11, view: 'Hex', label: 'x'.repeat(500) })
    expect(other).toHaveLength(tabLimit)
    expect(other.at(-1)?.label).toHaveLength(80)
    expect(tabs[0].offset).toBe(4)
    for (const offset of [-1, NaN, 1.5, Number.MAX_SAFE_INTEGER + 1])
      expect(() => pinLocation(tabs, { offset, view: 'Disassembly', label: 'invalid' })).toThrow(
        RangeError,
      )
  })
  it.each(Object.keys(panelBounds) as Panel[])(
    'bounds %s resizing for pointers, keys and malformed numbers',
    (panel) => {
      const [min, max] = panelBounds[panel]
      expect(panelSize(panel, -10000)).toBe(min)
      expect(panelSize(panel, 10000)).toBe(max)
      expect(panelSize(panel, NaN)).toBe(min)
      expect(panelSize(panel, Infinity)).toBe(min)
      for (let n = min; n <= max; n += 20) expect(panelSize(panel, n + 4)).toBe(n)
    },
  )
})
