import { motion } from 'framer-motion';

interface TargetReticleProps {
  active: boolean;
  locked?: boolean;
  color?: string;
}

export function TargetReticle({
  active,
  locked = false,
  color = 'var(--accent)',
}: TargetReticleProps) {
  if (!active && !locked) return null;

  const size = locked ? 11 : 9;
  const stroke = locked ? '2.5px' : '2px';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.06 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18 }}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 5,
        pointerEvents: 'none',
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: size,
          height: size,
          borderTop: `${stroke} solid ${color}`,
          borderLeft: `${stroke} solid ${color}`,
          borderTopLeftRadius: 5,
        }}
      />
      <span
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: size,
          height: size,
          borderTop: `${stroke} solid ${color}`,
          borderRight: `${stroke} solid ${color}`,
          borderTopRightRadius: 5,
        }}
      />
      <span
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: size,
          height: size,
          borderBottom: `${stroke} solid ${color}`,
          borderLeft: `${stroke} solid ${color}`,
          borderBottomLeftRadius: 5,
        }}
      />
      <span
        style={{
          position: 'absolute',
          bottom: 0,
          right: 0,
          width: size,
          height: size,
          borderBottom: `${stroke} solid ${color}`,
          borderRight: `${stroke} solid ${color}`,
          borderBottomRightRadius: 5,
        }}
      />
    </motion.div>
  );
}