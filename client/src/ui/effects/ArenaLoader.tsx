interface ArenaLoaderProps {
  stage?: 'WAKING' | 'SYNCING' | 'LIVE';
  label?: string;
}

export function ArenaLoader({ stage = 'SYNCING', label = 'Syncing Arena...' }: ArenaLoaderProps) {
  const steps = ['WAKING', 'SYNCING', 'LIVE'] as const;
  const activeIdx = steps.indexOf(stage);

  return (
    <div style={{ padding: '44px 16px', display: 'grid', placeItems: 'center', gap: 14 }}>
      {/* Top Hairline Progress Shimmer */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 2,
          background: 'var(--accent-soft)',
          overflow: 'hidden',
          zIndex: 99,
        }}
      >
        <div
          style={{
            width: '40%',
            height: '100%',
            background: 'var(--accent)',
            animation: 'nightfallHairline 1.2s ease-in-out infinite',
          }}
        />
      </div>

      {/* Orbital Ring Spinner */}
      <div style={{ position: 'relative', width: 54, height: 54, display: 'grid', placeItems: 'center' }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: '2px solid var(--border-subtle)',
            borderTopColor: 'var(--accent)',
            animation: 'spin 0.9s linear infinite',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 8,
            borderRadius: '50%',
            border: '2px dashed var(--accent)',
            opacity: 0.65,
            animation: 'spin 1.6s linear infinite reverse',
          }}
        />
        <div
          style={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: 'var(--accent)',
            boxShadow: '0 0 12px var(--accent)',
          }}
        />
      </div>

      <div style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-primary)' }}>
        {label}
      </div>

      <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.68rem', fontWeight: 800 }}>
        {steps.map((s, idx) => (
          <span
            key={s}
            className="bloomm-pill"
            style={{
              padding: '3px 9px',
              fontSize: '0.66rem',
              borderColor: idx <= activeIdx ? 'var(--accent)' : 'var(--border-subtle)',
              color: idx <= activeIdx ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}