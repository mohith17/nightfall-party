import { motion } from 'framer-motion';
import { Mic, MicOff, Radio, VolumeX } from 'lucide-react';

interface VoiceDockProps {
  phaseLabel: string;
  isDeafenedByPhase: boolean;
  isMuted: boolean;
  isSpeaking: boolean;
  voiceNote: string;
  onToggleMute: () => void;
}

export function VoiceDock({
  phaseLabel,
  isDeafenedByPhase,
  isMuted,
  isSpeaking,
  voiceNote,
  onToggleMute,
}: VoiceDockProps) {
  return (
    <motion.div
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="bloomm-card"
      style={{
        position: 'fixed',
        bottom: 20,
        left: '50%',
        transform: 'translateX(-50%)',
        padding: '10px 18px',
        borderRadius: 999,
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        zIndex: 50,
      }}
    >
      <span className="bloomm-pill" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
        {isDeafenedByPhase ? <VolumeX size={15} /> : <Radio size={15} />}
        {phaseLabel}
      </span>

      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{voiceNote}</span>

      <button
        onClick={onToggleMute}
        disabled={isDeafenedByPhase}
        className="bloomm-btn-primary"
        style={{
          padding: '8px 14px',
          borderRadius: 999,
          opacity: isDeafenedByPhase ? 0.45 : 1,
          boxShadow: isSpeaking && !isMuted ? 'var(--glow-speaking)' : 'none',
        }}
      >
        {isMuted || isDeafenedByPhase ? <MicOff size={16} /> : <Mic size={16} />}
        {isDeafenedByPhase ? 'Night Locked' : isMuted ? 'Muted' : 'Mic Live'}
      </button>
    </motion.div>
  );
}