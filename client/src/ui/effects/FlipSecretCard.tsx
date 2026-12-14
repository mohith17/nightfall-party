import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Shield } from 'lucide-react';

interface FlipSecretCardProps {
  isHidden: boolean;
  onToggleHide: () => void;
  accentColor?: string;
  backTitle?: string;
  backSubtitle?: string;
  children: ReactNode;
}

export function FlipSecretCard({
  isHidden,
  onToggleHide,
  accentColor = 'var(--accent)',
  backTitle = 'CLASSIFIED IDENTITY CARD',
  backSubtitle = 'Tap Peek to flip & reveal your secret',
  children,
}: FlipSecretCardProps) {
  return (
    <div style={{ perspective: 1100, width: '100%' }}>
      <motion.div
        animate={{ rotateY: isHidden ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        style={{
          position: 'relative',
          transformStyle: 'preserve-3d',
          willChange: 'transform',
        }}
      >
        {/* Front Face */}
        <div
          className="bloomm-card"
          style={{
            padding: '15px 18px',
            borderColor: accentColor,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            pointerEvents: isHidden ? 'none' : 'auto',
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>{children}</div>

          <button
            type="button"
            onClick={onToggleHide}
            className="bloomm-pill"
            style={{ padding: '7px 12px', fontSize: '0.76rem', flexShrink: 0 }}
          >
            <EyeOff size={14} /> Hide
          </button>
        </div>

        {/* Back Face (3D Foil Card Back) */}
        <div
          onClick={onToggleHide}
          className="bloomm-card nightfall-foil-back"
          style={{
            position: 'absolute',
            inset: 0,
            padding: '15px 18px',
            borderColor: accentColor,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            cursor: 'pointer',
            pointerEvents: isHidden ? 'auto' : 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 14,
                background: 'var(--accent-soft)',
                border: `1px solid ${accentColor}`,
                color: accentColor,
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <Shield size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 900, letterSpacing: 1, color: accentColor }}>
                {backTitle}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {backSubtitle}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleHide();
            }}
            className="bloomm-btn-primary"
            style={{ padding: '7px 13px', fontSize: '0.76rem', flexShrink: 0 }}
          >
            <Eye size={14} /> Peek
          </button>
        </div>
      </motion.div>
    </div>
  );
}