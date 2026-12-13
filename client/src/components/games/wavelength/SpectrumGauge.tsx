interface SpectrumGaugeProps {
  leftLabel: string;
  rightLabel: string;
  dialPosition: number;
  targetCenter: number | null;
}

function valueToAngle(val: number): number {
  // Map 0..100 to -90deg..+90deg
  return -90 + (val / 100) * 180;
}

function wedgePath(cx: number, cy: number, r: number, startVal: number, endVal: number): string {
  const a1 = ((valueToAngle(startVal) - 90) * Math.PI) / 180;
  const a2 = ((valueToAngle(endVal) - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  const x2 = cx + r * Math.cos(a2);
  const y2 = cy + r * Math.sin(a2);
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
}

export function SpectrumGauge({
  leftLabel,
  rightLabel,
  dialPosition,
  targetCenter,
}: SpectrumGaugeProps) {
  const angle = valueToAngle(dialPosition);

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <svg viewBox="0 0 320 175" style={{ width: '100%', maxWidth: 360, margin: '0 auto', display: 'block' }}>
        {/* Outer Dial Semi-Circle */}
        <path
          d="M 20 155 A 140 140 0 0 1 300 155 Z"
          fill="var(--bg-pill)"
          stroke="var(--border-subtle)"
          strokeWidth="2"
        />

        {/* Hidden Target Bullseye Zones (Shown to Psychic & on Reveal) */}
        {targetCenter !== null && (
          <g>
            <path
              d={wedgePath(160, 155, 138, Math.max(0, targetCenter - 17), Math.min(100, targetCenter + 17))}
              fill="rgba(245, 158, 11, 0.35)"
            />
            <path
              d={wedgePath(160, 155, 138, Math.max(0, targetCenter - 10), Math.min(100, targetCenter + 10))}
              fill="rgba(56, 189, 248, 0.45)"
            />
            <path
              d={wedgePath(160, 155, 138, Math.max(0, targetCenter - 4), Math.min(100, targetCenter + 4))}
              fill="#fb7185"
            />
          </g>
        )}

        {/* Animated Dial Needle */}
        <g transform={`rotate(${angle} 160 155)`}>
          <line
            x1="160"
            y1="155"
            x2="160"
            y2="26"
            stroke="var(--accent)"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
        <circle cx="160" cy="155" r="11" fill="var(--accent)" />
      </svg>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          fontWeight: 800,
          fontSize: '0.86rem',
        }}
      >
        <span className="bloomm-pill" style={{ padding: '6px 12px' }}>
          ← {leftLabel}
        </span>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Needle: {dialPosition}
        </span>
        <span className="bloomm-pill" style={{ padding: '6px 12px' }}>
          {rightLabel} →
        </span>
      </div>
    </div>
  );
}