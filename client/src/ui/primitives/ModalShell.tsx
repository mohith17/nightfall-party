import { ReactNode } from 'react';
import { AnimatePresence, motion, MotionStyle } from 'framer-motion';
import { SPRING_GENTLE } from '../motion/presets';

interface ModalShellProps {
  open: boolean;
  onClose?: () => void;
  maxWidth?: number;
  zIndex?: number;
  children: ReactNode;
  contentStyle?: MotionStyle;
}

export function ModalShell({
  open,
  onClose,
  maxWidth = 480,
  zIndex = 80,
  children,
  contentStyle,
}: ModalShellProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.62)',
            backdropFilter: 'blur(5px)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
            zIndex,
          }}
        >
          <motion.div
            initial={{ y: 24, scale: 0.95, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 16, scale: 0.96, opacity: 0 }}
            transition={SPRING_GENTLE}
            onClick={(e) => e.stopPropagation()}
            className="bloomm-card"
            style={{
              width: '100%',
              maxWidth,
              padding: 22,
              display: 'grid',
              gap: 14,
              maxHeight: '84vh',
              overflowY: 'auto',
              ...contentStyle,
            }}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}