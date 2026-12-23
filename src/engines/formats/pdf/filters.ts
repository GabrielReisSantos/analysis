import { FormatBudget, FormatLimitError } from '../budget'
import type { Transformation } from '../model'
import { whitespace } from './syntax'

export type PdfFilter = {
  name: string
  predictor?: number
  columns?: number
  colors?: number
  bits?: number
}
export class PdfFilterError extends Error {
  constructor(
    readonly code: 'invalid' | 'unsupported',
    message: string,
  ) {
    super(message)
  }
}
const aliases: Record<string, string> = {
  Fl: 'FlateDecode',
  AHx: 'ASCIIHexDecode',
  A85: 'ASCII85Decode',
  RL: 'RunLengthDecode',
}
const hexDigit = (c: number) =>
  c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1

function output(input: Uint8Array, budget: FormatBudget) {
  const buffer = new Uint8Array(budget.limits.streamBytes)
  let length = 0
  return {
    put(value: number) {
      budget.stream(input.length, length + 1)
      buffer[length++] = value
    },
    finish() {
      return buffer.slice(0, length)
    },
  }
}
function trailing(input: Uint8Array, position: number) {
  for (let i = position; i < input.length; i++)
    if (!whitespace(input[i]))
      throw new PdfFilterError('invalid', 'Unexpected bytes after filter end marker')
}
function asciiHex(input: Uint8Array, budget: FormatBudget) {
  const out = output(input, budget)
  let high = -1
  for (let i = 0; i < input.length; i++) {
    if ((i & 1023) === 0) budget.check()
    const b = input[i]
    if (whitespace(b)) continue
    if (b === 62) {
      if (high >= 0) out.put(high * 16)
      trailing(input, i + 1)
      return out.finish()
    }
    const n = hexDigit(b)
    if (n < 0) throw new PdfFilterError('invalid', 'Invalid ASCIIHex byte')
    if (high < 0) high = n
    else {
      out.put(high * 16 + n)
      high = -1
    }
  }
  throw new PdfFilterError('invalid', 'Missing ASCIIHex end marker')
}
function ascii85(input: Uint8Array, budget: FormatBudget) {
  const out = output(input, budget)
  const group: number[] = []
  const emit = (count: number) => {
    let value = 0
    for (const digit of group) value = value * 85 + digit
    if (value > 0xffffffff) throw new PdfFilterError('invalid', 'Impossible ASCII85 group')
    for (let i = 0; i < count; i++) out.put((value >>> (24 - i * 8)) & 255)
    group.length = 0
  }
  for (let i = 0; i < input.length; i++) {
    if ((i & 1023) === 0) budget.check()
    const b = input[i]
    if (whitespace(b)) continue
    if (b === 126 && input[i + 1] === 62) {
      if (group.length === 1) throw new PdfFilterError('invalid', 'Incomplete ASCII85 group')
      if (group.length) {
        const count = group.length - 1
        while (group.length < 5) group.push(84)
        emit(count)
      }
      trailing(input, i + 2)
      return out.finish()
    }
    if (b === 122) {
      if (group.length) throw new PdfFilterError('invalid', 'ASCII85 zero shorthand inside a group')
      for (let n = 0; n < 4; n++) out.put(0)
      continue
    }
    if (b < 33 || b > 117) throw new PdfFilterError('invalid', 'Invalid ASCII85 byte')
    group.push(b - 33)
    if (group.length === 5) emit(4)
  }
  throw new PdfFilterError('invalid', 'Missing ASCII85 end marker')
}
function runLength(input: Uint8Array, budget: FormatBudget) {
  const out = output(input, budget)
  for (let i = 0; i < input.length;) {
    budget.check()
    const n = input[i++]
    if (n === 128) {
      trailing(input, i)
      return out.finish()
    }
    if (n < 128) {
      if (n + 1 > input.length - i) throw new PdfFilterError('invalid', 'Truncated RunLength literal')
      for (let k = 0; k <= n; k++) out.put(input[i++])
    } else {
      if (i >= input.length) throw new PdfFilterError('invalid', 'Truncated RunLength repeat')
      const b = input[i++]
      for (let k = 0; k < 257 - n; k++) out.put(b)
    }
  }
  throw new PdfFilterError('invalid', 'Missing RunLength end marker')
}
async function flate(input: Uint8Array, budget: FormatBudget) {
  if (typeof DecompressionStream === 'undefined')
    throw new PdfFilterError('unsupported', 'Native Flate decoder is unavailable')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.max(1, budget.remainingMilliseconds()))
  const abort = () => controller.abort()
  budget.abortSignal?.addEventListener('abort', abort, { once: true })
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  try {
    budget.check()
    reader = new Blob([new Uint8Array(input)])
      .stream()
      .pipeThrough(new DecompressionStream('deflate'), { signal: controller.signal })
      .getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
      budget.check()
      const { value, done } = await reader.read()
      if (done) break
      size += value.length
      budget.stream(input.length, size)
      chunks.push(value)
    }
    budget.check()
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.length
    }
    return bytes
  } catch (error) {
    budget.check()
    if (controller.signal.aborted) throw new FormatLimitError('milliseconds')
    if (error instanceof FormatLimitError) throw error
    throw new PdfFilterError('invalid', 'Invalid or incomplete Flate stream')
  } finally {
    clearTimeout(timer)
    budget.abortSignal?.removeEventListener('abort', abort)
    if (reader) {
      await reader.cancel().catch(() => undefined)
      reader.releaseLock()
    }
    controller.abort()
  }
}

// PNG row predictors are restricted to bounded 8-bit components; other modes remain explicit gaps.
function predictor(input: Uint8Array, filter: PdfFilter, budget: FormatBudget) {
  const type = filter.predictor ?? 1
  if (type === 1) return input
  const colors = filter.colors ?? 1,
    columns = filter.columns ?? 1,
    bits = filter.bits ?? 8
  if (
    ![10, 11, 12, 13, 14, 15].includes(type) ||
    bits !== 8 ||
    !Number.isInteger(colors) ||
    colors < 1 ||
    colors > 4 ||
    !Number.isInteger(columns) ||
    columns < 1 ||
    columns > 65536
  )
    throw new PdfFilterError('unsupported', 'Unsupported Flate predictor parameters')
  const width = colors * columns,
    stride = width + 1
  if (input.length % stride) throw new PdfFilterError('invalid', 'Incomplete PNG predictor row')
  const rows = input.length / stride,
    out = new Uint8Array(rows * width)
  const paeth = (a: number, b: number, c: number) => {
    const p = a + b - c,
      pa = Math.abs(p - a),
      pb = Math.abs(p - b),
      pc = Math.abs(p - c)
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
  }
  for (let row = 0; row < rows; row++) {
    budget.check()
    const method = input[row * stride]
    if (method > 4 || (type !== 15 && method !== type - 10))
      throw new PdfFilterError('invalid', 'Unexpected PNG predictor method')
    for (let x = 0; x < width; x++) {
      const pos = row * width + x,
        a = x >= colors ? out[pos - colors] : 0,
        b = row ? out[pos - width] : 0,
        c = row && x >= colors ? out[pos - width - colors] : 0
      const prediction =
        method === 0
          ? 0
          : method === 1
            ? a
            : method === 2
              ? b
              : method === 3
                ? Math.floor((a + b) / 2)
                : paeth(a, b, c)
      out[pos] = (input[row * stride + 1 + x] + prediction) & 255
    }
  }
  return out
}

export async function decodePdfFilters(input: Uint8Array, filters: PdfFilter[], budget: FormatBudget) {
  budget.check()
  if (input.length > budget.limits.streamBytes) throw new FormatLimitError('streamBytes')
  if (filters.length > 4)
    throw new PdfFilterError('unsupported', 'More than four PDF filters are unsupported')
  let bytes = input
  const transformations: Transformation[] = []
  for (const filter of filters) {
    const name =
        (Object.hasOwn(aliases, filter.name) ? aliases[filter.name] : undefined) ?? filter.name,
      before = bytes.length
    if (name !== 'FlateDecode' && (filter.predictor ?? 1) !== 1)
      throw new PdfFilterError('unsupported', 'Predictor attached to a non-Flate filter')
    switch (name) {
      case 'FlateDecode':
        bytes = await flate(bytes, budget)
        break
      case 'ASCIIHexDecode':
        bytes = asciiHex(bytes, budget)
        break
      case 'ASCII85Decode':
        bytes = ascii85(bytes, budget)
        break
      case 'RunLengthDecode':
        bytes = runLength(bytes, budget)
        break
      default:
        throw new PdfFilterError('unsupported', 'Unsupported PDF stream filter')
    }
    budget.stream(input.length, bytes.length)
    budget.charge('extractedBytes', bytes.length)
    transformations.push({ method: name, inputBytes: before, outputBytes: bytes.length })
    if (name === 'FlateDecode' && (filter.predictor ?? 1) !== 1) {
      const n = bytes.length
      bytes = predictor(bytes, filter, budget)
      budget.stream(input.length, bytes.length)
      budget.charge('extractedBytes', bytes.length)
      transformations.push({
        method: 'PNG predictor ' + filter.predictor,
        inputBytes: n,
        outputBytes: bytes.length,
      })
    }
  }
  return { bytes, transformations }
}
