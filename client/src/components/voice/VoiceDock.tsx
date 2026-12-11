import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Headphones,
  MessageSquare,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Share2,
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
  isMuted: boolean;
  isSpeaking: boolean;
  voiceNote: string;
  sfuConnected: boolean;
  isReconnectingVoice: boolean;
  isTestingAudio: boolean;
  unreadChatCount: number;
  chatOpen: boolean;
  onToggleMute: () => void;
  onReconnectVoice: () => void;
  onToggleTestAudio: () => void;
  onToggleChat: () => void;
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
  isMuted,
  isSpeaking,
  voiceNote,
  sfuConnected,
  isReconnectingVoice,
  isTestingAudio,
  unreadChatCount,
  chatOpen,
  onToggleMute,
  onReconnectVoice,
  onToggleTestAudio,
  onToggleChat,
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
    const text = `Join my Nightfall: Mafia lobby (${roomCode})! Tap to jump in: ${url}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Nightfall: Mafia', text, url });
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
        boxShadow: '0 -8px 28px rgba(0, 0, 0, 0.08)',
      }}
    >
      {/* Row 1: Live Voice Roster Bar */}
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
          const talking = speakingSet.has(p.id) && !p.isMuted;
          return (
            <span
              key={p.id}
              title={inVoice ? `${p.name} connected to voice` : `${p.name} not linked to voice yet`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 9px',
                borderRadius: 999,
                fontSize: '0.72rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                background: talking
                  ? 'rgba(22, 163, 74, 0.16)'
                  : inVoice
                    ? 'var(--bg-pill)'
                    : 'transparent',
                border: `1px solid ${
                  talking
                    ? '#16a34a'
                    : inVoice
                      ? 'var(--border-subtle)'
                      : 'rgba(244, 63, 94, 0.35)'
                }`,
                color: inVoice ? 'var(--text-primary)' : 'var(--text-muted)',
                opacity: inVoice ? 1 : 0.72,
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: talking ? '#16a34a' : inVoice ? '#22c55e' : '#fb7185',
                  boxShadow: talking ? '0 0 8px #16a34a' : 'none',
                }}
              />
              {p.id === myId ? `${p.name} (You)` : p.name}
            </span>
          );
        })}
      </div>

      {/* Row 2: Unified Phase, Mic, Resync & Chat Controls */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            className="bloomm-pill"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              padding: '6px 10px',
              fontSize: '0.73rem',
            }}
          >
            {isDeafenedByPhase ? <VolumeX size={14} /> : <Radio size={14} />}
            {phaseLabel}
          </span>

          <button
            type="button"
            onClick={onReconnectVoice}
            disabled={isReconnectingVoice}
            title={`Voice status: ${voiceNote}. Tap to resync audio.`}
            className="bloomm-pill"
            style={{ padding: '6px 10px', fontSize: '0.73rem' }}
          >
            <RefreshCw
              size={13}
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
              style={{ padding: '6px 10px', fontSize: '0.73rem' }}
            >
              {copiedInvite ? <Check size={13} color="#16a34a" /> : <Share2 size={13} />}
              {copiedInvite ? 'Copied!' : 'Link'}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
          <button
            type="button"
            onClick={onToggleTestAudio}
            title="Test your mic & speaker echo"
            className="bloomm-pill"
            style={{
              padding: '7px 10px',
              fontSize: '0.74rem',
              borderColor: isTestingAudio ? 'var(--accent)' : 'var(--border-subtle)',
              color: isTestingAudio ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            <Headphones size={14} />
            {isTestingAudio ? 'Stop' : 'Test'}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            disabled={isDeafenedByPhase}
            className="bloomm-btn-primary"
            style={{
              padding: '7px 13px',
              borderRadius: 999,
              fontSize: '0.78rem',
              opacity: isDeafenedByPhase ? 0.45 : 1,
              boxShadow: isSpeaking && !isMuted ? 'var(--glow-speaking)' : 'none',
            }}
          >
            {isMuted || isDeafenedByPhase ? <MicOff size={15} /> : <Mic size={15} />}
            {isDeafenedByPhase ? 'Locked' : isMuted ? 'Muted' : 'Mic Live'}
          </button>

          <button
            type="button"
            onClick={onToggleChat}
            className="bloomm-pill"
            style={{
              padding: '7px 12px',
              fontSize: '0.76rem',
              fontWeight: 800,
              background: chatOpen ? 'var(--accent)' : 'var(--bg-pill)',
              color: chatOpen ? '#ffffff' : 'var(--text-primary)',
            }}
          >
            <MessageSquare size={14} />
            Chat
            {unreadChatCount > 0 && !chatOpen && (
              <span
                style={{
                  background: 'var(--accent)',
                  color: '#fff',
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  padding: '1px 6px',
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