import { limits } from '../security/policy'
import { bytesHex, type Span } from './binary'
export const methods = {
  'Base64 decode': 'Decode standard padded Base64 as UTF-8. For binary values use Base64 to hex.',
  'Base64 encode':
    'Encode text as UTF-8 bytes and represent groups of three bytes with four characters.',
  'Base64 to hex': 'Show the original bytes of standard Base64, including non-text data.',
  'Hex encode': 'Represent each UTF-8 byte as two hexadecimal digits.',
  'Hex decode': 'Read hexadecimal byte pairs as strict UTF-8 text.',
  'Hex to Base64': 'Encode original hex bytes without a text conversion.',
  'URL encode': 'Escape a single URL component using UTF-8 percent encoding.',
  'URL decode': 'Interpret percent escapes as UTF-8. Plus signs remain literal. No address is visited.',
  'UTF-8': 'Interpret hex bytes as UTF-8. Invalid or incomplete sequences are rejected.',
  'UTF-16LE': 'Read hex byte pairs as little-endian 16-bit code units, validating surrogate pairs.',
  'UTF-16BE': 'Read hex byte pairs as big-endian 16-bit code units, validating surrogate pairs.',
  Binary: 'Show the UTF-8 bytes of text in eight-bit binary groups.',
  Decimal: 'Show each UTF-8 byte of text as a decimal integer from 0 to 255.',
  ASCII: 'Interpret hexadecimal bytes in the 7-bit ASCII range. Control characters remain text.',
}
export type Method = keyof typeof methods
export type Origin = Span & { sha256: string; path: string }
export type Draft = {
  input: string
  output: string
  method: Method
  origin?: Origin
  history: { method: Method; time: string; source: string; length: number; result: number }[]
  done: boolean
  error: string
}
export function blank(): Draft {
  return { input: '', output: '', method: 'Base64 decode', done: false, history: [], error: '' }
}
function fromHex(s: string) {
  if (!/^(?:\s*[0-9a-f]{2})+\s*$/i.test(s))
    throw Error('Use complete hexadecimal byte pairs, with optional spaces.')
  return Uint8Array.from(s.match(/[a-f0-9]{2}/gi)!, (x) => parseInt(x, 16))
}
function b64(bytes: Uint8Array) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 4096)
    text += String.fromCharCode(...bytes.subarray(i, i + 4096))
  return btoa(text)
}
export function transform(method: Method, s: string) {
  if (!s.length || s.length > limits.decoder) throw Error('Enter 1 to 65,536 input characters.')
  if (/\p{Cs}/u.test(s)) throw Error('Input contains an incomplete surrogate pair.')
  const utf = () => new TextEncoder().encode(s)
  let result: string
  try {
    switch (method) {
      case 'URL encode':
        result = encodeURIComponent(s)
        break
      case 'URL decode':
        result = decodeURIComponent(s)
        break
      case 'Base64 encode':
        result = b64(utf())
        break
      case 'Hex to Base64':
        result = b64(fromHex(s))
        break
      case 'Base64 decode':
      case 'Base64 to hex': {
        const raw = s.replace(/\s/g, '')
        if (!raw || raw.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw))
          throw Error('Use standard padded Base64.')
        const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0))
        if (b64(bytes) !== raw) throw Error('Invalid Base64 padding bits.')
        result =
          method === 'Base64 to hex'
            ? bytesHex(bytes)
            : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
        break
      }
      case 'Hex encode':
        result = bytesHex(utf())
        break
      case 'Binary':
      case 'Decimal': {
        const bytes = utf()
        if (method === 'Binary' && bytes.length * 9 - 1 > limits.output)
          throw Error('Output exceeds the 262,144 character limit.')
        result = Array.from(bytes, (n) =>
          method === 'Binary' ? n.toString(2).padStart(8, '0') : String(n),
        ).join(' ')
        break
      }
      case 'ASCII': {
        const bytes = fromHex(s)
        if (bytes.some((n) => n > 127)) throw Error('ASCII bytes must be between 00 and 7F.')
        result = Array.from(bytes, (n) => String.fromCharCode(n)).join('')
        break
      }
      default:
        result = new TextDecoder(method === 'Hex decode' ? 'UTF-8' : method, {
          fatal: true,
          ignoreBOM: true,
        }).decode(fromHex(s))
    }
  } catch (e) {
    if (e instanceof URIError || e instanceof TypeError || e instanceof DOMException)
      throw Error('Invalid encoding or incomplete text. Check the input and byte order.', { cause: e })
    throw e
  }
  if (result.length > limits.output) throw Error('Output exceeds the 262,144 character limit.')
  return result
}
