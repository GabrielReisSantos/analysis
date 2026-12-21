// A deliberately non-executable training record. All network references are reserved examples.
export function sample() {
  const data = new Uint8Array(24576)
  const put = (offset: number, s: string) => data.set(new TextEncoder().encode(s), offset)
  put(
    0,
    'BAS TRAINING RECORD\0Suspicious Invoice Investigation\0Original synthetic data\0invoice-2048.pdf',
  )
  put(
    512,
    'Contact: billing@example.org\0https://portal.example.org/invoice/2048\0portal.example.org\0',
  )
  put(
    1024,
    'Source: 192.0.2.42\0Destination: 2001:db8::42\0/var/tmp/invoice.log\0C:\\Training\\invoice.pdf',
  )
  for (let i = 0; i < 32; i++) put(2048 + i * 57, 'Reference ' + i + ' | 192.0.2.42 | invoice.dat')
  let seed = 1234567
  for (let i = 4096; i < 12288; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    data[i] = (seed >>> 24) % (i < 8192 ? 256 : 32)
  }
  Array.from('Invoice approved for review').forEach((ch, i) => {
    data[14336 + i * 2] = ch.charCodeAt(0)
  })
  put(16384, 'Résumé • Invoice 2048\0HKCU\\Software\\Example\0')
  for (let i = 17408; i < 22528; i++) data[i] = i % 16
  put(23552, 'End of training record')
  return new File([data], 'invoice-2048.bin', { type: 'application/octet-stream', lastModified: 0 })
}
