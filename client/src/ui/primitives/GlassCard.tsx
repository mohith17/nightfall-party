import { ReactNode } from 'react';
import { motion, MotionStyle } from 'framer-motion';
import { CARD_ENTRANCE, SPRING_TACTILE } from '../motion/presets';

interface GlassCardProps {
  children: ReactNode;
  style?: MotionStyle;
  interactive?: boolean;
  onClick?: () => void;
}

export function GlassCard({ children, style, interactive = false, onClick }: GlassCardProps) {
  return (
    <motion.div
      variants={CARD_ENTRANCE}
      initial="hidden"
      animate="visible"
      whileHover={interactive ? { y: -2, scale: 1.01 } : undefined}
      whileTap={interactive ? { scale: 0.985 } : undefined}
      transition={SPRING_TACTILE}
      onClick={onClick}
      className="bloomm-card"
      style={{
        cursor: interactive ? 'pointer' : undefined,
        ...style,
      }}
    >
      {children}
    </motion.div>
  );
}