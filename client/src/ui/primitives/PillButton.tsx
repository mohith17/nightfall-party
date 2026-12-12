import { ReactNode } from 'react';
import { motion, MotionStyle } from 'framer-motion';
import { SPRING_TACTILE } from '../motion/presets';

interface PillButtonProps {
  children: ReactNode;
  variant?: 'pill' | 'primary';
  active?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
  title?: string;
  style?: MotionStyle;
  onClick?: () => void;
}

export function PillButton({
  children,
  variant = 'pill',
  active = false,
  disabled = false,
  type = 'button',
  title,
  style,
  onClick,
}: PillButtonProps) {
  return (
    <motion.button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      whileHover={disabled ? undefined : { scale: 1.03 }}
      whileTap={disabled ? undefined : { scale: 0.95 }}
      transition={SPRING_TACTILE}
      className={variant === 'primary' ? 'bloomm-btn-primary' : 'bloomm-pill'}
      style={{
        ...(variant === 'pill' && active
          ? {
              borderColor: 'var(--accent)',
              background: 'var(--accent-soft)',
              fontWeight: 800,
            }
          : {}),
        ...style,
      }}
    >
      {children}
    </motion.button>
  );
}