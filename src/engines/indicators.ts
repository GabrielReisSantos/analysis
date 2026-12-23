import type { Span } from './binary'
import { limits } from '../security/policy'

export type Encoding = 'ASCII' | 'UTF-8' | 'UTF-16LE' | 'UTF-16BE'
export interface Evidence extends Span {
  value: string
  encoding: Encoding
  category: string
  length: number
  truncated: boolean
}
export interface Indicator extends Evidence {
  context: string
  count: number
  occurrences?: Span[]
}
export const defang = (s: string) =>
  s.replace(/^http/i, 'hxxp').replaceAll('.', '[.]').replaceAll('@', '[@]').replaceAll(':', '[:]')
const domain = /^(?:[\w-]{1,63}\.)+[a-z]{2,63}$/i
const ipv4 = (s: string) => {
  const a = s.split('.')
  return a.length === 4 && a.every((v) => /^\d{1,3}$/.test(v) && Number(v) <= 255)
}
function ipv6(s: string) {
  if (!s.includes(':') || s.includes(':::')) return false
  if (s.includes('.')) {
    const i = s.lastIndexOf(':') + 1
    if (!ipv4(s.slice(i))) return false
    s = s.slice(0, i) + '0:0'
  }
  const halves = s.split('::')
  const parts = halves.flatMap((v) => (v ? v.split(':') : []))
  return (
    (halves.length === 2 ? parts.length < 8 : halves.length === 1 && parts.length === 8) &&
    parts.every((p) => /^[\da-f]{1,4}$/i.test(p))
  )
}
function category(v: string) {
  if (/^(?:https?|ftp):\/\/.{1,}/i.test(v)) return 'URL'
  if (/^(?:HKEY_[A-Z_]+|HK(?:LM|CU|CR|U|CC))\\./i.test(v)) return 'Registry'
  if (/^(?:[a-z]:\\|\\\\)./i.test(v)) return 'Windows path'
  if (/^\/[\w.-]/.test(v)) return 'Linux path'
  if (/^[\da-f]+$/i.test(v) && [32, 40, 64, 96, 128].includes(v.length)) return 'Hash'
  if (ipv4(v)) return 'IPv4'
  if (ipv6(v)) return 'IPv6'
  const at = v.indexOf('@')
  if (at > 0 && domain.test(v.slice(at + 1))) return 'Email'
  if (/\.(?:dll|exe|sys|pdf|txt|docx?|png|jpg|gif|zip|json|dat|bin|so|ini|log)$/i.test(v))
    return 'File reference'
  if (domain.test(v)) return 'Domain'
}
const encoder = new TextEncoder()
export function indicators(retainOccurrences = false) {
  const found = new Map<string, Indicator>()
  let partial = false,
    occurrenceCount = 0
  function scan(row: Evidence) {
    const lengthOf = (s: string) =>
      row.encoding.startsWith('UTF-16')
        ? s.length * 2
        : row.encoding === 'ASCII'
          ? s.length
          : encoder.encode(s).length
    for (const m of row.value.matchAll(
      /(?:https?|ftp):\/\/[^\s,;"\x27<>(){}|]+|[^\s,;"'<>()=[\]{}|]+/giu,
    )) {
      if (row.truncated && m.index + m[0].length === row.value.length) continue
      let start = m.index
      let end = m[0].length
      while (end && '.!?'.includes(m[0][end - 1])) end--
      let value = m[0].slice(0, end)
      let kind = category(value)
      if (!kind && value.includes(':')) {
        const rhs = value.slice(value.indexOf(':') + 1)
        if (category(rhs)) {
          start += value.indexOf(':') + 1
          value = rhs
          kind = category(value)
        } else if (/:\d+$/.test(value)) {
          value = value.slice(0, value.lastIndexOf(':'))
          kind = category(value)
        }
      }
      if (!kind) continue
      if (row.category === 'Plain text') row.category = kind
      if (kind === 'File reference') continue
      const key = row.encoding + '\0' + value
      const span = { offset: row.offset + lengthOf(row.value.slice(0, start)), size: lengthOf(value) }
      const previous = found.get(key)
      if (previous) {
        previous.count++
        if (retainOccurrences) {
          if (occurrenceCount < limits.indicators) {
            previous.occurrences!.push(span)
            occurrenceCount++
          } else partial = true
        }
        continue
      }
      if (found.size >= limits.indicators) {
        partial = true
        continue
      }
      if (retainOccurrences && occurrenceCount >= limits.indicators) {
        partial = true
        continue
      }
      if (retainOccurrences) occurrenceCount++
      found.set(key, {
        value,
        category: kind,
        encoding: row.encoding,
        count: 1,
        context: row.value,
        ...span,
        ...(retainOccurrences ? { occurrences: [span] } : {}),
        length: Array.from(value).length,
        truncated: false,
      })
    }
  }
  return { scan, results: () => ({ indicators: [...found.values()], indicatorLimit: partial }) }
}
