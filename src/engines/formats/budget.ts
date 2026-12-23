export const formatLimits = Object.freeze({
  artifacts: 128,
  depth: 5,
  objects: 4096,
  evidence: 10000,
  references: 16384,
  tokens: 200000,
  extractedBytes: 8 * 1024 ** 2,
  streamBytes: 2 * 1024 ** 2,
  textCharacters: 1000000,
  expansionRatio: 100,
  milliseconds: 15000,
})
export type FormatLimits = { [K in keyof typeof formatLimits]: number }
export type Resource = Exclude<
  keyof FormatLimits,
  'depth' | 'streamBytes' | 'expansionRatio' | 'milliseconds'
>
export class FormatLimitError extends Error {
  constructor(readonly resource: keyof FormatLimits | 'cancelled') {
    super('Format analysis limit: ' + resource)
  }
}
/** One aggregate ledger is shared by the root and every extracted child. */
export class FormatBudget {
  readonly limits: Readonly<FormatLimits>
  private readonly start: number
  private readonly used: Partial<Record<Resource, number>> = {}
  constructor(
    overrides: Partial<FormatLimits> = {},
    private clock = () => performance.now(),
    private signal?: AbortSignal,
  ) {
    for (const [key, value] of Object.entries(overrides)) {
      if (
        !Object.hasOwn(formatLimits, key) ||
        !Number.isSafeInteger(value) ||
        value < 1 ||
        value > formatLimits[key as keyof FormatLimits]
      )
        throw new RangeError('Invalid format limit')
    }
    this.limits = Object.freeze({ ...formatLimits, ...overrides })
    this.start = clock()
  }
  get abortSignal() {
    return this.signal
  }
  remainingMilliseconds() {
    this.check()
    return Math.max(0, Math.floor(this.limits.milliseconds - (this.clock() - this.start)))
  }
  check() {
    if (this.signal?.aborted) throw new FormatLimitError('cancelled')
    if (this.clock() - this.start > this.limits.milliseconds) throw new FormatLimitError('milliseconds')
  }
  charge(resource: Resource, amount = 1) {
    this.check()
    if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError('Invalid resource charge')
    const next = (this.used[resource] ?? 0) + amount
    if (!Number.isSafeInteger(next) || next > this.limits[resource])
      throw new FormatLimitError(resource)
    this.used[resource] = next
  }
  stream(input: number, output: number) {
    this.check()
    if (![input, output].every((n) => Number.isSafeInteger(n) && n >= 0))
      throw new RangeError('Invalid stream size')
    if (output > this.limits.streamBytes) throw new FormatLimitError('streamBytes')
    if (output > input * this.limits.expansionRatio) throw new FormatLimitError('expansionRatio')
  }
  depth(value: number) {
    this.check()
    if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('Invalid depth')
    if (value > this.limits.depth) throw new FormatLimitError('depth')
  }
  snapshot() {
    return { ...this.used, elapsedMilliseconds: Math.max(0, this.clock() - this.start) }
  }
}
