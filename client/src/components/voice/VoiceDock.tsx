import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  MessageSquare,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Share2,
  Sliders,
  Sparkles,
  Video,
  VideoOff,
  VolumeX,
} from 'lucide-react';
import { Player } from '@nightfall/shared';

interface VoiceDockProps {
  roomCode: string;
  isLobby: boolean;
  players: Player[];
  myId: string;
  connectedVoiceIds: string[];
  speakingIds: string[];
  phaseLabel: string;
  isDeafenedByPhase: boolean;
  isNightPhase: boolean;
  isMuted: boolean;
  isCamOn: boolean;
  isSpeaking: boolean;
  voiceNote: string;
  sfuConnected: boolean;
  isReconnectingVoice: boolean;
  unreadChatCount: number;
  chatOpen: boolean;
  vibesOpen: boolean;
  onInspectPlayerVoice: (player: Player) => void;
  onOpenAudioKit: () => void;
  onToggleMute: () => void;
  onToggleCam: () => void;
  onReconnectVoice: () => void;
  onToggleChat: () => void;
  onToggleVibes: () => void;
}

export function VoiceDock({
  roomCode,
  isLobby,
  players,
  myId,
  connectedVoiceIds,
  speakingIds,
  phaseLabel,
  isDeafenedByPhase,
  isNightPhase,
  isMuted,
  isCamOn,
  isSpeaking,
  voiceNote,
  sfuConnected,
  isReconnectingVoice,
  unreadChatCount,
  chatOpen,
  vibesOpen,
  onInspectPlayerVoice,
  onOpenAudioKit,
  onToggleMute,
  onToggleCam,
  onReconnectVoice,
  onToggleChat,
  onToggleVibes,
}: VoiceDockProps) {
  const [copiedInvite, setCopiedInvite] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const connectedSet = new Set(connectedVoiceIds);
  const speakingSet = new Set(speakingIds);

  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const updateHeight = () => {
      document.documentElement.style.setProperty('--nightfall-dock-h', `${el.offsetHeight}px`);
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const shareInviteLink = async () => {
    const url = `${window.location.origin}/?room=${roomCode}`;
    const text = `Join my Nightfall lobby (${roomCode})! Tap to jump in: ${url}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Nightfall Studio', text, url });
        return;
      } catch {
        // Fall back to clipboard
      }
    }
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2200);
  };

  return (
    <motion.div
      ref={dockRef}
      initial={{ y: 50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="bloomm-card"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        maxWidth: 680,
        margin: '0 auto',
        padding: '10px 14px calc(10px + env(safe-area-inset-bottom))',
        borderRadius: '22px 22px 0 0',
        borderBottom: 'none',
        display: 'grid',
        gap: 8,
        zIndex: 55,
        boxShadow: '0 -8px 28px rgba(0, 0, 0, 0.12)',
      }}
    >
      {/* Row 1: Clickable Voice Roster Bar (Tap any chip for volume & red-dot diagnostics) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          overflowX: 'auto',
          paddingBottom: 2,
          scrollbarWidth: 'none',
        }}
      >
        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 800,
            color: sfuConnected ? '#16a34a' : 'var(--text-muted)',
            whiteSpace: 'nowrap',
            marginRight: 2,
          }}
        >
          VOICE ({connectedVoiceIds.length}/{players.length})
        </span>

        {players.map((p) => {
          const inVoice = connectedSet.has(p.id);
          const health = p.voiceHealth ?? (inVoice ? 'HEALTHY' : 'CONNECTING');
          const hasError =
            health === 'MIC_BLOCKED' ||
            health === 'MIC_BUSY' ||
            health === 'NO_MIC' ||
            health === 'SFU_FAILED' ||
            (!inVoice && health !== 'CONNECTING');
          const hasWarn = health === 'AUTOPLAY_BLOCKED' || health === 'CONNECTING';
          const talking = speakingSet.has(p.id) && !p.isMuted && !hasError;

          const dotColor = talking
            ? '#16a34a'
            : hasError
              ? '#fb7185'
              : hasWarn
                ? '#f59e0b'
                : '#22c55e';

          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onInspectPlayerVoice(p)}
              title="Tap to inspect voice status or adjust volume"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 9px',
                borderRadius: 999,
                fontSize: '0.72rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                fontFamily: 'inherit',
                background: talking
                  ? 'rgba(22, 163, 74, 0.16)'
                  : hasError
                    ? 'rgba(251, 113, 133, 0.14)'
                    : 'var(--bg-pill)',
                border: `1px solid ${
                  talking
                    ? '#16a34a'
                    : hasError
                      ? 'rgba(251, 113, 133, 0.5)'
                      : 'var(--border-subtle)'
                }`,
                color: 'var(--text-primary)',
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: dotColor,
                  boxShadow: talking ? '0 0 8px #16a34a' : 'none',
                }}
              />
              {p.id === myId ? `${p.name} (You)` : p.name}
              {p.inWaitingLounge ? ' ⏳' : ''}
            </button>
          );
        })}
      </div>

      {/* Row 2: Unified Phase, Audio Kit, Resync, Cam, Mic, Vibes & Chat Controls */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 5,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span
            className="bloomm-pill"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              padding: '6px 9px',
              fontSize: '0.71rem',
            }}
          >
            {isDeafenedByPhase ? <VolumeX size={13} /> : <Radio size={13} />}
            {phaseLabel}
          </span>

          <button
            type="button"
            onClick={onReconnectVoice}
            disabled={isReconnectingVoice}
            title={`Voice status: ${voiceNote}. Tap to resync audio.`}
            className="bloomm-pill"
            style={{ padding: '6px 9px', fontSize: '0.71rem' }}
          >
            <RefreshCw
              size={12}
              style={{
                animation: isReconnectingVoice ? 'spin 0.9s linear infinite' : 'none',
              }}
            />
            <span>{isReconnectingVoice ? 'Syncing' : 'Resync'}</span>
          </button>

          {isLobby && (
            <button
              type="button"
              onClick={() => void shareInviteLink()}
              title="Share direct WhatsApp room link"
              className="bloomm-pill"
              style={{ padding: '6px 9px', fontSize: '0.71rem' }}
            >
              {copiedInvite ? <Check size={12} color="#16a34a" /> : <Share2 size={12} />}
              {copiedInvite ? 'Copied' : 'Link'}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginLeft: 'auto' }}>
          <button
            type="button"
            onClick={onOpenAudioKit}
            title="Studio Audio Kit: mic/speaker switcher & per-player volume"
            className="bloomm-pill"
            style={{ padding: '6px 9px', fontSize: '0.71rem', fontWeight: 700 }}
          >
            <Sliders size={13} />
            Audio
          </button>

          <button
            type="button"
            onClick={onToggleCam}
            disabled={isNightPhase}
            title={isNightPhase ? 'Cameras auto-lock at night' : 'Toggle opt-in Face-Off Cam'}
            className="bloomm-pill"
            style={{
              padding: '6px 9px',
              fontSize: '0.72rem',
              fontWeight: 800,
              opacity: isNightPhase ? 0.45 : 1,
              borderColor: isCamOn && !isNightPhase ? '#16a34a' : 'var(--border-subtle)',
              background: isCamOn && !isNightPhase ? 'rgba(22, 163, 74, 0.14)' : 'var(--bg-pill)',
              color: isCamOn && !isNightPhase ? '#16a34a' : 'var(--text-primary)',
            }}
          >
            {isCamOn && !isNightPhase ? <Video size={13} /> : <VideoOff size={13} />}
            Cam
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            disabled={isDeafenedByPhase}
            className="bloomm-btn-primary"
            style={{
              padding: '7px 12px',
              borderRadius: 999,
              fontSize: '0.74rem',
              opacity: isDeafenedByPhase ? 0.45 : 1,
              boxShadow: isSpeaking && !isMuted ? 'var(--glow-speaking)' : 'none',
            }}
          >
            {isMuted || isDeafenedByPhase ? <MicOff size={14} /> : <Mic size={14} />}
            {isDeafenedByPhase ? 'Listen Only' : isMuted ? 'Muted' : 'Mic Live'}
          </button>

          <button
            type="button"
            onClick={onToggleVibes}
            title="Emoji reactions & soundboard"
            className="bloomm-pill"
            style={{
              padding: '6px 10px',
              fontSize: '0.72rem',
              fontWeight: 800,
              background: vibesOpen ? 'var(--accent)' : 'var(--bg-pill)',
              color: vibesOpen ? '#ffffff' : 'var(--text-primary)',
            }}
          >
            <Sparkles size={13} />
            Vibes
          </button>

          <button
            type="button"
            onClick={onToggleChat}
            className="bloomm-pill"
            style={{
              padding: '6px 10px',
              fontSize: '0.72rem',
              fontWeight: 800,
              background: chatOpen ? 'var(--accent)' : 'var(--bg-pill)',
              color: chatOpen ? '#ffffff' : 'var(--text-primary)',
            }}
          >
            <MessageSquare size={13} />
            Chat
            {unreadChatCount > 0 && !chatOpen && (
              <span
                style={{
                  background: 'var(--accent)',
                  color: '#fff',
                  fontSize: '0.64rem',
                  fontWeight: 800,
                  padding: '1px 5px',
                  borderRadius: 999,
                }}
              >
                {unreadChatCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
}