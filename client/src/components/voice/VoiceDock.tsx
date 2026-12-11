import { motion } from 'framer-motion';
import { Headphones, Mic, MicOff, Radio, VolumeX } from 'lucide-react';

interface VoiceDockProps {
  phaseLabel: string;
  isDeafenedByPhase: boolean;
  isMuted: boolean;
  isSpeaking: boolean;
  voiceNote: string;
  connectedPeers: number;
  totalPeers: number;
  isTestingAudio: boolean;
  onToggleMute: () => void;
  onToggleTestAudio: () => void;
}

export function VoiceDock({
  phaseLabel,
  isDeafenedByPhase,
  isMuted,
  isSpeaking,
  voiceNote,
  connectedPeers,
  totalPeers,
  isTestingAudio,
  onToggleMute,
  onToggleTestAudio,
}: VoiceDockProps) {
  const statusText =
    totalPeers > 0 ? `${connectedPeers}/${totalPeers} linked` : voiceNote;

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
        padding: '10px 16px',
        borderRadius: 999,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        zIndex: 50,
        maxWidth: 'calc(100vw - 24px)',
      }}
    >
      <span className="bloomm-pill" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
        {isDeafenedByPhase ? <VolumeX size={15} /> : <Radio size={15} />}
        {phaseLabel}
      </span>

      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
        {statusText}
      </span>

      <button
        type="button"
        onClick={onToggleTestAudio}
        title="Hear your own mic with a 0.35s echo to test speakers"
        className="bloomm-pill"
        style={{
          padding: '7px 12px',
          fontSize: '0.78rem',
          borderColor: isTestingAudio ? 'var(--accent)' : 'var(--border-subtle)',
          color: isTestingAudio ? 'var(--accent)' : 'var(--text-primary)',
        }}
      >
        <Headphones size={14} />
        {isTestingAudio ? 'Stop Test' : 'Test Audio'}
      </button>

      <button
        type="button"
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