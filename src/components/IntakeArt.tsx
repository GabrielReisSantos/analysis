export function IntakeArt() {
  return (
    <svg className="art" viewBox="0 0 360 128" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sheet" x2="0.8" y2="1">
          <stop stopColor="#154361" />
          <stop offset="1" stopColor="#0d2038" />
        </linearGradient>
        <linearGradient id="edge" x2=".6" y2="1">
          <stop stopColor="#86ebff" />
          <stop offset="1" stopColor="#24b5fc" />
        </linearGradient>
        <radialGradient id="light">
          <stop stopColor="#009dfb" stopOpacity=".24" />
          <stop offset="1" stopColor="#009dfb" stopOpacity="0" />
        </radialGradient>
        <path id="wire" d="M0 0h44l17-17h39m-70 3h8l14-14h28M13 14h43l13 13h20" />
      </defs>
      <ellipse cx="180" cy="82" rx="129" ry="46" fill="url(#light)" />
      <g stroke="#217397" strokeWidth="1" opacity=".8">
        <use href="#wire" x="30" y="72" />
        <use href="#wire" transform="translate(330 72) scale(-1 1)" />
      </g>
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(360 0) scale(-1 1)' : ''} fill="#41cafa">
          <circle cx="30" cy="72" r="2" />
          <circle cx="60" cy="58" r="1.6" />
          <circle cx="43" cy="86" r="1.6" />
          <path d="M110 18v8m-4-4h8M78 103v6m-3-3h6" stroke="#279ACD" />
        </g>
      ))}
      <path d="M114 85v9l66 29 66-29v-9" fill="#0b2338" stroke="#14638c" />
      <path d="M114 85l66-28 66 28-66 29Z" fill="#12314a" stroke="#279cd6" />
      <path d="M128 85l52-22 52 22-52 22Z" stroke="#43d2ff" strokeDasharray="3 4" />
      <path
        d="M150 80V16q0-6 6-6h36l19 19v55q0 6-6 6h-49q-6 0-6-6Z"
        fill="url(#sheet)"
        stroke="url(#edge)"
        strokeWidth="2"
      />
      <path d="M192 10v15q0 5 5 5h14" fill="#22648c" stroke="#71e1ff" strokeWidth="2" />
      <g fill="#78e6ff" fontFamily="monospace" fontSize="14" fontWeight="bold" letterSpacing="2">
        <text x="161" y="46">
          0101
        </text>
        <text x="161" y="62">
          1010
        </text>
        <text x="161" y="78">
          0011
        </text>
      </g>
      <path stroke="#59e3ff" strokeWidth="2" d="M139 82v10h11m60 0h11V82M139 20v-9h7m68 0h7v9" />
    </svg>
  )
}
