import { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  maxWidth?: number;
  zIndex?: number;
  children: ReactNode;
}

export function ModalShell({
  open,
  onClose,
  maxWidth = 460,
  zIndex = 85,
  children,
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
            background: 'rgba(10, 12, 20, 0.56)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'grid',
            placeItems: 'center',
            padding: 14,
            zIndex,
          }}
        >
          <motion.div
            initial={{ scale: 0.94, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 10, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="bloomm-card"
            style={{
              width: '100%',
              maxWidth,
              maxHeight: '88dvh',
              overflowY: 'auto',
              padding: '18px 20px',
              display: 'grid',
              gap: 12,
              boxShadow: '0 22px 50px rgba(0, 0, 0, 0.35)',
            }}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}