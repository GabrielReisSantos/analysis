import { Reader, bytesHex } from './binary'
import { limits } from '../security/policy'
export function identify(bytes: Uint8Array, name: string) {
  const r = new Reader(bytes),
    n = bytes.length
  const extension = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''
  const signature = bytesHex(bytes.subarray(0, 16))
  const result = (
    format: string,
    exts: string,
    confidence = 'Signature',
    arch = 'Unknown',
    endian = 'Unknown',
    warning = '',
  ) => ({
    format,
    extension,
    signature,
    confidence,
    arch,
    endian,
    warning,
    mismatch: extension && exts ? !exts.split(' ').includes(extension) : null,
  })
  const unknown = (warning = '') =>
    result('Unknown binary', '', 'Undetermined', 'Unknown', 'Unknown', warning)
  const magic = (s: string, p = 0) => r.matches(p, ...Array.from(s, (c) => c.charCodeAt(0)))
  if (!n) return unknown('Empty file')
  if (magic('MZ')) {
    const p = n >= 64 ? r.read(60, 4) : 0
    if (p < 64 || !r.has(p, 24) || !magic('PE\0\0', p))
      return unknown('DOS signature without a complete PE/COFF header')
    const machine: Record<number, string> = { 332: 'x86', 34404: 'x86-64', 43620: 'ARM64', 452: 'ARM' }
    const size = r.read(p + 20, 2)
    return result(
      'Windows PE',
      'exe dll sys ocx scr cpl efi drv',
      'Header',
      machine[r.read(p + 4, 2)] ?? 'Unknown',
      'Little',
      !r.has(p + 24, size) || size < 2 || ![267, 523].includes(r.read(p + 24, 2))
        ? 'Missing or unsupported optional header'
        : '',
    )
  }
  if (magic('\x7fELF')) {
    const cls = bytes[4],
      le = bytes[5] === 1
    if (
      ![1, 2].includes(cls) ||
      ![1, 2].includes(bytes[5]) ||
      bytes[6] !== 1 ||
      n < (cls === 1 ? 52 : 64)
    )
      return unknown('Invalid or truncated ELF header')
    const machines: Record<number, string> = {
      3: 'x86',
      62: 'x86-64',
      40: 'ARM',
      183: 'ARM64',
      243: 'RISC-V',
      8: 'MIPS',
    }
    return result(
      'ELF',
      'elf so o axf out',
      'Header',
      (machines[r.read(18, 2, le)] ?? 'Unknown') + ' / ' + (cls === 1 ? 32 : 64) + ' bit',
      le ? 'Little' : 'Big',
    )
  }
  for (const le of [true, false]) {
    if (n < 4) break
    const m = r.read(0, 4, le)
    if (m === 0xfeedface || m === 0xfeedfacf) {
      if (n < (m === 0xfeedface ? 28 : 32)) return unknown('Truncated Mach-O header')
      const cpus: Record<number, string> = {
        7: 'x86',
        16777223: 'x86-64',
        12: 'ARM',
        16777228: 'ARM64',
      }
      return result(
        'Mach-O',
        'dylib o bundle',
        'Header',
        cpus[r.read(4, 4, le)] ?? 'Unknown',
        le ? 'Little' : 'Big',
      )
    }
  }
  if (magic('%PDF-') && /^\d\.\d/.test(new TextDecoder().decode(bytes.subarray(5, 8))))
    return result('PDF', 'pdf')
  if ((magic('PK\x03\x04') && n >= 30) || (magic('PK\x05\x06') && n >= 22))
    return result('ZIP', 'zip docx pptx xlsx apk jar odt ods epub')
  if (r.matches(0, 31, 139, 8) && n >= 10 && bytes[3] < 32) return result('GZIP', 'gz gzip tgz')
  if (magic('\x89PNG\r\n\x1a\n') && magic('IHDR', 12) && r.read(8, 4, false) === 13 && n >= 33)
    return result('PNG', 'png')
  if (r.matches(0, 255, 216, 255) && n >= 4) return result('JPEG', 'jpg jpeg jpe jfif')
  if ((magic('GIF87a') || magic('GIF89a')) && n >= 13) return result('GIF', 'gif')
  if (magic('RIFF') && magic('WAVE', 8))
    return result(
      'WAV',
      'wav wave',
      'Signature',
      'N/A',
      'Little',
      r.read(4, 4) + 8 !== n ? 'RIFF length differs from file size' : '',
    )
  if (magic('Rar!\x1a\x07\0') || magic('Rar!\x1a\x07\x01\0')) return result('RAR', 'rar')
  if (magic('7z\xbc\xaf\x27\x1c')) return result('7z', '7z')
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true })
    if (n <= limits.json) {
      const text = decoder.decode(bytes)
      try {
        JSON.parse(text)
        return result('JSON', 'json map', 'Parsed')
      } catch {
        /* Continue as text. */
      }
      if (/[^\P{Cc}\t\n\r]/u.test(text)) return unknown()
    } else {
      for (let i = 0; i < n; i += 65536) {
        const part = decoder.decode(bytes.subarray(i, i + 65536), { stream: i + 65536 < n })
        if (/[^\P{Cc}\t\n\r]/u.test(part)) return unknown()
      }
    }
    return result(
      'Plain text',
      '',
      'Heuristic',
      'N/A',
      'N/A',
      n > limits.json ? 'JSON validation limited to 1 MiB' : '',
    )
  } catch {
    /* Non-UTF-8 input */
  }
  return unknown()
}
