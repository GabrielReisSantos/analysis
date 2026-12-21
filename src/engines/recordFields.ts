type RecordObject = Record<string, unknown>
export const object = (x: unknown): x is RecordObject =>
  !!x && typeof x === 'object' && !Array.isArray(x)
export function text(x: unknown, max = 256) {
  if (typeof x !== 'string' || x.length > max || /[\p{Cc}\p{Cf}]/u.test(x)) return ''
  return x.trim()
}
export function date(value: unknown) {
  if (value === undefined || value === null || value === '') return ''
  const s = text(value, 48)
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/i.test(s) ||
    !Number.isFinite(Date.parse(s)) ||
    new Date(s.slice(0, 10) + 'T00:00:00Z').toISOString().slice(0, 10) !== s.slice(0, 10)
  )
    throw Error('Invalid event date. Use ISO timestamps with a timezone.')
  return new Date(s).toISOString()
}
export function domain(x: unknown) {
  const name = text(x).toLowerCase().replace(/\.$/, '')
  if (!name || !/^[\p{Letter}\p{Mark}\p{Number}.-]+$/u.test(name)) return ''
  try {
    return new URL('https://' + name).hostname
  } catch {
    return ''
  }
}
export function list(x: unknown, max = 100) {
  if (x === undefined) return []
  if (!Array.isArray(x) || x.length > max) throw Error('Unsupported or oversized record collection.')
  return x as unknown[]
}
