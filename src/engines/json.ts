export function checkJsonBudget(text: string, maxDepth: number, maxEntries: number) {
  // Bound containers before materializing untrusted JSON. Strings may contain escaped braces.
  let depth = 0,
    quoted = false,
    entries = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted && c === '\\') {
      i++
      continue
    }
    if (c === '"') quoted = !quoted
    if (quoted) continue
    if (c === '{' || c === '[') {
      if (++depth > maxDepth) throw Error('JSON nesting limit exceeded.')
      entries++
    }
    if (c === '}' || c === ']') depth--
    if (c === ',') entries++
    if (entries > maxEntries) throw Error('JSON entry limit exceeded.')
  }
}
