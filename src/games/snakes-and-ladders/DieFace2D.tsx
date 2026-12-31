const DIE_PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
}

export function DieFace2D({
  value,
  size = 40,
  className = '',
}: {
  value: number | null
  size?: number
  className?: string
}) {
  const pips = value && value >= 1 && value <= 6 ? DIE_PIP_POSITIONS[value] ?? [] : []
  return (
    <svg
      className={`snl-die-svg${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={value ? `Die showing ${value}` : 'Die not rolled yet'}
    >
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="18"
        fill="#faf6ee"
        stroke="rgba(74, 53, 37, 0.55)"
        strokeWidth="6"
      />
      <rect
        x="11"
        y="11"
        width="78"
        height="78"
        rx="13"
        fill="none"
        stroke="rgba(255, 255, 255, 0.8)"
        strokeWidth="2.5"
      />
      {pips.length === 0 ? (
        <text
          x="50"
          y="60"
          textAnchor="middle"
          fill="#6d5642"
          fontSize="44"
          fontWeight="800"
          fontFamily="Fredoka, Nunito, sans-serif"
        >
          –
        </text>
      ) : (
        pips.map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy + 2} r={value === 1 ? 12 : 9.5} fill="rgba(0, 0, 0, 0.2)" />
            <circle cx={cx} cy={cy} r={value === 1 ? 12 : 9.5} fill={value === 1 ? '#b63237' : '#1b1f27'} />
          </g>
        ))
      )}
    </svg>
  )
}
