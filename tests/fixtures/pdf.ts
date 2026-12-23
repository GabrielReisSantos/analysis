/** Original inert PDF structures. No source text is executed or rendered. */
const enc = new TextEncoder()
export const pdfBytes = (text: string) => enc.encode(text)
export function joinPdf(parts: (string | Uint8Array)[]) {
  const chunks = parts.map((p) => (typeof p === 'string' ? pdfBytes(p) : p))
  const result = new Uint8Array(chunks.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const chunk of chunks) {
    result.set(chunk, at)
    at += chunk.length
  }
  return result
}
export function pdfStream(data: string | Uint8Array, fields = '') {
  const bytes = typeof data === 'string' ? pdfBytes(data) : data
  return joinPdf(['<< /Length ' + bytes.length + ' ' + fields + ' >>\nstream\n', bytes, '\nendstream'])
}
export function pdfFile(objects: (string | Uint8Array)[], trailer = '') {
  const parts: (string | Uint8Array)[] = ['%PDF-1.7\n'],
    offsets = [0]
  let length = 9
  for (let i = 0; i < objects.length; i++) {
    offsets.push(length)
    const part = joinPdf([i + 1 + ' 0 obj\n', objects[i], '\nendobj\n'])
    parts.push(part)
    length += part.length
  }
  parts.push(
    'xref\n0 ' +
      (objects.length + 1) +
      '\n0000000000 65535 f \n' +
      offsets
        .slice(1)
        .map((n) => String(n).padStart(10, '0') + ' 00000 n \n')
        .join('') +
      'trailer\n<< /Size ' +
      (objects.length + 1) +
      ' /Root 1 0 R ' +
      trailer +
      ' >>\nstartxref\n' +
      length +
      '\n%%EOF\n',
  )
  return joinPdf(parts)
}
export function compressedPdf(wrongIndex = false) {
  const embedded = '<< /Type /Catalog /Pages 2 0 R >>',
    header = '1 0 '
  const parts = [
    pdfBytes('%PDF-1.7\n'),
    joinPdf(['2 0 obj\n<< /Type /Pages /Count 0 /Kids [] >>\nendobj\n']),
    joinPdf([
      '3 0 obj\n',
      pdfStream(header + embedded, '/Type /ObjStm /N 1 /First ' + header.length),
      '\nendobj\n',
    ]),
  ]
  const xrefAt = parts.reduce((n, p) => n + p.length, 0)
  const rows = new Uint8Array(5 * 7)
  function row(id: number, type: number, offset: number, index: number) {
    const at = id * 7
    rows[at] = type
    new DataView(rows.buffer).setUint32(at + 1, offset)
    new DataView(rows.buffer).setUint16(at + 5, index)
  }
  row(0, 0, 0, 65535)
  row(1, 2, 3, wrongIndex ? 1 : 0)
  row(2, 1, parts[0].length, 0)
  row(3, 1, parts[0].length + parts[1].length, 0)
  row(4, 1, xrefAt, 0)
  return joinPdf([
    ...parts,
    '4 0 obj\n',
    pdfStream(rows, '/Type /XRef /Size 5 /Root 1 0 R /W [1 4 2]'),
    '\nendobj\nstartxref\n' + xrefAt + '\n%%EOF\n',
  ])
}
